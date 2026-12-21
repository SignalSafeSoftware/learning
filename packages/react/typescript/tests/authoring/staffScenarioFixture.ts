import type { StaffScenarioPublishInput } from '@signalsafe/learning-core/contracts/authoring/types';
export const scenarioBody: StaffScenarioPublishInput = {
    release_id: '00000000-0000-4000-8000-000000000992',
    scenario_id: '00000000-0000-4000-8000-000000000993',
    slug: 'verify-sender',
    title: 'Verify sender',
    category: 'security',
    difficulty: 1,
    version: 1,
    tree_spec: {
        start_node: 'start',
        nodes: {
            start: { prompt: 'Verify this sender', choices: [{ id: 'verify', label: 'Verify' }] },
        },
        transitions: [{ from: ['start', 'verify'], to: 'END', outcome: 'safe' }],
    },
    published_at: '2026-01-01T00:00:00Z',
};
export function scenarioReceipt(body: StaffScenarioPublishInput) {
    return {
        operation_id: '00000000-0000-0000-0000-000000000099',
        release_id: body.release_id,
        scenario_id: body.scenario_id,
        actor_id: '43001',
        version: body.version,
        action: 'publish',
        digest: 'a'.repeat(64),
        created_at: body.published_at,
    };
}
