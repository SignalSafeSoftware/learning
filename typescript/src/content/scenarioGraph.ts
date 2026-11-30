import { parseTreeSpecWire } from '@signalsafe/tree-spec';
import { isTreeSpecWire, type TreeSpecIssueCode, type TreeSpecWire } from '@signalsafe/tree-spec';
import { isRecord } from '@signalsafe/tree-spec';
import { portableTemplateJson } from './portableJson.js';

/** Native TreeSpec defaults an omitted node type to prompt. This display adapter
 * materializes that documented default without changing the frozen wire snapshot. */
export function parseScenarioGraph(value: unknown) {
    if (!portableTemplateJson(value)) return parseTreeSpecWire(null);
    if (!isRecord(value) || !isRecord(value.nodes)) return parseTreeSpecWire(value);
    const nodes = Object.fromEntries(
        Object.entries(value.nodes).map(([id, node]) => [
            id,
            isRecord(node) && !Object.prototype.hasOwnProperty.call(node, 'type')
                ? { ...node, type: 'prompt' }
                : node,
        ]),
    );
    return parseTreeSpecWire({ ...value, nodes });
}

const STRUCTURAL_GRAPH_ERRORS: ReadonlySet<TreeSpecIssueCode> = new Set([
    'invalid_root',
    'invalid_field_type',
    'invalid_field_value',
    'unsupported_wire_version',
]);

/** Drafts may contain unconnected/new nodes; publication still uses the strict decoder. */
export function parseScenarioDraftGraph(value: unknown): TreeSpecWire | null {
    if (!isTreeSpecWire(value)) return null;
    const parsed = parseScenarioGraph(value);
    if (parsed.value !== null) return parsed.value;
    const blocked = parsed.issues.some((issue) => {
        const field = issue.path?.at(-1);
        const unfinishedText =
            issue.code === 'invalid_field_value' && (field === 'prompt' || field === 'label');
        return (
            issue.severity === 'error' &&
            !unfinishedText &&
            (issue.code === undefined || STRUCTURAL_GRAPH_ERRORS.has(issue.code))
        );
    });
    if (blocked) return null;
    return value;
}
