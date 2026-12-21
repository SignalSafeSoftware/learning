import type { TreeSpecWire } from '@signalsafe/tree-spec';
import { parseScenarioGraph } from './scenarioGraph.js';
import { portableTemplateJson } from './portableJson.js';

function validScenarioGraph(value: unknown): TreeSpecWire | null {
    if (!portableTemplateJson(value)) return null;
    if (new TextEncoder().encode(JSON.stringify(value)).byteLength > 4000000) return null;
    const parsed = parseScenarioGraph(value);
    if (parsed.value === null || parsed.issues.some((issue) => issue.severity === 'error'))
        return null;
    return parsed.value;
}
export function validScenarioSpec(value: unknown): boolean {
    return validScenarioGraph(value) !== null;
}

// Existing native scenario decision columns are VARCHAR(80).
export const MAX_SCENARIO_EXECUTION_ID_LENGTH = 80;
export function validScenarioPublicationSpec(value: unknown): boolean {
    const graph = validScenarioGraph(value);
    if (graph === null) return false;
    return Object.entries(graph.nodes).every(([id, node]) => {
        const length = Array.from(id).length;
        return (
            length > 0 &&
            length <= MAX_SCENARIO_EXECUTION_ID_LENGTH &&
            [node.choices, node.options]
                .flatMap((items) => items ?? [])
                .every((choice) => {
                    const choiceLength = Array.from(choice.id).length;
                    return choiceLength > 0 && choiceLength <= MAX_SCENARIO_EXECUTION_ID_LENGTH;
                })
        );
    });
}
