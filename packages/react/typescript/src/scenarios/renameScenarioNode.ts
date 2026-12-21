import { renameScenarioOutcomeReferences } from './scenarioChoiceOutcomes.js';
import { END_NODE_ID, type EditorTree } from '@signalsafe/tree-spec-editor-core';

const RESERVED_NODE_KEYS = new Set([
    END_NODE_ID,
    '__END__',
    '__proto__',
    'constructor',
    'prototype',
]);

/** Rename structural references together without changing route identities or authored data. */
export function renameScenarioNode(tree: EditorTree, oldKey: string, value: string): EditorTree {
    const key = value.trim();
    if (!Object.hasOwn(tree.nodes, oldKey)) throw new Error('The node no longer exists.');
    if (key === oldKey) return tree;
    if (!key) throw new Error('Enter a node key.');
    if (RESERVED_NODE_KEYS.has(key)) throw new Error('This node key is reserved.');
    if (/\p{Cc}/u.test(key)) throw new Error('Node keys cannot contain control characters.');
    if (Object.hasOwn(tree.nodes, key)) throw new Error('A node already uses this key.');
    return renameScenarioOutcomeReferences(
        {
            ...tree,
            start_node: tree.start_node === oldKey ? key : tree.start_node,
            nodes: Object.fromEntries(
                Object.entries(tree.nodes).map(([id, node]) => [
                    id === oldKey ? key : id,
                    {
                        ...node,
                        ...(id === oldKey ? { id: key } : {}),
                        ...(node.next === oldKey ? { next: key } : {}),
                    },
                ]),
            ),
            transitions: tree.transitions.map((edge) => ({
                ...edge,
                fromNodeId: edge.fromNodeId === oldKey ? key : edge.fromNodeId,
                toNodeId: edge.toNodeId === oldKey ? key : edge.toNodeId,
            })),
        },
        oldKey,
        key,
    );
}
