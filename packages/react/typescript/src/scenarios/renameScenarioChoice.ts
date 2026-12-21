import { renameScenarioOutcomeReferences } from './scenarioChoiceOutcomes.js';
import { renameNodeChoiceId, type EditorTree } from '@signalsafe/tree-spec-editor-core';

/** Choice keys are local to their parent node; answer option identities stay independent. */
export function renameScenarioChoice(
    tree: EditorTree,
    nodeId: string,
    oldKey: string,
    value: string,
): EditorTree {
    const key = value.trim();
    const node = tree.nodes[nodeId];
    if (!node?.choices.some((choice) => choice.id === oldKey))
        throw new Error('The choice no longer exists.');
    if (key === oldKey) return tree;
    if (!key) throw new Error('Enter a choice key.');
    if (['__proto__', 'constructor', 'prototype'].includes(key))
        throw new Error('This choice key is reserved.');
    if (/\p{Cc}/u.test(key)) throw new Error('Choice keys cannot contain control characters.');
    if (node.choices.some((choice) => choice.id === key))
        throw new Error('A choice on this node already uses this key.');
    const renamed = renameNodeChoiceId(tree, nodeId, oldKey, key);
    if (!renamed) throw new Error('Could not rename the choice.');
    return renameScenarioOutcomeReferences(renamed, nodeId, nodeId, { oldKey, newKey: key });
}
