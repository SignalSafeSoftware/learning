import { expect, it } from 'vitest';
import { compileTreeSpec, decompileTreeSpec } from '@signalsafe/tree-spec';
import { parseScenarioGraph } from '../../src/content/scenarioGraph.js';

it('displays native prompt defaults without rewriting frozen bytes and preserves exact stimuli through editing', () => {
    const stimulus = {
        snapshot_format: 'scenario-template-v1',
        template_release_id: '00000000-0000-4000-8000-000000000001',
        template_id: '00000000-0000-4000-8000-000000000002',
        version: 1,
        digest: 'a'.repeat(64),
        variant_key: null,
        channel: 'email',
        device_contract: '9d0550020cf0318f4f098cdf56ae655436d573a622bda4ceeeb596afdd4d0bda',
        payload: { schema_version: 1, entry_point: { app: 'email', screen: 'list' } },
    };
    const raw = {
        start_node: 's',
        nodes: {
            s: {
                prompt: 'Verify sender',
                choices: [{ id: 'v', label: 'Verify' }],
                render_hints: { simulator: stimulus, sender: 'Exact authored sender' },
            },
        },
        transitions: [{ from: ['s', 'v'], to: 'END', outcome: 'safe' }],
    };
    const frozen = JSON.stringify(raw);
    const parsed = parseScenarioGraph(raw);
    expect(JSON.stringify(raw)).toBe(frozen);
    expect(parsed.value).not.toBeNull();
    if (parsed.value === null) throw new Error('Native default could not be displayed');
    const edited = compileTreeSpec(decompileTreeSpec(parsed.value));
    expect(edited.nodes.s?.render_hints).toEqual(raw.nodes.s.render_hints);
    expect(JSON.stringify(raw)).toBe(frozen);
});
