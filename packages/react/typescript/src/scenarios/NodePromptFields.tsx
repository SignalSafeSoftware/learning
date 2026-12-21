import { MarkdownEditor } from '@signalsafe/content-editor-react/MarkdownEditor';
import type { InspectorNodeRenderContext } from '@signalsafe/tree-spec-editor';

export interface NodePromptFieldsProps {
    context: InspectorNodeRenderContext;
}

/** Display is stored in the existing prompt field for compatibility. */
export default function NodePromptFields({ context }: Readonly<NodePromptFieldsProps>) {
    const { node, isPublished, onUpdateNode } = context;
    return (
        <MarkdownEditor
            key={node.id}
            label="Display"
            minimal
            markdown={node.prompt}
            disabled={isPublished}
            onChange={(prompt) => onUpdateNode({ prompt })}
        />
    );
}
