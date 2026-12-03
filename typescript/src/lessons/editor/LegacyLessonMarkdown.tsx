import { requiredItem } from './requiredItem.js';
import { useValidationFocus } from '@signalsafe/content-editor-react/useValidationFocus';
const LESSON_SIMULATION_CHANNELS: ReadonlySet<string> = new Set(['email', 'sms', 'browser']);
/**
 * Safe Markdown preview: no dangerouslySetInnerHTML, no new dependencies.
 * Supports: # ## ###, bullet/ordered lists, code fences, inline code, links [text](http(s)://...).
 * Embedded blocks: :::sim_ref channel="..." run_id="..." label="...":::,
 * :::scenario_ref scenario_id="..." label="...":::,
 * :::checkpoint id="..." question="..." options="..." answer="..."::: (options pipe-separated).
 * HTML is stripped; only http/https links are allowed. Invalid blocks are ignored (rendered as paragraph).
 */
import { Fragment, type ReactNode, useMemo, useState, useEffect, useRef } from 'react';
import {
    isCodeFenceLine,
    isNumericRunId,
    isSafeLessonId,
    parseBulletListItem,
    parseClosedDynamicBlock,
    parseInlineMarkdown,
    parseMarkdownHeading,
    parseOrderedListItem,
    parseQuotedAttributes,
    startsDynamicBlockLine,
    stripHtmlTags,
    type InlineSegment,
} from '@signalsafe/learning-core/content/legacyMarkdown';
import './legacy-lesson-markdown.css';

const SIM_REF_DEFAULT_LABEL = 'Try it';
const INVALID_BLOCK_MESSAGE =
    'Invalid dynamic block. Use :::checkpoint id="..." question="..." options="...|..." answer="...":::, or :::sim_ref channel="..." run_id="...":::, or :::scenario_ref scenario_id="..." label="...":::.';

type Block =
    | { kind: 'h1' | 'h2' | 'h3'; content: string }
    | { kind: 'ul'; items: string[] }
    | { kind: 'ol'; items: string[] }
    | { kind: 'code'; content: string }
    | { kind: 'sim_ref'; channel: string; run_id: string; label: string }
    | { kind: 'scenario_ref'; scenario_id: string; label: string; scenario_version_id?: string }
    | { kind: 'checkpoint'; id: string; question: string; options: string[]; answer: string }
    | { kind: 'invalid_block'; raw: string }
    | { kind: 'p'; content: string };

type CheckpointBlock = Extract<Block, { kind: 'checkpoint' }>;
type CheckpointResult = { submitted: boolean; correct: boolean };
type CheckpointResultsMap = Record<string, CheckpointResult>;
type CheckpointSubmittingMap = Record<string, boolean>;
type NonCheckpointBlock = Exclude<Block, CheckpointBlock>;

interface ListAccumulatorState {
    ulAcc: string[];
    olAcc: string[];
    olPrevNum: number;
}

