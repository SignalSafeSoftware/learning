import { assessmentOutcome, scenarioOutcomes } from './scenarioOutcomeCatalog.js';
import { END_NODE_ID, isRecord, type TreeGraph } from '@signalsafe/tree-spec';

interface ChoiceClassification {
    nodeId: string;
    choiceId: string;
    outcome: string;
}
function classifications(meta: Record<string, unknown> | undefined): ChoiceClassification[] {
    const bucket = meta?.scenario_assessment;
    if (!isRecord(bucket) || !Array.isArray(bucket.choice_outcomes)) return [];
    return bucket.choice_outcomes.flatMap((entry: unknown) => {
        if (
            !isRecord(entry) ||
            typeof entry.nodeId !== 'string' ||
            typeof entry.choiceId !== 'string'
        )
            return [];
        const outcome = entry.outcome;
        return typeof outcome === 'string' && outcome.length > 0
            ? [{ nodeId: entry.nodeId, choiceId: entry.choiceId, outcome }]
            : [];
    });
}
export function scenarioChoiceOutcome(
    meta: Record<string, unknown> | undefined,
    nodeId: string,
    choiceId: string,
) {
    return classifications(meta).find(
        (entry) => entry.nodeId === nodeId && entry.choiceId === choiceId,
    )?.outcome;
}
function writeClassifications(
    meta: Record<string, unknown> | undefined,
    entries: ChoiceClassification[],
) {
    const bucket = meta?.scenario_assessment;
    return {
        ...meta,
        scenario_assessment: { ...(isRecord(bucket) ? bucket : {}), choice_outcomes: entries },
    };
}
export function setScenarioChoiceOutcome(
    tree: TreeGraph,
    nodeId: string,
    choiceId: string,
    outcome: string,
): TreeGraph {
    const resolved = assessmentOutcome(tree._meta, outcome);
    if (!resolved || !scenarioOutcomes(tree._meta).some((row) => row.key === outcome))
        throw new Error('Select a catalog outcome with an assessment rule.');
    return {
        ...tree,
        _meta: writeClassifications(tree._meta, [
            ...classifications(tree._meta).filter(
                (entry) => entry.nodeId !== nodeId || entry.choiceId !== choiceId,
            ),
            { nodeId, choiceId, outcome },
        ]),
        transitions: tree.transitions.map((edge) =>
            edge.fromNodeId === nodeId &&
            edge.fromChoiceId === choiceId &&
            edge.toNodeId === END_NODE_ID
                ? { ...edge, outcome: resolved }
                : edge,
        ),
    };
}
export function renameScenarioOutcomeReferences(
    tree: TreeGraph,
    oldNode: string,
    newNode: string,
    choiceRename?: Readonly<{ oldKey: string; newKey: string }>,
): TreeGraph {
    if (!isRecord(tree._meta?.scenario_assessment)) return tree;
    return {
        ...tree,
        _meta: writeClassifications(
            tree._meta,
            classifications(tree._meta).map((entry) =>
                entry.nodeId === oldNode
                    ? {
                          ...entry,
                          nodeId: newNode,
                          choiceId:
                              choiceRename && entry.choiceId === choiceRename.oldKey
                                  ? choiceRename.newKey
                                  : entry.choiceId,
                      }
                    : entry,
            ),
        ),
    };
}

export function scenarioCompletionTitle(counts: Readonly<Record<string, bigint>>) {
    if ((counts.compromised ?? 0n) > 0n) return 'Failed';
    return (counts.at_risk ?? 0n) > 0n ? 'Success but risky' : 'Success';
}
