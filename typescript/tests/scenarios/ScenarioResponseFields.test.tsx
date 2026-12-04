import { useLayoutEffect } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import $ from 'jquery';
import type {
    InspectorChoiceRenderContext,
    InspectorNodeRenderContext,
} from '@signalsafe/tree-spec-editor';
import type { EditorNode, EditorTree } from '@signalsafe/tree-spec-editor-core';
import { ScenarioAnswerOptions } from '../../src/scenarios/ScenarioAnswerOptions.js';
import { ScenarioMatchedOptions } from '../../src/scenarios/ScenarioMatchedOptions.js';

function fixture(): InspectorNodeRenderContext {
    const node: EditorNode = {
        id: 'question',
        type: 'prompt',
        prompt: 'Select',
        response: {
            type: 'multiple',
            options: [
                { id: 'a', label: 'A' },
                { id: 'b', label: 'B' },
                { id: 'c', label: 'C' },
            ],
        },
        choices: [
            { id: 'safe', label: 'Safe', match: { selected: ['a'] } },
            { id: 'fallback', label: 'Fallback', match: { otherwise: true } },
            { id: 'unmatched', label: 'Unmatched' },
        ],
    };
    const tree: EditorTree = { start_node: node.id, nodes: { [node.id]: node }, transitions: [] };
    return { tree, node, isPublished: false, onUpdateNode: vi.fn() };
}
function choiceContext(
    ctx: InspectorNodeRenderContext,
    index: number,
): InspectorChoiceRenderContext {
    const choice = ctx.node.choices[index];
    if (!choice) throw new Error('Missing choice');
    return { ...ctx, choice, transition: undefined };
}
function select(element: HTMLSelectElement, values: string[]) {
    $(element).val(values).trigger('change');
}
it('protects referenced answer identities and permits deleting unused answers', () => {
    const ctx = fixture();
    const view = render(<ScenarioAnswerOptions context={ctx} />);
    const control = document.querySelector('select');
    if (!(control instanceof HTMLSelectElement)) throw new Error('Missing answers');
    select(control, ['b']);
    expect(ctx.onUpdateNode).toHaveBeenCalledWith({
        response: {
            type: 'multiple',
            options: [
                { id: 'b', label: 'B' },
                { id: 'a', label: 'A' },
            ],
        },
    });
    view.rerender(<ScenarioAnswerOptions context={{ ...ctx, isPublished: true }} />);
    expect(control).toBeDisabled();
    view.rerender(
        <ScenarioAnswerOptions
            context={{ ...ctx, node: { ...ctx.node, response: { type: 'single' } } }}
        />,
    );
    expect(document.querySelector('select')).toBeNull();
});
it('supports creating answer tags and ignores blank tags', () => {
    const context = fixture();
    render(<ScenarioAnswerOptions context={context} />);
    const search = screen.getByRole('searchbox');
    fireEvent.change(search, { target: { value: 'New answer' } });
    fireEvent.input(search);
    fireEvent.keyDown(search, { key: 'Enter', keyCode: 13, which: 13 });
    expect(context.onUpdateNode).toHaveBeenCalledWith({
        response: {
            type: 'multiple',
            options: expect.arrayContaining([{ id: expect.any(String), label: 'New answer' }]),
        },
    });
    const changes = vi.mocked(context.onUpdateNode).mock.calls.length;
    fireEvent.change(search, { target: { value: '   ' } });
    fireEvent.input(search);
    expect(context.onUpdateNode).toHaveBeenCalledTimes(changes);
});
it('changes matched sets and transfers the single Otherwise route', () => {
    const ctx = fixture();
    const view = render(<ScenarioMatchedOptions context={choiceContext(ctx, 0)} />);
    const control = document.querySelector('select');
    if (!(control instanceof HTMLSelectElement)) throw new Error('Missing matches');
    select(control, ['otherwise', 'option:b']);
    expect(ctx.onUpdateNode).toHaveBeenLastCalledWith({
        choices: [
            { ...ctx.node.choices[0], match: { otherwise: true } },
            { ...ctx.node.choices[1], match: { selected: [] } },
            ctx.node.choices[2],
        ],
    });
    view.rerender(<ScenarioMatchedOptions context={choiceContext(ctx, 1)} />);
    select(control, ['otherwise', 'option:b']);
    expect(ctx.onUpdateNode).toHaveBeenLastCalledWith({
        choices: [
            ctx.node.choices[0],
            { ...ctx.node.choices[1], match: { selected: ['b'] } },
            ctx.node.choices[2],
        ],
    });
    select(control, ['otherwise']);
    view.rerender(<ScenarioMatchedOptions context={choiceContext(ctx, 2)} />);
    select(control, []);
    view.rerender(
        <ScenarioMatchedOptions context={{ ...choiceContext(ctx, 0), isPublished: true }} />,
    );
    expect(control).toBeDisabled();
    view.rerender(
        <ScenarioMatchedOptions
            context={{
                ...choiceContext(ctx, 0),
                node: { ...ctx.node, response: { type: 'single' } },
            }}
        />,
    );
    expect(document.querySelector('select')).toBeNull();
});
it('does not apply stale Select2 changes after changing input type', async () => {
    const ctx = fixture();
    let lastControl: HTMLSelectElement | null = null;
    function Host({ multiple }: { multiple: boolean }) {
        useLayoutEffect(() => {
            if (!multiple && lastControl) select(lastControl, []);
            lastControl = document.querySelector('select');
        });
        const node = multiple ? ctx.node : { ...ctx.node, response: { type: 'single' as const } };
        return <ScenarioAnswerOptions context={{ ...ctx, node }} />;
    }
    const view = await act(async () => render(<Host multiple />));
    const control = document.querySelector('select');
    if (!control) throw new Error('Missing answers');
    const instance = $(control).data('select2');
    const get: unknown = Reflect.get(instance.options, 'get');
    if (typeof get !== 'function') throw new Error('Missing Select2 option reader');
    const create: unknown = get.call(instance.options, 'createTag');
    if (typeof create !== 'function') throw new Error('Missing tag factory');
    expect(create({ term: '   ' })).toBeNull();
    expect(create({ term: ' New ' })).toEqual({ id: expect.any(String), text: 'New' });
    await act(async () => view.rerender(<Host multiple={false} />));
    expect(ctx.onUpdateNode).not.toHaveBeenCalled();
});
it('ignores a stale matched-options event when response settings change', () => {
    const ctx = fixture();
    let lastControl: HTMLSelectElement | null = null;
    function Host({ multiple }: { multiple: boolean }) {
        useLayoutEffect(() => {
            if (!multiple && lastControl) select(lastControl, []);
            lastControl = document.querySelector('select');
        });
        const context = choiceContext(ctx, 0);
        return (
            <ScenarioMatchedOptions
                context={{
                    ...context,
                    node: multiple ? ctx.node : { ...ctx.node, response: { type: 'single' } },
                }}
            />
        );
    }
    const view = render(<Host multiple />);
    view.rerender(<Host multiple={false} />);
    expect(ctx.onUpdateNode).not.toHaveBeenCalled();
});
