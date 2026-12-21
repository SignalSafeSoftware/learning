// @vitest-environment node
import { expect, it } from 'vitest';
import type { TreeSpecWire, TreeSpecNodeWire } from '@signalsafe/tree-spec';
import {
    prepareScenarioPreview,
    scenarioAuthoringIssues,
    startScenarioPreview,
    chooseScenarioPreview,
    submitScenarioPreview,
    scenarioPreviewProgress,
} from '../../src/scenarios/scenarioPreviewSession.js';
function previewFixture(): TreeSpecWire & {
    nodes: TreeSpecWire['nodes'] & { question: TreeSpecNodeWire };
} {
    return {
        wire_version: 1,
        start_node: 'question',
        nodes: {
            question: {
                type: 'prompt',
                prompt: 'Which action?',
                choices: [
                    { id: 'verify', label: 'Verify' },
                    { id: 'respond', label: 'Respond' },
                ],
            },
        },
        transitions: [
            { from: ['question', 'verify'], to: 'END', outcome: 'safe' },
            { from: ['question', 'respond'], to: 'END', outcome: 'compromised' },
        ],
    };
}
it('validates drafts, runs a path without mutating the document, and restarts cleanly', () => {
    const wire = previewFixture(),
        before = JSON.stringify(wire);
    expect(prepareScenarioPreview(wire).errors).toEqual([]);
    const start = startScenarioPreview(wire);
    expect(chooseScenarioPreview(wire, start, 'verify')).toMatchObject({
        nodeId: 'END',
        outcome: 'safe',
        history: [{ nodeId: 'question', choiceId: 'verify' }],
    });
    expect(chooseScenarioPreview(wire, start, 'respond').outcome).toBe('compromised');
    expect(startScenarioPreview(wire).history).toEqual([]);
    expect(JSON.stringify(wire)).toBe(before);
    wire.start_node = 'missing';
    expect(prepareScenarioPreview(wire).spec).toBeNull();
    wire.wire_version = 99;
    expect(prepareScenarioPreview(wire).errors.length).toBeGreaterThan(0);
});
it('keeps automatic display content while following the shared automatic-path resolver', () => {
    const wire = previewFixture();
    wire.wire_version = 3;
    wire.nodes.intro = { type: 'node', prompt: 'Read this first', next: 'question' };
    wire.start_node = 'intro';
    expect(startScenarioPreview(wire)).toMatchObject({
        nodeId: 'question',
        displays: ['Read this first'],
    });
    delete wire.nodes.intro.prompt;
    expect(startScenarioPreview(wire).displays).toEqual(['']);
    wire.nodes.intro.next = 'intro';
    expect(startScenarioPreview(wire).error).toContain('automatic loop');
});
it('resolves multiple response exact sets and fallback routes through TreeSpec', () => {
    const wire = previewFixture();
    wire.wire_version = 2;
    wire.nodes.question.response = {
        type: 'multiple',
        options: [
            { id: 'one', label: 'One' },
            { id: 'two', label: 'Two' },
        ],
    };
    wire.nodes.question.choices = [
        { id: 'verify', label: 'Correct', match: { selected: ['one', 'two'] } },
        { id: 'respond', label: 'Otherwise', match: { otherwise: true } },
    ];
    const start = startScenarioPreview(wire);
    expect(submitScenarioPreview(wire, start, ['two', 'one']).outcome).toBe('safe');
    expect(submitScenarioPreview(wire, start, []).outcome).toBe('compromised');
    expect(submitScenarioPreview(wire, start, ['missing']).error).toBeDefined();
    expect(submitScenarioPreview(wire, { ...start, nodeId: 'absent' }, []).error).toBeDefined();
});
it('reports incomplete routing and traverses continuing choices', () => {
    const wire = previewFixture(),
        start = startScenarioPreview(wire);
    expect(chooseScenarioPreview(wire, start, 'missing').error).toBeDefined();
    expect(
        chooseScenarioPreview(wire, { ...start, nodeId: 'absent' }, 'verify').error,
    ).toBeDefined();
    wire.transitions = [];
    expect(chooseScenarioPreview(wire, start, 'verify').error).toContain('no connected');
    wire.transitions = [{ from: ['question', 'verify'], to: 'END' }];
    expect(chooseScenarioPreview(wire, start, 'verify').error).toContain('needs an outcome');
    wire.nodes.next = {
        type: 'prompt',
        prompt: 'Next decision',
        choices: [{ id: 'finish', label: 'Finish' }],
    };
    wire.transitions = [{ from: ['question', 'verify'], to: 'next' }];
    expect(chooseScenarioPreview(wire, start, 'verify').nodeId).toBe('next');
});

it('fails closed on an automatic node without a next node', () => {
    const wire = previewFixture();
    wire.nodes.intro = { type: 'node', choices: [] };
    wire.start_node = 'intro';
    expect(startScenarioPreview(wire).error).toContain('missing node');
});

