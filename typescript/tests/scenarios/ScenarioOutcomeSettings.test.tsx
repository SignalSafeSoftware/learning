import { fireEvent, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { decompileTreeSpec } from '@signalsafe/tree-spec';
import { ScenarioOutcomeSettings } from '../../src/scenarios/ScenarioOutcomeSettings.js';
import { renderAuthoring } from '../authoring/authoringRenderFixture.js';
import { DEFAULT_OUTCOMES } from '@signalsafe/learning-core/content/outcomes';

it('adopts portable values without database IDs and omits redundant built-in assessment fields', () => {
    const tree = decompileTreeSpec({
        wire_version: 1,
        start_node: 'first',
        nodes: {
            first: { type: 'prompt', prompt: 'Question', choices: [{ id: 'go', label: 'Go' }] },
        },
        transitions: [{ from: ['first', 'go'], to: 'END', outcome: 'safe' }],
    });
    const onChange = vi.fn();
    const available = DEFAULT_OUTCOMES.map((row, index) => ({
        ...row,
        name: row.key === 'safe' ? 'Verified safe' : row.name,
        id: String(index + 1),
    }));
    renderAuthoring(
        <ScenarioOutcomeSettings
            tree={tree}
            available={available}
            onChange={onChange}
            readOnly={false}
        />,
    );
    expect(
        screen.queryByRole('button', { name: 'Update from outcome catalog' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Outcomes' })).not.toBeInTheDocument();
    expect(onChange.mock.calls[0]?.[0]._meta.scenario_assessment.outcomes).toEqual(
        DEFAULT_OUTCOMES.map((row) => ({
            ...row,
            name: row.key === 'safe' ? 'Verified safe' : row.name,
        })),
    );
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
});

it('shows assessment mapping only for custom catalog entries', () => {
    const tree = decompileTreeSpec({
        wire_version: 1,
        start_node: 'first',
        nodes: {
            first: { type: 'prompt', prompt: 'Question', choices: [{ id: 'go', label: 'Go' }] },
        },
        transitions: [{ from: ['first', 'go'], to: 'END', outcome: 'safe' }],
        _meta: {
            scenario_assessment: {
                outcomes: [
                    ...DEFAULT_OUTCOMES,
                    { key: 'review', name: 'Review', color: 'warning', position: 3 },
                ],
            },
        },
    });
    const onChange = vi.fn();
    renderAuthoring(
        <ScenarioOutcomeSettings
            tree={tree}
            available={undefined}
            onChange={onChange}
            readOnly={false}
        />,
    );
    expect(screen.getAllByRole('combobox')).toHaveLength(1);
    fireEvent.change(screen.getByRole('combobox', { name: /^Assessment for Review/ }), {
        target: { value: 'at_risk' },
    });
    expect(onChange.mock.calls[0]?.[0]._meta.scenario_assessment.outcome_rules).toEqual({
        review: 'at_risk',
    });
    expect(onChange.mock.calls[0]?.[0]._meta.scenario_assessment.choice_outcomes).toEqual([
        { nodeId: 'first', choiceId: 'go', outcome: 'safe' },
    ]);
});

it('does not refresh read-only scenario snapshots', () => {
    const tree = decompileTreeSpec({
        wire_version: 1,
        start_node: 'first',
        nodes: {
            first: { type: 'prompt', prompt: 'Question', choices: [{ id: 'go', label: 'Go' }] },
        },
        transitions: [{ from: ['first', 'go'], to: 'END', outcome: 'safe' }],
    });
    const onChange = vi.fn();
    renderAuthoring(
        <ScenarioOutcomeSettings
            tree={tree}
            available={[{ key: 'safe', name: 'Changed', color: 'success', position: 0 }]}
            onChange={onChange}
            readOnly
        />,
    );
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByRole('region', { name: 'Scenario outcomes' })).not.toBeInTheDocument();
});

it('updates classified terminal rules, retains custom catalog entries, and leaves continuing routes intact', () => {
    const tree = decompileTreeSpec({
        wire_version: 1,
        start_node: 'first',
        nodes: {
            first: {
                type: 'prompt',
                choices: [
                    { id: 'go', label: 'Go' },
                    { id: 'next', label: 'Next' },
                    { id: 'incomplete', label: 'Incomplete' },
                ],
            },
        },
        transitions: [
            { from: ['first', 'go'], to: 'END', outcome: 'at_risk' },
            { from: ['first', 'next'], to: 'first' },
            { from: ['first', 'incomplete'], to: 'END' },
        ],
        _meta: {
            scenario_assessment: {
                outcomes: [
                    ...DEFAULT_OUTCOMES,
                    { key: 'review', name: 'Review', color: 'warning', position: 3 },
                ],
                outcome_rules: { review: 'at_risk', invalid: 1 },
                choice_outcomes: [{ nodeId: 'first', choiceId: 'go', outcome: 'review' }],
            },
        },
    });
    const changed = vi.fn();
    renderAuthoring(
        <ScenarioOutcomeSettings
            tree={tree}
            available={DEFAULT_OUTCOMES}
            onChange={changed}
            readOnly={false}
        />,
    );
    expect(changed).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole('combobox', { name: 'Assessment for Review' }), {
        target: { value: 'compromised' },
    });
    expect(changed.mock.calls[0]?.[0].transitions[0].outcome).toBe('compromised');
    expect(changed.mock.calls[0]?.[0].transitions[1]).toEqual(tree.transitions[1]);
    expect(changed.mock.calls[0]?.[0]._meta.scenario_assessment.outcome_rules).toEqual({
        review: 'compromised',
    });
});
