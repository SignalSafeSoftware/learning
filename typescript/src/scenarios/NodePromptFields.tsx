import type { InspectorNodeRenderContext } from '@signalsafe/tree-spec-editor';

export interface NodePromptFieldsProps {
    context: InspectorNodeRenderContext;
}

/** The prompt textarea uses the editor's field classes and read-only state. */
export default function NodePromptFields({ context }: Readonly<NodePromptFieldsProps>) {
    const { node, isPublished, onUpdateNode } = context;
    const promptId = `node-prompt-${node.id}`;

    return (
        <div className="graph-editor-field graph-editor-spacing--mb-2">
            <label className="graph-editor-field__label" htmlFor={promptId}>
                Prompt
            </label>
            <textarea
                id={promptId}
                className="graph-editor-textarea"
                rows={4}
                disabled={isPublished}
                value={node.prompt}
                onChange={(event) => onUpdateNode({ prompt: event.target.value })}
            />
        </div>
    );
}
