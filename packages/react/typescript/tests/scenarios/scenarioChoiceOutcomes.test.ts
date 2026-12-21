// @vitest-environment node
import { expect, it } from 'vitest';
import { decompileTreeSpec, type TreeGraph } from '@signalsafe/tree-spec';
import {
    scenarioChoiceOutcome,
    setScenarioChoiceOutcome,
    scenarioCompletionTitle,
    renameScenarioOutcomeReferences,
} from '../../src/scenarios/scenarioChoiceOutcomes.js';
import { renameScenarioChoice } from '../../src/scenarios/renameScenarioChoice.js';
import { renameScenarioNode } from '../../src/scenarios/renameScenarioNode.js';
function tree(): TreeGraph {
    return decompileTreeSpec({
        start_node: 'first',
        nodes: {
            first: { choices: [{ id: 'continue', label: 'Continue' }] },
            last: { choices: [{ id: 'finish', label: 'Finish' }] },
        },
        transitions: [
            { from: ['first', 'continue'], to: 'last' },
            { from: ['last', 'finish'], to: 'END', outcome: 'safe' },
        ],
    });
}
it('authors per-choice classifications without adding terminal outcomes to continuing transitions', () => {
    const initial = tree();
    const classified = setScenarioChoiceOutcome(initial, 'first', 'continue', 'at_risk');
    expect(scenarioChoiceOutcome(classified._meta, 'first', 'continue')).toBe('at_risk');
    expect(classified.transitions[0]?.outcome).toBeUndefined();
    expect(initial._meta).toBeUndefined();
    const changed = setScenarioChoiceOutcome(classified, 'first', 'continue', 'safe');
    expect(scenarioChoiceOutcome(changed._meta, 'first', 'continue')).toBe('safe');
    const terminal = setScenarioChoiceOutcome(changed, 'last', 'finish', 'compromised');
    expect(terminal.transitions[1]?.outcome).toBe('compromised');
});
it('updates classification references with both node and choice key renames', () => {
    const classified = setScenarioChoiceOutcome(tree(), 'first', 'continue', 'safe');
    const renamed = renameScenarioNode(
        renameScenarioChoice(classified, 'first', 'continue', 'check'),
        'first',
        'renamed',
    );
    expect(scenarioChoiceOutcome(renamed._meta, 'renamed', 'check')).toBe('safe');
    expect(scenarioChoiceOutcome(renamed._meta, 'first', 'continue')).toBeUndefined();
});
it('preserves unrelated metadata and ignores invalid classifications', () => {
    const input = tree();
    input._meta = {
        other: 'keep',
        scenario_assessment: {
            other: 'also keep',
            choice_outcomes: [
                null,
                { nodeId: 1 },
                { nodeId: 'first', choiceId: 'empty', outcome: '' },
                { nodeId: 'first', choiceId: 'missing', outcome: null },
                { nodeId: 'first', choiceId: 'continue', outcome: 'unknown' },
            ],
        },
    };
    expect(scenarioChoiceOutcome(input._meta, 'first', 'continue')).toBe('unknown');
    expect(setScenarioChoiceOutcome(input, 'first', 'continue', 'safe')._meta).toMatchObject({
        other: 'keep',
        scenario_assessment: { other: 'also keep' },
    });
    expect(scenarioChoiceOutcome({ scenario_assessment: {} }, 'first', 'continue')).toBeUndefined();
});
it.each([
    [{ safe: 5n }, 'Success'],
    [{ safe: 4n, at_risk: 1n }, 'Success but risky'],
    [{ safe: 4n, compromised: 1n }, 'Failed'],
    [{ at_risk: 1n, compromised: 1n }, 'Failed'],
])('derives the completion status from every classified choice', (counts, title) =>
    expect(scenarioCompletionTitle(counts)).toBe(title),
);

it('preserves unrelated choice classifications when renaming and leaves legacy metadata untouched', () => {
    const original = tree();
    expect(renameScenarioOutcomeReferences(original, 'first', 'renamed')).toBe(original);
    let classified = setScenarioChoiceOutcome(original, 'first', 'continue', 'safe');
    classified = setScenarioChoiceOutcome(classified, 'first', 'other', 'at_risk');
    classified = setScenarioChoiceOutcome(classified, 'last', 'finish', 'compromised');
    const renamed = renameScenarioChoice(classified, 'first', 'continue', 'renamed');
    expect(scenarioChoiceOutcome(renamed._meta, 'first', 'other')).toBe('at_risk');
    expect(scenarioChoiceOutcome(renamed._meta, 'last', 'finish')).toBe('compromised');
});
