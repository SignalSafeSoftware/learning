import { isRecord, type TreeSpecWire } from '@signalsafe/tree-spec';
import { zScenarioSimulatorSnapshot } from '@signalsafe/learning-core/contracts/delivery/zod';
import type { ScenarioSimulatorSnapshot } from '@signalsafe/learning-core/contracts/delivery/types';

const MAX_SCENARIO_BYTES = 4_000_000;

type NodeSimulatorSelection =
    | Readonly<{ kind: 'none' }>
    | Readonly<{ kind: 'invalid' }>
    | Readonly<{ kind: 'selected'; snapshot: ScenarioSimulatorSnapshot }>;

export function nodeSimulatorSelection(
    graph: TreeSpecWire,
    nodeId: string,
): NodeSimulatorSelection {
    const value = graph.nodes[nodeId]?.render_hints?.simulator;
    if (value === undefined) return { kind: 'none' } as const;
    const parsed = zScenarioSimulatorSnapshot.safeParse(value);
    return parsed.success
        ? ({ kind: 'selected', snapshot: parsed.data } as const)
        : ({ kind: 'invalid' } as const);
}

/** Change only the selected node; preserve other nodes and unrelated render hints. */
export function withNodeSimulator(
    graph: TreeSpecWire,
    nodeId: string,
    snapshot: ScenarioSimulatorSnapshot | null,
): TreeSpecWire {
    const node = graph.nodes[nodeId];
    if (!node) throw new Error('Select an existing scenario node.');
    const hints = isRecord(node.render_hints) ? { ...node.render_hints } : {};
    if (snapshot) hints.simulator = snapshot;
    else delete hints.simulator;
    const result = {
        ...graph,
        nodes: { ...graph.nodes, [nodeId]: { ...node, render_hints: hints } },
    };
    if (
        snapshot &&
        new TextEncoder().encode(JSON.stringify(result)).byteLength > MAX_SCENARIO_BYTES
    )
        throw new RangeError('The simulator is too large for this scenario.');
    return result;
}
