import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { InspectorNodeRenderContext } from '@signalsafe/tree-spec-editor';
import type { EditorNode, EditorTree } from '@signalsafe/tree-spec-editor-core';
import { ScenarioKeyField } from '../../src/scenarios/ScenarioKeyField.js';
import { ScenarioNodeTypeFields } from '../../src/scenarios/ScenarioNodeTypeFields.js';

it('commits trimmed keys on blur or Enter and cancels drafts with Escape', () => {
    const rename = vi.fn();
    render(
        <ScenarioKeyField
            label="Choice key"
            currentKey="verify"
            disabled={false}
            onRename={rename}
        />,
    );
    const input = screen.getByRole('textbox', { name: 'Choice key' });
    fireEvent.change(input, { target: { value: ' confirm ' } });
    fireEvent.blur(input);
    expect(rename).toHaveBeenCalledWith(' confirm ');
    expect(input).toHaveValue('confirm');
    fireEvent.change(input, { target: { value: 'draft' } });
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(input).toHaveValue('verify');
    fireEvent.focus(input);
    input.focus();
    fireEvent.keyDown(input, { key: 'Enter' });
    fireEvent.keyDown(input, { key: 'ArrowLeft' });
});
it.each([new Error('Duplicate key'), 'failure'])(
    'shows rename failures accessibly and keeps the draft',
    (failure) => {
        render(
            <ScenarioKeyField
                label="Node key"
                currentKey="request"
                disabled={false}
                onRename={() => {
                    throw failure;
                }}
            />,
        );
        const input = screen.getByRole('textbox', { name: 'Node key' });
        fireEvent.change(input, { target: { value: 'duplicate' } });
        fireEvent.blur(input);
        expect(screen.getByRole('alert')).toBeVisible();
        expect(input).toHaveAttribute('aria-invalid', 'true');
        fireEvent.keyDown(input, { key: 'Escape' });
        expect(screen.queryByRole('alert')).toBeNull();
    },
);
it('does not commit disabled keys', () => {
    const rename = vi.fn();
    render(<ScenarioKeyField label="Choice key" currentKey="verify" disabled onRename={rename} />);
    fireEvent.blur(screen.getByRole('textbox', { name: 'Choice key' }));
    expect(rename).not.toHaveBeenCalled();
});
function context(node: EditorNode): InspectorNodeRenderContext {
    const tree: EditorTree = {
        start_node: node.id,
        nodes: {
            [node.id]: node,
            next: { id: 'next', type: 'prompt', prompt: 'Next', choices: [] },
        },
        transitions: [],
    };
    return { tree, node, isPublished: false, onUpdateNode: vi.fn() };
}
it('edits node type and automatic Next while keeping its own key out of targets', () => {
    const ctx = context({ id: 'intro', type: 'node', prompt: 'Hello', choices: [] });
    render(<ScenarioNodeTypeFields context={ctx} />);
    fireEvent.change(screen.getByLabelText('Next node'), { target: { value: 'next' } });
    expect(ctx.onUpdateNode).toHaveBeenCalledWith({ next: 'next' });
    expect(screen.getByLabelText('Next node').querySelector('option[value="intro"]')).toBeNull();
    fireEvent.change(screen.getByLabelText('Type'), { target: { value: 'prompt' } });
    expect(ctx.onUpdateNode).toHaveBeenCalledWith({ type: 'prompt' });
});
it.each([false, true])(
    'prevents dropping authored response data when converting to a display node (%s)',
    (multiple) => {
        const node: EditorNode = {
            id: 'question',
            type: 'prompt',
            prompt: 'Choose',
            choices: multiple ? [] : [{ id: 'yes', label: 'Yes' }],
            ...(multiple
                ? { response: { type: 'multiple' as const, options: [{ id: 'a', label: 'A' }] } }
                : {}),
        };
        const ctx = context(node);
        render(<ScenarioNodeTypeFields context={ctx} />);
        fireEvent.change(screen.getByLabelText('Type'), { target: { value: 'node' } });
        expect(ctx.onUpdateNode).not.toHaveBeenCalled();
    },
);
it('allows a choice-free prompt to become a display node and retains legacy types', () => {
    const ctx = context({ id: 'question', type: 'legacy', prompt: 'Hello', choices: [] });
    const view = render(<ScenarioNodeTypeFields context={ctx} />);
    expect(screen.getByRole('option', { name: 'legacy' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Type'), { target: { value: 'node' } });
    expect(ctx.onUpdateNode).toHaveBeenCalledWith({ type: 'node' });
    view.rerender(
        <ScenarioNodeTypeFields
            context={{
                ...ctx,
                isPublished: true,
                node: { ...ctx.node, type: 'node', next: 'next' },
            }}
        />,
    );
    expect(screen.getByLabelText('Type')).toBeDisabled();
    expect(screen.getByLabelText('Next node')).toHaveValue('next');
});
