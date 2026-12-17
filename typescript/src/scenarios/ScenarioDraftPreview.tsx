import { ScenarioSimulatorStimulus } from './ScenarioSimulatorStimulus.js';
import { zScenarioSimulatorSnapshot } from '@signalsafe/learning-core/contracts/delivery/zod';
import { keyedPreviewText } from './previewTextKeys.js';
import { scenarioChoiceOutcome, scenarioCompletionTitle } from './scenarioChoiceOutcomes.js';
import { createPortal } from 'react-dom';
import { useId, useRef, useState } from 'react';
import { useEditorControlContrast } from '@signalsafe/content-editor-react/useEditorControlContrast';
import ModalModule from '#bootstrap/Modal';
import { summarizeOutcomes } from '@signalsafe/tree-spec-assessment/outcomes';
import {
    TreeSpecDecisionView,
    DecisionFeedbackToast,
} from '@signalsafe/tree-spec-assessment/react/learner';
import { END_NODE_ID, type TreeSpecWire } from '@signalsafe/tree-spec';
import { scenarioOutcomeAppearance } from './scenarioOutcomeAppearance.js';
import { assessmentOutcome } from './scenarioOutcomeCatalog.js';
import { MarkdownContent } from '@signalsafe/content-editor-react/MarkdownContent';
import { EditorActionIcon } from '@signalsafe/content-editor-react/EditorActionIcon';
import { ReadableButton } from '@signalsafe/content-editor-react/ReadableButton';
import {
    prepareScenarioPreview,
    startScenarioPreview,
    chooseScenarioPreview,
    submitScenarioPreview,
    scenarioPreviewProgress,
    type ScenarioPreviewState,
} from './scenarioPreviewSession.js';
import '../delivery/learner.css';

const Modal = ModalModule.default ?? ModalModule;

function selectedOutcomeKeys(spec: TreeSpecWire, history: ScenarioPreviewState['history']) {
    return history.map(
        (step) =>
            scenarioChoiceOutcome(spec._meta, step.nodeId, step.choiceId) ??
            spec.transitions.find(
                (edge) => edge.from[0] === step.nodeId && edge.from[1] === step.choiceId,
            )?.outcome,
    );
}

function previewCompletionTitle(
    error: ScenarioPreviewState['error'],
    counts: Parameters<typeof scenarioCompletionTitle>[0],
): string {
    return error ? 'Preview error' : scenarioCompletionTitle(counts);
}

export function ScenarioPreviewSession({
    spec,
    progressTarget,
}: Readonly<{ spec: TreeSpecWire; progressTarget?: HTMLElement | null }>) {
    const contrastRoot = useRef<HTMLDivElement>(null);
    useEditorControlContrast(contrastRoot);
    const [state, setState] = useState(() => startScenarioPreview(spec));
    const [selected, setSelected] = useState<string[]>([]);
    const progress = scenarioPreviewProgress(spec, state);
    const notReached = Math.max(
        0,
        progress.total - new Set(state.history.map((step) => step.nodeId)).size,
    );
    const node = spec.nodes[state.nodeId];
    const simulator = zScenarioSimulatorSnapshot.safeParse(node?.render_hints?.simulator);
    const multiple = node?.response?.type === 'multiple';
    const options =
        node?.response?.type === 'multiple' ? node.response.options : (node?.choices ?? []);
    const appearances = scenarioOutcomeAppearance(spec._meta);
    const selectedKeys = selectedOutcomeKeys(spec, state.history);
    const outcomes = summarizeOutcomes(
        selectedKeys.map((key) => ({
            outcome: assessmentOutcome(spec._meta, key) ?? null,
            count: 1n,
        })),
    );
    const decide = (id: string) => {
        if (multiple)
            setSelected((previous) =>
                previous.includes(id) ? previous.filter((item) => item !== id) : [...previous, id],
            );
        else setState((previous) => chooseScenarioPreview(spec, previous, id));
    };
    return (
        <div
            ref={contrastRoot}
            className={simulator.success ? 'scenario-decision-layout' : undefined}
        >
            {simulator.success && <ScenarioSimulatorStimulus value={simulator.data.payload} />}
            <div className="scenario-decision-layout__response">
                {keyedPreviewText(state.displays).map(({ key, text }) => (
                    <div key={key}>
                        <MarkdownContent>{text}</MarkdownContent>
                    </div>
                ))}
                {state.error ? <p role="alert">{state.error}</p> : null}
                {state.nodeId === END_NODE_ID ? (
                    <div role="status">
                        <h3>{previewCompletionTitle(state.error, outcomes.byOutcome)}</h3>
                        <div className="d-flex gap-2 flex-wrap" aria-label="Outcome counts">
                            {Object.entries(appearances).map(([key, appearance]) => {
                                return (
                                    <span
                                        key={key}
                                        className="badge"
                                        style={{
                                            backgroundColor: appearance.color,
                                            color: appearance.textColor,
                                        }}
                                    >
                                        {appearance.label}:{' '}
                                        {selectedKeys.filter((selected) => selected === key).length}
                                    </span>
                                );
                            })}
                            <span className="badge text-bg-secondary">
                                Not reached: {notReached}
                            </span>
                        </div>
                    </div>
                ) : (
                    <TreeSpecDecisionView
                        node={
                            node
                                ? {
                                      id: state.nodeId,
                                      prompt: node.prompt ?? '',
                                      choices: options.map((option) => ({
                                          id: option.id,
                                          label: `${multiple && selected.includes(option.id) ? 'Selected: ' : ''}${option.label}`,
                                      })),
                                  }
                                : null
                        }
                        renderPrompt={(current) => (
                            <MarkdownContent>{current.prompt}</MarkdownContent>
                        )}
                        caption={
                            multiple
                                ? 'Select any combination, then submit your answer.'
                                : undefined
                        }
                        onChoice={decide}
                    />
                )}
                {multiple ? (
                    <ReadableButton
                        className="btn btn-primary mt-3"
                        onClick={() => {
                            setState((previous) => submitScenarioPreview(spec, previous, selected));
                            setSelected([]);
                        }}
                    >
                        Submit answer
                    </ReadableButton>
                ) : null}
                <DecisionFeedbackToast
                    className="border rounded mt-3"
                    closeLabel="Dismiss feedback"
                    feedback={
                        state.feedback
                            ? {
                                  title: state.feedback.title,
                                  body: state.feedback.body ? (
                                      <MarkdownContent>{state.feedback.body}</MarkdownContent>
                                  ) : undefined,
                                  takeaway: state.feedback.takeaway,
                                  ...(state.feedback.red_flags
                                      ? { redFlags: state.feedback.red_flags }
                                      : {}),
                              }
                            : null
                    }
                    onClose={() => setState((previous) => ({ ...previous, feedback: null }))}
                />
            </div>
            {progressTarget
                ? createPortal(
                      <output aria-label={`Decision ${progress.current} of ${progress.total}`}>
                          {progress.current}/{progress.total}
                      </output>,
                      progressTarget,
                  )
                : null}
        </div>
    );
}