function renderInline(segments: InlineSegment[], keyPrefix: string): ReactNode[] {
    return segments.map((seg, i) => {
        const key = `${keyPrefix}-${i}`;
        if (seg.type === 'text') {
            return <Fragment key={key}>{seg.value}</Fragment>;
        }
        if (seg.type === 'code') {
            return (
                <code key={key} className="markdown-preview-inline-code">
                    {seg.value}
                </code>
            );
        }
        if (seg.type === 'link' && seg.url) {
            return (
                <a
                    key={key}
                    href={seg.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="markdown-preview-link"
                >
                    {seg.text}
                </a>
            );
        }
        if (seg.type === 'link' && !seg.url) {
            return <Fragment key={key}>{seg.text}</Fragment>;
        }
        return null;
    });
}

function parseSimRefLine(
    trimmed: string,
): { kind: 'sim_ref'; channel: string; run_id: string; label: string } | null {
    const block = parseClosedDynamicBlock(trimmed);
    if (block?.type !== 'sim_ref') return null;
    const attrs = parseQuotedAttributes(block.attrsRaw, new Set(['channel', 'run_id', 'label']));
    const channel = (attrs['channel'] ?? '').toLowerCase().trim();
    const run_id = (attrs['run_id'] ?? '').trim();
    const rawLabel = (attrs['label'] ?? '').trim();
    const label = rawLabel.slice(0, 200) || SIM_REF_DEFAULT_LABEL;
    if (!LESSON_SIMULATION_CHANNELS.has(channel) || !isNumericRunId(run_id)) return null;
    return { kind: 'sim_ref', channel, run_id, label };
}

function parseScenarioRefLine(trimmed: string): {
    kind: 'scenario_ref';
    scenario_id: string;
    label: string;
    scenario_version_id?: string;
} | null {
    const block = parseClosedDynamicBlock(trimmed);
    if (block?.type !== 'scenario_ref') return null;
    const attrs = parseQuotedAttributes(
        block.attrsRaw,
        new Set(['scenario_id', 'scenario_version_id', 'label']),
    );
    const scenario_id = (attrs['scenario_id'] ?? '').trim();
    const label = (attrs['label'] ?? '').slice(0, 200).trim();
    if (!scenario_id || !isSafeLessonId(scenario_id) || !label) return null;
    const scenario_version_id = (attrs['scenario_version_id'] ?? '').trim();
    const out: {
        kind: 'scenario_ref';
        scenario_id: string;
        label: string;
        scenario_version_id?: string;
    } = {
        kind: 'scenario_ref',
        scenario_id,
        label,
    };
    if (scenario_version_id && isSafeLessonId(scenario_version_id))
        out.scenario_version_id = scenario_version_id;
    return out;
}

function fallbackCheckpointId(): string {
    const crypto = globalThis.crypto;
    if (crypto && typeof crypto.randomUUID === 'function') {
        return `cp-${crypto.randomUUID().slice(0, 10)}`;
    }
    return `cp-${Date.now().toString(36)}`;
}

function parseCheckpointLine(trimmed: string): CheckpointBlock | null {
    const block = parseClosedDynamicBlock(trimmed);
    if (block?.type !== 'checkpoint') return null;
    const attrs = parseQuotedAttributes(
        block.attrsRaw,
        new Set(['id', 'question', 'options', 'answer']),
    );
    const id = (attrs['id'] ?? '').trim();
    const question = (attrs['question'] ?? '').trim().slice(0, 1000);
    const optionsRaw = (attrs['options'] ?? '').trim();
    const answer = (attrs['answer'] ?? '').trim().slice(0, 500);
    if (!question || !optionsRaw || !answer) return null;
    const options = optionsRaw
        .split('|')
        .map((o) => o.trim())
        .filter(Boolean);
    if (options.length < 2) return null;
    const safeId = id && isSafeLessonId(id) ? id : fallbackCheckpointId();
    if (!options.includes(answer)) return null;
    return { kind: 'checkpoint', id: safeId, question, options, answer };
}

function flushUnorderedList(blocks: Block[], listState: ListAccumulatorState): void {
    if (listState.ulAcc.length > 0) {
        blocks.push({ kind: 'ul', items: listState.ulAcc });
        listState.ulAcc = [];
    }
}

function flushOrderedList(blocks: Block[], listState: ListAccumulatorState): void {
    if (listState.olAcc.length > 0) {
        blocks.push({ kind: 'ol', items: listState.olAcc });
        listState.olAcc = [];
        listState.olPrevNum = -1;
    }
}

function flushLists(blocks: Block[], listState: ListAccumulatorState): void {
    flushUnorderedList(blocks, listState);
    flushOrderedList(blocks, listState);
}

function consumeCodeFenceBlock(
    lines: string[],
    startIndex: number,
): { block: Extract<Block, { kind: 'code' }>; nextIndex: number } {
    const codeLines: string[] = [];
    let nextIndex = startIndex + 1;

    while (nextIndex < lines.length && !isCodeFenceLine(requiredItem(lines, nextIndex))) {
        codeLines.push(requiredItem(lines, nextIndex));
        nextIndex += 1;
    }

    if (nextIndex < lines.length) {
        nextIndex += 1;
    }

    return {
        block: { kind: 'code', content: codeLines.join('\n') },
        nextIndex,
    };
}

function headingKindFromLevel(level: 1 | 2 | 3): 'h1' | 'h2' | 'h3' {
    if (level === 1) {
        return 'h1';
    }
    if (level === 2) {
        return 'h2';
    }
    return 'h3';
}

function parseHeadingBlock(line: string): Block | null {
    const heading = parseMarkdownHeading(line);
    if (!heading) {
        return null;
    }
    return { kind: headingKindFromLevel(heading.level), content: heading.text };
}

function appendOrderedListItem(
    blocks: Block[],
    listState: ListAccumulatorState,
    num: number,
    item: string,
): void {
    if (num !== listState.olPrevNum + 1 && listState.olAcc.length > 0) {
        flushOrderedList(blocks, listState);
    }

    listState.olPrevNum = num;
    listState.olAcc.push(item);
}

function parseContentBlock(trimmed: string): Block | null {
    if (!trimmed) {
        return null;
    }

    const simRef = parseSimRefLine(trimmed);
    if (simRef) {
        return simRef;
    }

    const scenarioRef = parseScenarioRefLine(trimmed);
    if (scenarioRef) {
        return scenarioRef;
    }

    const checkpoint = parseCheckpointLine(trimmed);
    if (checkpoint) {
        return checkpoint;
    }

    if (parseClosedDynamicBlock(trimmed)) {
        return { kind: 'invalid_block', raw: trimmed };
    }

    if (startsDynamicBlockLine(trimmed)) {
        return { kind: 'invalid_block', raw: trimmed };
    }

    return { kind: 'p', content: trimmed };
}

function parseBlocks(md: string): Block[] {
    const blocks: Block[] = [];
    const lines = stripHtmlTags(md).split(/\r?\n/);
    const listState: ListAccumulatorState = { ulAcc: [], olAcc: [], olPrevNum: -1 };
    let i = 0;

    while (i < lines.length) {
        const line = requiredItem(lines, i);
        const trimmed = line.trim();

        if (isCodeFenceLine(line)) {
            flushLists(blocks, listState);
            const codeBlock = consumeCodeFenceBlock(lines, i);
            blocks.push(codeBlock.block);
            i = codeBlock.nextIndex;
            continue;
        }

        const headingBlock = parseHeadingBlock(line);
        if (headingBlock) {
            flushLists(blocks, listState);
            blocks.push(headingBlock);
            i += 1;
            continue;
        }

        const bullet = parseBulletListItem(line);
        if (bullet != null) {
            flushOrderedList(blocks, listState);
            listState.ulAcc.push(bullet);
            i += 1;
            continue;
        }

        const ordered = parseOrderedListItem(line);
        if (ordered) {
            appendOrderedListItem(blocks, listState, ordered.num, ordered.text);
            i += 1;
            continue;
        }

        flushLists(blocks, listState);
        const contentBlock = parseContentBlock(trimmed);
        if (contentBlock) {
            blocks.push(contentBlock);
        }
        i += 1;
    }

    flushLists(blocks, listState);
    return blocks;
}

export interface CheckpointAttemptParams {
    checkpoint_id: string;
    selected_answer: string;
    correct: boolean;
}

export type MarkdownPreviewProps = Readonly<{
    /** Raw markdown string (HTML will be stripped). */
    source: string;
    /** Called when user submits a checkpoint; may post to backend. Pass correct from client-side check. */
    onSubmitCheckpointAttempt?: (params: CheckpointAttemptParams) => Promise<void>;
}>;

type MarkdownCheckpointBlockProps = Readonly<{
    block: CheckpointBlock;
    blockKey: string;
    result?: CheckpointResult;
    submitting: boolean;
    onSubmitCheckpointAttempt?: (params: CheckpointAttemptParams) => Promise<void>;
    onSubmittingChange: (id: string, submitting: boolean) => void;
    onResultChange: (id: string, correct: boolean) => void;
}>;

function renderHeadingBlock(kind: 'h1' | 'h2' | 'h3', content: string, key: string): ReactNode {
    const rendered = renderInline(parseInlineMarkdown(content), key);

    if (kind === 'h1') {
        return (
            <h1 key={key} className="markdown-preview-h1">
                {rendered}
            </h1>
        );
    }
    if (kind === 'h2') {
        return (
            <h2 key={key} className="markdown-preview-h2">
                {rendered}
            </h2>
        );
    }
    return (
        <h3 key={key} className="markdown-preview-h3">
            {rendered}
        </h3>
    );
}

function renderListBlock(kind: 'ul' | 'ol', items: string[], key: string): ReactNode {
    const listItems = items.map((item, i) => (
        <li key={`${key}-${i}`}>{renderInline(parseInlineMarkdown(item), `${key}-${i}`)}</li>
    ));

    if (kind === 'ul') {
        return (
            <ul key={key} className="markdown-preview-ul">
                {listItems}
            </ul>
        );
    }

    return (
        <ol key={key} className="markdown-preview-ol">
            {listItems}
        </ol>
    );
}

function renderReferenceBlock(key: string, label: string): ReactNode {
    return (
        <p key={key} className="markdown-preview-ref-wrap">
            <span className="markdown-preview-ref-fallback">{label}</span>
        </p>
    );
}

function renderInvalidBlock(key: string, raw: string): ReactNode {
    return (
        <div
            key={key}
            className="alert alert-warning markdown-preview-invalid-block small mb-2"
            role="alert"
        >
            {INVALID_BLOCK_MESSAGE}
            <pre className="mb-0 mt-1 small font-monospace">{raw}</pre>
        </div>
    );
}

function renderStaticBlock(block: NonCheckpointBlock, key: string): ReactNode {
    switch (block.kind) {
        case 'h1':
        case 'h2':
        case 'h3':
            return renderHeadingBlock(block.kind, block.content, key);
        case 'ul':
        case 'ol':
            return renderListBlock(block.kind, block.items, key);
        case 'code':
            return (
                <pre key={key} className="markdown-preview-pre">
                    <code className="markdown-preview-code">{block.content}</code>
                </pre>
            );
        case 'sim_ref':
        case 'scenario_ref':
            return renderReferenceBlock(key, block.label);
        case 'invalid_block':
            return renderInvalidBlock(key, block.raw);
        case 'p':
            return (
                <p key={key} className="markdown-preview-p">
                    {renderInline(parseInlineMarkdown(block.content), key)}
                </p>
            );
    }
}

function getCheckpointOptionName(checkpointId: string): string {
    return `checkpoint-option-${checkpointId}`;
}

function getSelectedCheckpointAnswer(form: HTMLFormElement, checkpointId: string): string | null {
    const selector = `input[name="${getCheckpointOptionName(checkpointId)}"]:checked`;
    return form.querySelector<HTMLInputElement>(selector)?.value ?? null;
}

function getCheckpointFeedbackClass(correct: boolean): string {
    return correct
        ? 'markdown-preview-checkpoint-feedback markdown-preview-checkpoint-feedback-correct'
        : 'markdown-preview-checkpoint-feedback markdown-preview-checkpoint-feedback-incorrect';
}

function renderCheckpointFeedback(result: CheckpointResult): ReactNode {
    return (
        <p className={getCheckpointFeedbackClass(result.correct)}>
            {result.correct ? 'Correct!' : 'Incorrect. Review the material and try again.'}
        </p>
    );
}

function renderCheckpointForm(
    block: CheckpointBlock,
    blockKey: string,
    submitting: boolean,
    onSubmit: (event: React.SyntheticEvent<HTMLFormElement>) => void,
): ReactNode {
    return (
        <form onSubmit={onSubmit} className="markdown-preview-checkpoint-form">
            <div
                className="markdown-preview-checkpoint-options"
                role="radiogroup"
                aria-label={block.question}
            >
                {block.options.map((opt, optIdx) => (
                    <label
                        key={`${blockKey}-opt-${optIdx}`}
                        className="markdown-preview-checkpoint-option"
                    >
                        <input
                            type="radio"
                            name={getCheckpointOptionName(block.id)}
                            required
                            value={opt}
                            disabled={submitting}
                        />
                        <span>{opt}</span>
                    </label>
                ))}
            </div>
            <>
                <p className="visually-hidden">
                    <output>{submitting ? 'Submitting…' : ''}</output>
                </p>
                <button
                    type="submit"
                    className="btn btn-primary markdown-preview-checkpoint-submit"
                    disabled={submitting}
                >
                    {submitting ? 'Submitting…' : 'Submit'}
                </button>
            </>
        </form>
    );
}

function MarkdownCheckpointBlock({
    block,
    blockKey,
    result,
    submitting,
    onSubmitCheckpointAttempt,
    onSubmittingChange,
    onResultChange,
}: MarkdownCheckpointBlockProps) {
    const [failed, setFailed] = useState(false);
    const { validationRef, requestValidationFocus } = useValidationFocus();
    const feedback = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (result?.submitted) feedback.current?.focus();
    }, [result?.submitted]);
    const handleSubmit = (event: React.SyntheticEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (submitting) return;
        const selectedAnswer = getSelectedCheckpointAnswer(event.currentTarget, block.id);
        if (selectedAnswer == null) {
            event.currentTarget.querySelector<HTMLInputElement>('input[type="radio"]')?.focus();
            return;
        }

        const correct = selectedAnswer === block.answer;
        setFailed(false);
        onSubmittingChange(block.id, true);

        Promise.resolve()
            .then(() =>
                onSubmitCheckpointAttempt?.({
                    checkpoint_id: block.id,
                    selected_answer: selectedAnswer,
                    correct,
                }),
            )
            .then(() => onResultChange(block.id, correct))
            .catch(() => {
                setFailed(true);
                requestValidationFocus();
            })
            .finally(() => onSubmittingChange(block.id, false));
    };

    return (
        <div className="markdown-preview-checkpoint">
            <p className="markdown-preview-checkpoint-question">{block.question}</p>
            {failed && (
                <p ref={validationRef} tabIndex={-1} role="alert">
                    Checkpoint feedback could not be confirmed. Try again.
                </p>
            )}
            {result?.submitted ? (
                <div ref={feedback} tabIndex={-1} role="status">
                    {renderCheckpointFeedback(result)}
                </div>
            ) : (
                renderCheckpointForm(block, blockKey, submitting, handleSubmit)
            )}
        </div>
    );
}

