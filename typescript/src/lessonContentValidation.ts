const LESSON_SIMULATION_CHANNELS: ReadonlySet<string> = new Set(['email', 'sms', 'browser']);
/**
 * Lesson content validation: checkpoints, dynamic blocks, and markdown lint.
 * Used by the lesson form to block save on errors and show warnings.
 */

import {
    isEmptyMarkdownHeading,
    isH1MarkdownLine,
    isMarkdownHeadingWithTrailingSpace,
    isNumericRunId,
    isSafeLessonId,
    lineHasTrailingWhitespace,
    parseClosedDynamicBlock,
    parseQuotedAttributes,
    startsDynamicBlockLine,
    stripHtmlTags,
} from './markdown.js';

const ALLOWED_BLOCK_TYPES = new Set(['checkpoint', 'sim_ref', 'scenario_ref']);

function validateCheckpointLine(trimmed: string): string | null {
    const block = parseClosedDynamicBlock(trimmed);
    if (block?.type !== 'checkpoint') {
        return null;
    }
    const attrs = parseQuotedAttributes(
        block.attrsRaw,
        new Set(['id', 'question', 'options', 'answer']),
    );
    const question = (attrs['question'] ?? '').trim();
    const optionsRaw = (attrs['options'] ?? '').trim();
    const answer = (attrs['answer'] ?? '').trim();
    if (!question) return 'Checkpoint block must have question="...".';
    if (!optionsRaw)
        return 'Checkpoint block must have options="...|..." (pipe-separated, at least 2).';
    const options = optionsRaw
        .split('|')
        .map((o) => o.trim())
        .filter(Boolean);
    if (options.length < 2)
        return 'Checkpoint options must have at least 2 pipe-separated choices.';
    if (!answer) return 'Checkpoint block must have answer="..." matching one of the options.';
    if (!options.includes(answer))
        return 'Checkpoint answer must exactly match one of the options.';
    const id = (attrs['id'] ?? '').trim();
    if (id && !isSafeLessonId(id))
        return 'Checkpoint id must be alphanumeric, dashes, or underscores only.';
    return null;
}

function validateSimRefLine(trimmed: string): string | null {
    const block = parseClosedDynamicBlock(trimmed);
    if (block?.type !== 'sim_ref') {
        return null;
    }
    const attrs = parseQuotedAttributes(block.attrsRaw, new Set(['channel', 'run_id', 'label']));
    const channel = (attrs['channel'] ?? '').toLowerCase().trim();
    const run_id = (attrs['run_id'] ?? '').trim();
    if (!LESSON_SIMULATION_CHANNELS.has(channel))
        return 'sim_ref channel must be email, sms, or browser.';
    if (!isNumericRunId(run_id)) return 'sim_ref run_id must be a numeric run id.';
    return null;
}

function validateScenarioRefLine(trimmed: string): string | null {
    const block = parseClosedDynamicBlock(trimmed);
    if (block?.type !== 'scenario_ref') {
        return null;
    }
    const attrs = parseQuotedAttributes(
        block.attrsRaw,
        new Set(['scenario_id', 'scenario_version_id', 'label']),
    );
    const scenario_id = (attrs['scenario_id'] ?? '').trim();
    const label = (attrs['label'] ?? '').trim();
    if (!scenario_id) return 'scenario_ref must have scenario_id="...".';
    if (!isSafeLessonId(scenario_id))
        return 'scenario_ref scenario_id must be alphanumeric, dashes, or underscores.';
    if (!label) return 'scenario_ref must have label="...".';
    return null;
}

export interface LessonContentValidationResult {
    errors: string[];
    warnings: string[];
}

function getCheckpointId(trimmed: string): string | null {
    const block = parseClosedDynamicBlock(trimmed);
    if (block?.type !== 'checkpoint') {
        return null;
    }
    const attrs = parseQuotedAttributes(
        block.attrsRaw,
        new Set(['id', 'question', 'options', 'answer']),
    );
    const id = (attrs['id'] ?? '').trim();
    return id || null;
}

const MAX_LINE_LENGTH_LINT = 200;

interface LessonValidationState {
    errors: string[];
    warnings: string[];
    checkpointIds: Array<{ line: number; id: string }>;
    h1Count: number;
}