function PreviewContent({
    wire,
    progressTarget,
}: Readonly<{ wire: TreeSpecWire; progressTarget: HTMLElement | null }>) {
    const [prepared] = useState(() => prepareScenarioPreview(wire));
    return prepared.spec ? (
        <ScenarioPreviewSession spec={prepared.spec} progressTarget={progressTarget} />
    ) : (
        <div role="alert">
            <p>Fix these issues before running the preview:</p>
            <ul>
                {keyedPreviewText(prepared.errors).map(({ key, text }) => (
                    <li key={key}>{text}</li>
                ))}
            </ul>
        </div>
    );
}

export function ScenarioDraftPreview({
    wire,
    title = 'Scenario preview',
}: Readonly<{ wire: TreeSpecWire | null; title?: string }>) {
    const titleId = useId();
    const [progressTarget, setProgressTarget] = useState<HTMLSpanElement | null>(null);
    const [restartId, setRestartId] = useState(0);
    const [snapshot, setSnapshot] = useState<TreeSpecWire | null>(null);
    return (
        <>
            <ReadableButton
                type="button"
                className="btn btn-outline-secondary btn-sm"
                aria-label="Preview scenario"
                title="Preview scenario"
                disabled={wire === null}
                onClick={() => setSnapshot(wire)}
            >
                <EditorActionIcon action="preview" />
            </ReadableButton>
            {snapshot ? (
                <Modal
                    show
                    onHide={() => setSnapshot(null)}
                    size="lg"
                    scrollable
                    aria-labelledby={titleId}
                >
                    <Modal.Header closeButton>
                        <Modal.Title id={titleId}>{title}</Modal.Title>
                    </Modal.Header>
                    <Modal.Body>
                        <PreviewContent
                            key={restartId}
                            wire={snapshot}
                            progressTarget={progressTarget}
                        />
                    </Modal.Body>
                    <Modal.Footer
                        className="justify-content-between"
                        style={{
                            display: 'grid',
                            gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)',
                        }}
                    >
                        <ReadableButton
                            type="button"
                            className="btn btn-outline-secondary"
                            style={{ justifySelf: 'start' }}
                            onClick={() => setRestartId((previous) => previous + 1)}
                        >
                            Restart preview
                        </ReadableButton>
                        <span ref={setProgressTarget} className="text-center" />
                        <ReadableButton
                            className="btn btn-outline-secondary"
                            style={{ justifySelf: 'end' }}
                            onClick={() => setSnapshot(null)}
                        >
                            Close preview
                        </ReadableButton>
                    </Modal.Footer>
                </Modal>
            ) : null}
        </>
    );
}
