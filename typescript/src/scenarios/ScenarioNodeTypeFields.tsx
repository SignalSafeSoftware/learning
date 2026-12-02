import type { InspectorNodeRenderContext } from '@signalsafe/tree-spec-editor';

export function ScenarioNodeTypeFields({
    context,
}: Readonly<{ context: InspectorNodeRenderContext }>) {
    const { node, tree, isPublished, onUpdateNode } = context;
    const id = `node-type-${node.id}`;
    return (
        <>
            <div className="graph-editor-field">
                <label htmlFor={id} className="graph-editor-field__label">
                    Type
                </label>
                <select
                    id={id}
                    className="graph-editor-select"
                    value={node.type}
                    disabled={isPublished}
                    onChange={(event) => {
                        const type = event.target.value;
                        if (
                            type === 'node' &&
                            (node.choices.length > 0 || node.response?.type === 'multiple')
                        )
                            return;
                        onUpdateNode({ type });
                    }}
                >
                    <option value="prompt">prompt</option>
                    <option
                        value="node"
                        disabled={node.choices.length > 0 || node.response?.type === 'multiple'}
                        title={
                            node.choices.length > 0
                                ? 'Remove choices before changing to node'
                                : undefined
                        }
                    >
                        node
                    </option>
                    {node.type !== 'prompt' && node.type !== 'node' ? (
                        <option value={node.type} disabled>
                            {node.type}
                        </option>
                    ) : null}
                </select>
            </div>
            {node.type === 'node' ? (
                <div className="graph-editor-field">
                    <label htmlFor={`${id}-next`} className="graph-editor-field__label">
                        Next node
                    </label>
                    <select
                        id={`${id}-next`}
                        className="graph-editor-select"
                        value={node.next ?? ''}
                        disabled={isPublished}
                        onChange={(event) => onUpdateNode({ next: event.target.value })}
                    >
                        <option value="" disabled>
                            Select next node
                        </option>
                        {Object.values(tree.nodes)
                            .filter((target) => target.id !== node.id)
                            .map((target) => (
                                <option key={target.id} value={target.id}>
                                    {target.id}
                                </option>
                            ))}
                    </select>
                </div>
            ) : null}
        </>
    );
}
