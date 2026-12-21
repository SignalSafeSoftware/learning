import type { TreeSpecWire } from '@signalsafe/tree-spec';
import { zScenarioSimulatorSnapshot } from '@signalsafe/learning-core/contracts/delivery/zod';
import { templatePreview } from '../authoring/staffTemplateFixture.js';

export const simulatorScenario: TreeSpecWire = {
    wire_version: 1,
    start_node: 'first',
    nodes: {
        first: {
            type: 'prompt',
            prompt: 'Review the message',
            choices: [{ id: 'next', label: 'Next' }],
            render_hints: { layout: 'retained' },
        },
        second: {
            type: 'prompt',
            prompt: 'Verify the sender',
            choices: [{ id: 'report', label: 'Report' }],
        },
    },
    transitions: [
        { from: ['first', 'next'], to: 'second' },
        { from: ['second', 'report'], to: 'END', outcome: 'safe' },
    ],
};
export function scenarioSimulatorSnapshot() {
    const source = templatePreview();
    return zScenarioSimulatorSnapshot.parse({
        snapshot_format: 'scenario-template-v1',
        template_release_id: source.release_id,
        template_id: source.template_id,
        version: source.version,
        digest: source.digest,
        variant_key: null,
        channel: source.channel,
        device_contract: source.device_contract,
        payload: source.simulator_json,
    });
}
