import { contentCategories } from './categories.js';
import { operationId } from '@signalsafe/platform-core/operationId';
import type { StaffScenarioDraft, StaffScenarioPreview } from '../contracts/authoring/types.gen.js';
export function scenarioDraft(source?: StaffScenarioPreview): StaffScenarioDraft {
    return {
        kind: 'scenario',
        source_release_id: source?.release_id ?? null,
        scenario_id: source?.scenario_id ?? operationId(),
        slug: source?.slug ?? '',
        title: source?.title ?? '',
        description: source?.description ?? '',
        category: source?.category ?? '',
        categories: contentCategories(source ?? {}),
        difficulty: String(source?.difficulty ?? 1),
        version: String((source?.version ?? 0) + 1),
        tree_spec_json_text: JSON.stringify(
            source?.tree_spec ?? {
                start_node: 'start',
                nodes: {
                    start: {
                        prompt: 'Verify the sender',
                        choices: [{ id: 'verify', label: 'Verify' }],
                    },
                },
                transitions: [{ from: ['start', 'verify'], to: 'END', outcome: 'safe' }],
            },
            null,
            2,
        ),
    };
}
export function scenarioDraftJson(text: string): unknown {
    try {
        return JSON.parse(text);
    } catch {
        return null;
    }
}