export default function MarkdownPreview({
    source,
    onSubmitCheckpointAttempt,
}: MarkdownPreviewProps) {
    const [checkpointResults, setCheckpointResults] = useState<CheckpointResultsMap>({});
    const [checkpointSubmitting, setCheckpointSubmitting] = useState<CheckpointSubmittingMap>({});
    const blocks = useMemo(
        () => (typeof source === 'string' && source ? parseBlocks(source) : []),
        [source],
    );

    if (!source || typeof source !== 'string') {
        return null;
    }

    const handleCheckpointSubmittingChange = (id: string, submitting: boolean) => {
        setCheckpointSubmitting((prev) => ({ ...prev, [id]: submitting }));
    };

    const handleCheckpointResultChange = (id: string, correct: boolean) => {
        setCheckpointResults((prev) => ({ ...prev, [id]: { submitted: true, correct } }));
    };

    return (
        <div className="markdown-preview">
            {blocks.map((block, idx) => {
                const key = `block-${idx}`;
                if (block.kind === 'checkpoint') {
                    return (
                        <MarkdownCheckpointBlock
                            key={key}
                            block={block}
                            blockKey={key}
                            {...(checkpointResults[block.id] === undefined
                                ? {}
                                : { result: checkpointResults[block.id] })}
                            submitting={checkpointSubmitting[block.id] === true}
                            {...(onSubmitCheckpointAttempt === undefined
                                ? {}
                                : { onSubmitCheckpointAttempt: onSubmitCheckpointAttempt })}
                            onSubmittingChange={handleCheckpointSubmittingChange}
                            onResultChange={handleCheckpointResultChange}
                        />
                    );
                }

                return renderStaticBlock(block, key);
            })}
        </div>
    );
}