it('counts decision progress while excluding automatic displays', () => {
    const wire = previewFixture();
    wire.nodes.next = { type: 'prompt', choices: [{ id: 'end', label: 'End' }] };
    wire.nodes.intro = { type: 'node', choices: [], next: 'question' };
    const start = startScenarioPreview(wire);
    expect(scenarioPreviewProgress(wire, start)).toEqual({ current: 1, total: 2 });
    wire.transitions = [
        { from: ['question', 'verify'], to: 'next' },
        { from: ['next', 'end'], to: 'END', outcome: 'safe' },
    ];
    const next = chooseScenarioPreview(wire, start, 'verify');
    expect(scenarioPreviewProgress(wire, next)).toEqual({ current: 2, total: 2 });
    expect(scenarioPreviewProgress(wire, chooseScenarioPreview(wire, next, 'end'))).toEqual({
        current: 2,
        total: 2,
    });
    expect(
        scenarioPreviewProgress(
            { start_node: 'empty', nodes: { empty: { type: 'prompt' } }, transitions: [] },
            start,
        ),
    ).toEqual({ current: 0, total: 0 });
});
it('shows 4/15 on the fourth decision in a fifteen-decision scenario', () => {
    const wire: TreeSpecWire = { start_node: 'q1', nodes: {}, transitions: [] };
    for (let index = 1; index <= 15; index++) {
        const id = `q${index}`;
        wire.nodes[id] = { type: 'prompt', choices: [{ id: 'next', label: 'Next' }] };
        wire.transitions.push({
            from: [id, 'next'],
            to: index === 15 ? 'END' : `q${index + 1}`,
            ...(index === 15 ? { outcome: 'safe' } : {}),
        });
    }
    let state = startScenarioPreview(wire);
    for (let index = 0; index < 3; index++) state = chooseScenarioPreview(wire, state, 'next');
    expect(scenarioPreviewProgress(wire, state)).toEqual({ current: 4, total: 15 });
    for (let index = 0; index < 12; index++) state = chooseScenarioPreview(wire, state, 'next');
    expect(scenarioPreviewProgress(wire, state)).toEqual({ current: 15, total: 15 });
});

it('requires an explicit classification for continuing choices', () => {
    const wire = previewFixture();
    wire.nodes.next = {
        type: 'prompt',
        prompt: 'Next decision',
        choices: [{ id: 'finish', label: 'Finish' }],
    };
    wire.transitions = [
        { from: ['question', 'verify'], to: 'next' },
        { from: ['question', 'respond'], to: 'END', outcome: 'compromised' },
        { from: ['next', 'finish'], to: 'END', outcome: 'safe' },
    ];
    expect(prepareScenarioPreview(wire).errors).toContain(
        'Choose an outcome classification for question:verify.',
    );
    wire._meta = {
        scenario_assessment: {
            choice_outcomes: [{ nodeId: 'question', choiceId: 'verify', outcome: 'safe' }],
        },
    };
    expect(prepareScenarioPreview(wire).errors).toEqual([]);
});

it('uses transition feedback first, falls back to choice feedback and clears on restart', () => {
    const wire = previewFixture();
    wire.nodes.question.choices![0]!.feedback = { title: 'Choice explanation' };
    const start = startScenarioPreview(wire);
    expect(chooseScenarioPreview(wire, start, 'verify').feedback).toEqual({
        title: 'Choice explanation',
    });
    wire.transitions[0]!.feedback = {
        title: 'Route explanation',
        body: 'Independent verification matters.',
    };
    expect(chooseScenarioPreview(wire, start, 'verify').feedback?.title).toBe('Route explanation');
    expect(chooseScenarioPreview(wire, start, 'respond').feedback).toBeNull();
    expect(startScenarioPreview(wire).feedback).toBeUndefined();
    wire.transitions[0]!.to = 'question';
    expect(chooseScenarioPreview(wire, start, 'verify').feedback?.title).toBe('Route explanation');
});

it('rejects a terminal classification that disagrees with its assessment rule', () => {
    const wire = previewFixture();
    wire._meta = {
        scenario_assessment: {
            choice_outcomes: [{ nodeId: 'question', choiceId: 'verify', outcome: 'at_risk' }],
        },
    };
    expect(prepareScenarioPreview(wire).errors).toContain(
        'The terminal outcome does not match its assessment rule for question:verify.',
    );
});

it('refuses an invalid saved simulator instead of previewing a different stimulus', () => {
    const spec = previewFixture();
    spec.nodes.question.render_hints = { simulator: { payload: 'invalid' } };
    const result = prepareScenarioPreview(spec);
    expect(result.spec).toBeNull();
    expect(result.errors).toContain('Choose a valid published simulator or None.');
});

it('shares classification diagnostics with precise node and choice targets and clears corrected issues', () => {
    const wire = previewFixture();
    wire.transitions[0] = { from: ['question', 'verify'], to: 'question' };
    const issues = scenarioAuthoringIssues(wire);
    expect(issues).toEqual([
        {
            severity: 'error',
            node_id: 'question',
            choice_id: 'verify',
            message: 'Choose an outcome classification for question:verify.',
        },
    ]);
    expect(prepareScenarioPreview(wire).errors).toEqual(issues.map((issue) => issue.message));
    wire.transitions[0] = { from: ['question', 'verify'], to: 'END', outcome: 'safe' };
    expect(scenarioAuthoringIssues(wire)).toEqual([]);
});
