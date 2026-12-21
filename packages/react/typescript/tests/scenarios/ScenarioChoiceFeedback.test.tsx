import { fireEvent, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { InspectorChoiceRenderContext } from '@signalsafe/tree-spec-editor';
import { ScenarioChoiceFeedback } from '../../src/scenarios/ScenarioChoiceFeedback.js';
import { renderAuthoring } from '../authoring/authoringRenderFixture.js';
vi.mock('@signalsafe/content-editor-react/MarkdownEditor', () => ({
    MarkdownEditor: ({
        label,
        markdown,
        onChange,
        disabled,
    }: {
        label: string;
        markdown: string;
        onChange: (value: string) => void;
        disabled: boolean;
    }) => (
        <textarea
            aria-label={label}
            value={markdown}
            disabled={disabled}
            onChange={(event) => onChange(event.target.value)}
        />
    ),
}));
function context(): InspectorChoiceRenderContext {
    const choice = {
        id: 'verify',
        label: 'Verify',
        feedback: { title: 'Original', body: 'Explanation' },
    };
    const node = { id: 'request', type: 'prompt', prompt: 'Question', choices: [choice] };
    const transition = {
        id: 'route',
        fromNodeId: 'request',
        fromChoiceId: 'verify',
        toNodeId: 'END',
        outcome: 'safe' as const,
    };
    return {
        tree: { start_node: 'request', nodes: { request: node }, transitions: [transition] },
        node,
        choice,
        transition,
        isPublished: false,
        onUpdateNode: vi.fn(),
    };
}
it('authors connected route feedback while preserving choice fallback and other graph data', () => {
    const ctx = context(),
        onChange = vi.fn();
    renderAuthoring(<ScenarioChoiceFeedback context={ctx} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText('Feedback title'), { target: { value: 'Updated' } });
    expect(onChange.mock.calls[0]?.[0].transitions[0].feedback).toEqual({
        title: 'Updated',
        body: 'Explanation',
    });
    fireEvent.change(screen.getByLabelText('Feedback explanation'), {
        target: { value: 'New body' },
    });
    fireEvent.change(screen.getByLabelText('Takeaway'), { target: { value: 'Check first' } });
    expect(ctx.choice.feedback).toEqual({ title: 'Original', body: 'Explanation' });
});
it('authors an unconnected choice and disables controls for published scenarios', () => {
    const ctx = context();
    ctx.transition = undefined;
    const view = renderAuthoring(<ScenarioChoiceFeedback context={ctx} onChange={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Feedback title'), {
        target: { value: 'Choice feedback' },
    });
    expect(ctx.onUpdateNode).toHaveBeenCalledWith({
        choices: [{ ...ctx.choice, feedback: { title: 'Choice feedback', body: 'Explanation' } }],
    });
    view.rerender(
        <ScenarioChoiceFeedback context={{ ...ctx, isPublished: true }} onChange={vi.fn()} />,
    );
    expect(screen.getByLabelText('Feedback title')).toBeDisabled();
});

it('handles empty feedback and preserves unrelated choices and transitions', () => {
    const ctx = context(),
        onChange = vi.fn();
    delete ctx.choice.feedback;
    ctx.node.choices.push({ id: 'other', label: 'Other' });
    ctx.tree.transitions.push({
        id: 'other-route',
        fromNodeId: 'request',
        fromChoiceId: 'other',
        toNodeId: 'END',
        outcome: 'safe',
    });
    const view = renderAuthoring(<ScenarioChoiceFeedback context={ctx} onChange={onChange} />);
    expect(screen.getByLabelText('Feedback title')).toHaveValue('');
    fireEvent.change(screen.getByLabelText('Feedback title'), { target: { value: 'New' } });
    expect(onChange.mock.calls[0]?.[0].transitions[1]).toEqual(ctx.tree.transitions[1]);
    ctx.transition = undefined;
    view.rerender(<ScenarioChoiceFeedback context={ctx} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText('Feedback title'), { target: { value: 'Fallback' } });
    expect(ctx.onUpdateNode).toHaveBeenCalledWith({
        choices: [
            { id: 'verify', label: 'Verify', feedback: { title: 'Fallback' } },
            { id: 'other', label: 'Other' },
        ],
    });
});
