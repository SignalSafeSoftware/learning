// @vitest-environment node
import { expect, it } from 'vitest';
import { decompileTreeSpec } from '@signalsafe/tree-spec';
import {
    assessmentOutcome,
    patchOutcomeCatalog,
    scenarioOutcomes,
} from '../../src/scenarios/scenarioOutcomeCatalog.js';
import { setScenarioChoiceOutcome } from '../../src/scenarios/scenarioChoiceOutcomes.js';
import { prepareScenarioPreview } from '../../src/scenarios/scenarioPreviewSession.js';

it('keeps portable catalog appearance separate from custom assessment rules', () => {
    const custom = { key: 'needs_review', name: 'Needs review', color: '#9933cc', position: 3 };
    const catalog = [...scenarioOutcomes(undefined), custom];
    const meta = patchOutcomeCatalog(undefined, {
        outcomes: catalog,
        outcome_rules: { needs_review: 'at_risk' },
    });
    expect(assessmentOutcome(meta, 'needs_review')).toBe('at_risk');
    expect(assessmentOutcome(undefined, 'needs_review')).toBeUndefined();
    const tree = decompileTreeSpec({
        wire_version: 1,
        start_node: 'first',
        nodes: {
            first: { type: 'prompt', prompt: 'Question', choices: [{ id: 'go', label: 'Go' }] },
        },
        transitions: [{ from: ['first', 'go'], to: 'END', outcome: 'safe' }],
        _meta: meta,
    });
    const next = setScenarioChoiceOutcome(tree, 'first', 'go', 'needs_review');
    expect(next.transitions[0]?.outcome).toBe('at_risk');
    expect(next._meta?.scenario_assessment).toMatchObject({
        choice_outcomes: [{ nodeId: 'first', choiceId: 'go', outcome: 'needs_review' }],
    });
    expect(() => setScenarioChoiceOutcome(tree, 'first', 'go', 'unknown')).toThrow();
});
it('rejects malformed catalog data before running preview', () => {
    const result = prepareScenarioPreview({
        wire_version: 1,
        start_node: 'first',
        nodes: {
            first: { type: 'prompt', prompt: 'Question', choices: [{ id: 'go', label: 'Go' }] },
        },
        transitions: [{ from: ['first', 'go'], to: 'END', outcome: 'safe' }],
        _meta: {
            scenario_assessment: {
                outcomes: [{ key: 'safe', name: 'Safe', color: 'red', position: 0 }],
            },
        },
    });
    expect(result.spec).toBeNull();
    expect(result.errors).toContain('The outcome catalog is invalid.');
});
