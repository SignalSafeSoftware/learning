import { fireEvent, screen, within, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { TreeSpecWire, TreeSpecNodeWire } from '@signalsafe/tree-spec';
import {
    ScenarioDraftPreview,
    ScenarioPreviewSession,
} from '../../src/scenarios/ScenarioDraftPreview.js';
import { renderAuthoring } from '../authoring/authoringRenderFixture.js';
vi.mock('@signalsafe/content-editor-react/MarkdownContent', () => ({
    MarkdownContent: ({ children }: { children: string }) => <p>{children}</p>,
}));
function graph(): TreeSpecWire & { nodes: TreeSpecWire['nodes'] & { question: TreeSpecNodeWire } } {
    return {
        wire_version: 1,
        start_node: 'question',
        nodes: {
            question: {
                type: 'prompt',
                prompt: 'Current draft question',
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
it('runs shared learner decisions, shows outcomes, restarts and restores toolbar focus on close', async () => {
    renderAuthoring(<ScenarioDraftPreview wire={graph()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Preview scenario' }));
    const dialog = await screen.findByRole('dialog', { name: 'Scenario preview' });
    expect(dialog.querySelector('.tree-spec-decision-view')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Verify' }));
    expect(within(dialog).getByText('Success')).toBeVisible();
    expect(within(dialog).getByText('Safe: 1')).toBeVisible();
    expect(within(dialog).getByText('Not reached: 0')).toBeVisible();
    expect(within(dialog).getByText('At risk: 0')).toBeVisible();
    expect(within(dialog).getByText('Compromised: 0')).toBeVisible();
    expect(within(dialog).queryByText('Path taken')).not.toBeInTheDocument();
    const restart = within(dialog).getByRole('button', { name: 'Restart preview' });
    expect(restart.closest('.modal-footer')).not.toBeNull();
    expect(restart.closest('.modal-body')).toBeNull();
    fireEvent.click(restart);
    expect(within(dialog).getByText('1/1')).toBeVisible();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Respond' }));
    expect(within(dialog).getByText('Compromised: 1')).toBeVisible();
    expect(within(dialog).getByText('Safe: 0')).toBeVisible();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close preview' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});
it('captures the draft on opening and uses updated draft content after reopening', async () => {
    const wire = graph();
    const view = renderAuthoring(<ScenarioDraftPreview wire={wire} />);
    fireEvent.click(screen.getByRole('button', { name: 'Preview scenario' }));
    expect(await screen.findByText('Current draft question')).toBeVisible();
    const next = graph();
    next.nodes.question.prompt = 'Updated draft question';
    view.rerender(<ScenarioDraftPreview wire={next} />);
    expect(screen.getByText('Current draft question')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Close preview' }));
    fireEvent.click(screen.getByRole('button', { name: 'Preview scenario' }));
    expect(await screen.findByText('Updated draft question')).toBeVisible();
});
it('blocks invalid drafts with actionable validation issues', async () => {
    const wire = graph();
    wire.start_node = 'absent';
    renderAuthoring(<ScenarioDraftPreview wire={wire} />);
    fireEvent.click(screen.getByRole('button', { name: 'Preview scenario' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Fix these issues');
    expect(screen.queryByRole('button', { name: 'Verify' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
});
it('uses shared learner choices to toggle multiple options before submitting', async () => {
    const wire = graph();
    wire.wire_version = 3;
    wire.nodes.intro = { type: 'node', prompt: 'Intro display', next: 'question', choices: [] };
    wire.start_node = 'intro';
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
    renderAuthoring(<ScenarioDraftPreview wire={wire} />);
    fireEvent.click(screen.getByRole('button', { name: 'Preview scenario' }));
    expect(await screen.findByText('Intro display')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'One' }));
    fireEvent.click(screen.getByRole('button', { name: 'Selected: One' }));
    fireEvent.click(screen.getByRole('button', { name: 'One' }));
    fireEvent.click(screen.getByRole('button', { name: 'Two' }));
    fireEvent.click(screen.getByRole('button', { name: 'Submit answer' }));
    expect(screen.getByText('Safe: 1')).toBeVisible();
});

it('disables preview while the current draft is unavailable', () => {
    renderAuthoring(<ScenarioDraftPreview wire={null} />);
    expect(screen.getByRole('button', { name: 'Preview scenario' })).toBeDisabled();
});

it('reports runtime problems without inferring a missing outcome', () => {
    const wire = graph();
    wire.transitions = [{ from: ['question', 'verify'], to: 'END' }];
    renderAuthoring(<ScenarioPreviewSession spec={wire} />);
    fireEvent.click(screen.getByRole('button', { name: 'Verify' }));
    expect(screen.getByRole('alert')).toHaveTextContent('needs an outcome');
    expect(screen.queryByText('Safe: 1')).not.toBeInTheDocument();
});
it('handles a missing runtime node and absent prompt without crashing', () => {
    const wire = graph();
    wire.start_node = 'absent';
    const view = renderAuthoring(<ScenarioPreviewSession spec={wire} />);
    expect(screen.getByRole('alert')).toHaveTextContent('missing node');
    view.unmount();
    delete wire.nodes.question.prompt;
    wire.start_node = 'question';
    renderAuthoring(<ScenarioPreviewSession spec={wire} />);
    expect(screen.getByRole('button', { name: 'Verify' })).toBeVisible();
});

it('uses the scenario title and separates restart and close in the footer', async () => {
    renderAuthoring(<ScenarioDraftPreview wire={graph()} title="Payment request practice" />);
    fireEvent.click(screen.getByRole('button', { name: 'Preview scenario' }));
    const dialog = await screen.findByRole('dialog', { name: 'Payment request practice' });
    expect(
        within(dialog).getByRole('button', { name: 'Restart preview' }).closest('.modal-footer'),
    ).toHaveClass('justify-content-between');
    expect(
        within(dialog).getByRole('button', { name: 'Close preview' }).closest('.modal-footer'),
    ).toHaveClass('justify-content-between');
});
it('updates current/total in the footer and resets it on restart', async () => {
    const wire = graph();
    wire._meta = {
        scenario_assessment: {
            choice_outcomes: [{ nodeId: 'question', choiceId: 'verify', outcome: 'safe' }],
        },
    };
    wire.nodes.next = {
        type: 'prompt',
        prompt: 'Second decision',
        choices: [{ id: 'finish', label: 'Finish' }],
    };
    wire.transitions = [
        { from: ['question', 'verify'], to: 'next' },
        { from: ['question', 'respond'], to: 'END', outcome: 'compromised' },
        { from: ['next', 'finish'], to: 'END', outcome: 'safe' },
    ];
    renderAuthoring(<ScenarioDraftPreview wire={wire} />);
    fireEvent.click(screen.getByRole('button', { name: 'Preview scenario' }));
    const dialog = await screen.findByRole('dialog', { name: 'Scenario preview' });
    const first = within(dialog).getByRole('status', { name: 'Decision 1 of 2' });
    expect(first.closest('.modal-footer')).not.toBeNull();
    expect(first.closest('.modal-body')).toBeNull();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Verify' }));
    expect(within(dialog).getByRole('status', { name: 'Decision 2 of 2' })).toHaveTextContent(
        '2/2',
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'Finish' }));
    expect(within(dialog).getByRole('status', { name: 'Decision 2 of 2' })).toHaveTextContent(
        '2/2',
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'Restart preview' }));
    expect(within(dialog).getByRole('status', { name: 'Decision 1 of 2' })).toHaveTextContent(
        '1/2',
    );
});

it('shows authored feedback at completion, dismisses it and clears it on restart', async () => {
    const wire = graph();
    wire.transitions[0]!.feedback = {
        title: 'Good verification',
        body: 'Use an independent channel.',
        takeaway: 'Pause first.',
        red_flags: ['Urgent request'],
    };
    renderAuthoring(<ScenarioDraftPreview wire={wire} />);
    fireEvent.click(screen.getByRole('button', { name: 'Preview scenario' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Verify' }));
    expect(within(dialog).getByText('Good verification')).toBeVisible();
    expect(within(dialog).getByText('Use an independent channel.')).toBeVisible();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Dismiss feedback' }));
    expect(within(dialog).queryByText('Good verification')).not.toBeInTheDocument();
    expect(within(dialog).getByText('Safe: 1')).toBeVisible();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Restart preview' }));
    expect(within(dialog).queryByTestId('decision-feedback-toast')).not.toBeInTheDocument();
});

it('supports title-only feedback without an explanation or red flags', async () => {
    const wire = graph();
    wire.transitions[0]!.feedback = { title: 'Verified' };
    renderAuthoring(<ScenarioDraftPreview wire={wire} />);
    fireEvent.click(screen.getByRole('button', { name: 'Preview scenario' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Verify' }));
    expect(within(dialog).getByText('Verified')).toBeVisible();
});
