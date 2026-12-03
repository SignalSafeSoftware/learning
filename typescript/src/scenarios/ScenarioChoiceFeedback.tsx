import { compileTreeSpec, isRecord } from '@signalsafe/tree-spec';
import type { InspectorChoiceRenderContext } from '@signalsafe/tree-spec-editor';
import { resolveFeedbackForTransition } from '@signalsafe/simulator-core/nodeView';
import { MarkdownEditor } from '@signalsafe/content-editor-react/MarkdownEditor';
import type { TreeGraph } from '@signalsafe/tree-spec';

export function ScenarioChoiceFeedback({
    context,
    onChange,
}: Readonly<{ context: InspectorChoiceRenderContext; onChange: (tree: TreeGraph) => void }>) {
    const { tree, node, choice, transition, isPublished, onUpdateNode } = context;
    const feedback = resolveFeedbackForTransition(
        compileTreeSpec(tree),
        node.id,
        choice.id,
        transition?.feedback,
    );
    const patch = (value: Record<string, unknown>) => {
        const raw = transition ? transition.feedback : choice.feedback;
        const next = { ...(isRecord(raw) ? raw : {}), ...feedback, ...value };
        if (transition)
            onChange({
                ...tree,
                transitions: tree.transitions.map((edge) =>
                    edge.id === transition.id ? { ...edge, feedback: next } : edge,
                ),
            });
        else
            onUpdateNode({
                choices: node.choices.map((item) =>
                    item.id === choice.id ? { ...item, feedback: next } : item,
                ),
            });
    };
    const titleId = `choice-feedback-title-${node.id}-${choice.id}`;
    return (
        <div className="graph-editor-field-stack">
            <div className="graph-editor-field">
                <label htmlFor={titleId} className="graph-editor-field__label">
                    Feedback title
                </label>
                <input
                    id={titleId}
                    className="graph-editor-input"
                    disabled={isPublished}
                    value={feedback?.title ?? ''}
                    onChange={(event) => patch({ title: event.target.value })}
                />
            </div>
            <MarkdownEditor
                label="Feedback explanation"
                minimal
                showLinkControl={false}
                disabled={isPublished}
                markdown={feedback?.body ?? ''}
                onChange={(body) => patch({ body })}
            />
            <div className="graph-editor-field">
                <label htmlFor={`${titleId}-takeaway`} className="graph-editor-field__label">
                    Takeaway
                </label>
                <input
                    id={`${titleId}-takeaway`}
                    className="graph-editor-input"
                    disabled={isPublished}
                    value={feedback?.takeaway ?? ''}
                    onChange={(event) => patch({ takeaway: event.target.value })}
                />
            </div>
        </div>
    );
}