function validateDynamicBlockLine(
    trimmed: string,
    lineNum: number,
    state: LessonValidationState,
): boolean {
    if (!startsDynamicBlockLine(trimmed)) return false;

    const blockMatch = parseClosedDynamicBlock(trimmed);
    if (!blockMatch) {
        state.errors.push(
            `Line ${lineNum}: Unclosed or invalid dynamic block. Use :::type attr="val" ... ::: on one line (checkpoint, sim_ref, or scenario_ref).`,
        );
        return true;
    }

    const blockType = blockMatch.type;
    if (!ALLOWED_BLOCK_TYPES.has(blockType)) {
        state.errors.push(
            `Line ${lineNum}: Unknown dynamic block type "${blockType}". Use :::checkpoint, :::sim_ref, or :::scenario_ref.`,
        );
        return true;
    }

    const validationError = getDynamicBlockValidationError(blockType, trimmed);
    if (validationError) {
        state.errors.push(`Line ${lineNum}: ${validationError}`);
        return true;
    }

    if (blockType === 'checkpoint') {
        const id = getCheckpointId(trimmed);
        if (id) state.checkpointIds.push({ line: lineNum, id });
    }

    return true;
}

function getDynamicBlockValidationError(blockType: string, trimmed: string): string | null {
    switch (blockType) {
        case 'checkpoint':
            return validateCheckpointLine(trimmed);
        case 'sim_ref':
            return validateSimRefLine(trimmed);
        case 'scenario_ref':
            return validateScenarioRefLine(trimmed);
        default:
            return null;
    }
}

function addMarkdownLintWarnings(
    line: string,
    lineNum: number,
    state: LessonValidationState,
): void {
    if (line.length > MAX_LINE_LENGTH_LINT) {
        state.warnings.push(
            `Line ${lineNum}: Line longer than ${MAX_LINE_LENGTH_LINT} characters (${line.length}).`,
        );
    }

    if (isEmptyMarkdownHeading(line)) {
        state.warnings.push(`Line ${lineNum}: Empty heading. Add heading text.`);
    }

    if (isH1MarkdownLine(line)) {
        state.h1Count += 1;
    }

    if (isMarkdownHeadingWithTrailingSpace(line)) {
        state.warnings.push(`Line ${lineNum}: Trailing whitespace after heading.`);
    }
}

function addDuplicateCheckpointWarnings(state: LessonValidationState): void {
    const idToLines = new Map<string, number[]>();
    for (const { line, id } of state.checkpointIds) {
        const linesForId = idToLines.get(id) ?? [];
        linesForId.push(line);
        idToLines.set(id, linesForId);
    }

    for (const [id, lineList] of idToLines) {
        if (lineList.length > 1) {
            state.warnings.push(
                `Checkpoint id "${id}" is repeated on lines ${lineList.join(', ')}. Use unique ids.`,
            );
        }
    }
}

function addTrailingWhitespaceWarnings(lines: string[], state: LessonValidationState): void {
    const trailingLines: number[] = [];
    lines.forEach((line, index) => {
        if (lineHasTrailingWhitespace(line)) trailingLines.push(index + 1);
    });

    if (trailingLines.length === 0) return;

    state.warnings.push(
        trailingLines.length <= 3
            ? `Trailing whitespace on line(s) ${trailingLines.join(', ')}.`
            : `Trailing whitespace on ${trailingLines.length} lines (e.g. ${trailingLines.slice(0, 2).join(', ')}).`,
    );
}

function dedupeWarnings(warnings: string[]): string[] {
    const seenWarn = new Set<string>();
    return warnings.filter((warning) => {
        if (seenWarn.has(warning)) return false;
        seenWarn.add(warning);
        return true;
    });
}

export function validateLessonContent(md: string): LessonContentValidationResult {
    const raw = stripHtmlTags(md ?? '');
    const lines = raw.split(/\r?\n/);
    const state: LessonValidationState = {
        errors: [],
        warnings: [],
        checkpointIds: [],
        h1Count: 0,
    };

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i] ?? '';
        const trimmed = line.trim();
        const lineNum = i + 1;

        if (validateDynamicBlockLine(trimmed, lineNum, state)) continue;
        addMarkdownLintWarnings(line, lineNum, state);
    }

    addDuplicateCheckpointWarnings(state);

    if (state.h1Count > 1) {
        state.warnings.push(
            `Multiple H1 headings (${state.h1Count}). Consider using a single H1 for the title.`,
        );
    }

    addTrailingWhitespaceWarnings(lines, state);

    return { errors: state.errors, warnings: dedupeWarnings(state.warnings) };
}
