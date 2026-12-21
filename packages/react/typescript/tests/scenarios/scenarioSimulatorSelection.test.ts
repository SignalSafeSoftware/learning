// @vitest-environment node
import { expect, it } from 'vitest';
import { validScenarioStimuli } from '@signalsafe/learning-core/content/scenarioStimuli';
import {
    nodeSimulatorSelection,
    withNodeSimulator,
} from '../../src/scenarios/scenarioSimulatorSelection.js';
import { simulatorScenario, scenarioSimulatorSnapshot } from './scenarioSimulatorFixture.js';

it('selects and clears one node without replacing another simulator or unrelated hints', () => {
    const first = scenarioSimulatorSnapshot();
    const second = { ...first, template_release_id: '00000000-0000-4000-8000-000000000111' };
    const one = withNodeSimulator(simulatorScenario, 'first', first);
    const both = withNodeSimulator(one, 'second', second);
    expect(nodeSimulatorSelection(both, 'first')).toEqual({ kind: 'selected', snapshot: first });
    expect(nodeSimulatorSelection(both, 'second')).toEqual({ kind: 'selected', snapshot: second });
    expect(validScenarioStimuli(both)).toBe(true);
    const cleared = withNodeSimulator(both, 'first', null);
    expect(cleared.nodes.first?.render_hints).toEqual({ layout: 'retained' });
    expect(cleared.nodes.second).toBe(both.nodes.second);
    expect(nodeSimulatorSelection(cleared, 'first')).toEqual({ kind: 'none' });
    expect(simulatorScenario.nodes.first?.render_hints).toEqual({ layout: 'retained' });
    const reopened = JSON.parse(JSON.stringify(both));
    expect(nodeSimulatorSelection(reopened, 'first')).toEqual({
        kind: 'selected',
        snapshot: first,
    });
    expect(nodeSimulatorSelection(reopened, 'second')).toEqual({
        kind: 'selected',
        snapshot: second,
    });
});
it('leaves a newly added node without a simulator and preserves invalid saved data for explicit correction', () => {
    const selected = withNodeSimulator(simulatorScenario, 'first', scenarioSimulatorSnapshot());
    const next = { ...selected, nodes: { ...selected.nodes, third: { prompt: 'No simulator' } } };
    expect(nodeSimulatorSelection(next, 'third')).toEqual({ kind: 'none' });
    expect(
        nodeSimulatorSelection(
            { ...next, nodes: { broken: { render_hints: { simulator: {} } } } },
            'broken',
        ),
    ).toEqual({ kind: 'invalid' });
    expect(() => withNodeSimulator(next, 'missing', null)).toThrow('existing scenario node');
});
it('bounds the complete graph while updating only one node', () => {
    const snapshot = scenarioSimulatorSnapshot();
    const large = {
        ...simulatorScenario,
        nodes: { ...simulatorScenario.nodes, first: { prompt: 'x'.repeat(3_999_500) } },
    };
    expect(() => withNodeSimulator(large, 'first', snapshot)).toThrow('too large');
});
