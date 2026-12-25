import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ContentCanvasRenderingProvider } from '@signalsafe/content-editor-react/ContentCanvasRendering';
import { SlideInteractionProvider } from '@signalsafe/slide-editor-react/SlideInteractions';
import type { PuckSlideData } from '../../../src/lessons/editor/slideCanvasTypes.js';
import { createSlideDocument } from '../../../src/lessons/editor/slideDocument.js';
import { opaqueCanvasFixture } from '../opaqueCanvasFixture.js';
import { InteractiveSlideCanvas } from './NativeSlideCanvas.js';
import { nativeSlideMoves, validNativeSlide, type Placement } from './nativeSlideMove.js';

afterEach(cleanup);

function lesson(): PuckSlideData {
    const { root } = opaqueCanvasFixture();
    return {
        root: { ...root, readOnly: { title: true } },
        content: [
            { type: 'Group', props: { id: 'left' } },
            { type: 'Group', props: { id: 'nested', parentId: 'left' } },
            {
                type: 'Text',
                props: {
                    id: 'title',
                    parentId: 'nested',
                    text: 'Stay together',
                    format: 'plain',
                    element: 'p',
                },
            },
            { type: 'Group', props: { id: 'right' } },
            { type: 'Paragraph', props: { id: 'text', parentId: 'right', text: 'Target' } },
            { type: 'Group', props: { id: 'empty' } },
        ],
    };
}

function choose(data: PuckSlideData, id: string, target: string, placement: Placement) {
    const { move, destinations } = nativeSlideMoves(data.content, id);
    const destination = destinations.find(
        (slot) => slot.target === target && slot.placement === placement,
    );
    if (!destination) throw new Error('Missing move destination.');
    return move(data, destination);
}

function canvas(data: PuckSlideData, selectedId: string, onChange: (data: PuckSlideData) => void) {
    return (
        <ContentCanvasRenderingProvider
            value={{ blocks: data.content, timeMs: 0, editing: true, selectedId }}
        >
            <SlideInteractionProvider authoring blocks={data.content} selectedId={selectedId}>
                <InteractiveSlideCanvas data={data} selectedId={selectedId} onChange={onChange} />
            </SlideInteractionProvider>
        </ContentCanvasRenderingProvider>
    );
}

it('accepts a newly created lesson with no explicit container and leaves it absent', () => {
    const [data] = Object.values(createSlideDocument().content);
    if (!data) throw new Error('Expected the first slide.');
    expect(validNativeSlide(data)).toBe(true);
    const [source, destination] = data.content;
    if (!source || !destination) throw new Error('Expected two authoring blocks.');
    const moved = choose(data, source.props.id, destination.props.id, 'after');
    expect(moved).toBeTruthy();
    expect(moved?.root.props).not.toHaveProperty('container');
});

it('moves a whole subtree and restores order without rewriting metadata, snapshot or IDs', () => {
    const data = lesson();
    const original = structuredClone(data);
    const moved = choose(data, 'nested', 'text', 'after');
    if (!moved) throw new Error('Expected nested move.');
    expect(moved.root).toBe(data.root);
    expect(moved.content.map((b) => b.props.id)).toEqual([
        'left',
        'right',
        'text',
        'nested',
        'title',
        'empty',
    ]);
    expect(moved.content[3]?.props.parentId).toBe('right');
    expect(moved.content[4]).toBe(data.content[2]);
    expect(choose(moved, 'nested', 'left', 'inside')).toStrictEqual(original);
    expect(data).toStrictEqual(original);
    const root = choose(data, 'nested', '', 'inside');
    expect(root?.content.at(-2)?.props).toStrictEqual({ id: 'nested' });
    expect(choose(data, 'left', 'right', 'before')).toBeNull();
});

it('rejects cyclic, unknown, illegal, stale and order-invalid moves', () => {
    const data = lesson();
    const { destinations, move } = nativeSlideMoves(data.content, 'left');
    expect(destinations.some((slot) => ['left', 'nested', 'title'].includes(slot.target))).toBe(
        false,
    );
    expect(move(data, { target: 'unknown', placement: 'inside' })).toBeNull();
    expect(nativeSlideMoves(data.content, 'missing').destinations).toHaveLength(0);
    const table: PuckSlideData = {
        root: data.root,
        content: [
            { type: 'Table', props: { id: 'table' } },
            { type: 'TableHead', props: { id: 'head', parentId: 'table' } },
            { type: 'TableBody', props: { id: 'body', parentId: 'table' } },
        ],
    };
    expect(
        nativeSlideMoves(table.content, 'body').destinations.some((slot) => slot.target === ''),
    ).toBe(false);
    expect(choose(table, 'body', 'head', 'before')).toBeNull();
    const stale = destinations[0];
    if (!stale) throw new Error('Missing destination');
    expect(nativeSlideMoves(lesson().content, 'left').move(data, stale)).toBeNull();
});

it('accepts 100 blocks but rejects excess and foreign zones', () => {
    const data = lesson();
    data.content = Array.from({ length: 100 }, (_, i) => ({
        type: 'Group',
        props: { id: 'g' + i },
    }));
    expect(validNativeSlide(data)).toBe(true);
    expect(validNativeSlide({ ...data, zones: { foreign: [] } })).toBe(false);
    data.content.push({ type: 'Group', props: { id: 'extra' } });
    expect(validNativeSlide(data)).toBe(false);
});

it('keeps the twelve-level boundary when nesting a subtree', () => {
    const data = lesson();
    data.content = Array.from({ length: 13 }, (_, i) => ({
        type: 'Group',
        props: { id: 'g' + i, ...(i > 0 && i < 12 ? { parentId: 'g' + (i - 1) } : {}) },
    }));
    expect(validNativeSlide(data)).toBe(true);
    expect(choose(data, 'g12', 'g11', 'inside')).toBeNull();
});

it('rejects invalid editor timing and unsafe field paths before rendering', () => {
    const invalid = opaqueCanvasFixture();
    invalid.root.props.durationSeconds = Number.NaN;
    expect(validNativeSlide(invalid)).toBe(false);
    invalid.root.props.durationSeconds = 0;
    expect(validNativeSlide(invalid)).toBe(true);
    Object.assign(invalid.content[0]?.props ?? {}, { 'ambiguous.key': 'unsafe' });
    expect(validNativeSlide(invalid)).toBe(false);
    render(canvas(invalid, 'first', vi.fn()));
    expect(screen.getByRole('alert')).toHaveTextContent('cannot be edited safely');
});

it('offers keyboard moves, returns focus and renders only a host-accepted change', () => {
    const data = lesson();
    const onChange = vi.fn();
    const view = render(canvas(data, 'nested', onChange));
    const button = screen.getByRole('button', { name: 'Move component' });
    fireEvent.click(button);
    fireEvent.keyDown(screen.getByLabelText('Move destination'), { key: 'Escape' });
    expect(button).toHaveFocus();
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(button);
    view.rerender(canvas({ ...data, root: { ...data.root } }, 'nested', onChange));
    const option = screen.getByRole('option', { name: 'inside 6. Group' });
    fireEvent.change(screen.getByLabelText('Move destination'), {
        target: { value: option.getAttribute('value') },
    });
    fireEvent.click(screen.getByText('Move here'));
    const next = choose(data, 'nested', 'empty', 'inside');
    if (!next) throw new Error('Expected valid move.');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(next, 'Component moved');
    expect(screen.getByText('Stay together').closest('[data-block-id="left"]')).toBeTruthy();
    view.rerender(canvas(next, 'nested', onChange));
    expect(screen.getByText('Stay together').closest('[data-block-id="empty"]')).toBeTruthy();
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(button).toHaveFocus();
});

it('accepts only local drag sessions and cancels a stale drop after an external update', () => {
    const onChange = vi.fn();
    const data = lesson();
    const view = render(canvas(data, 'nested', onChange));
    const button = screen.getByText('Move component');
    const transfer = { setData: vi.fn() };
    const drop = () => fireEvent.drop(screen.getByText('Target'));
    drop();
    fireEvent.dragStart(button, { dataTransfer: transfer });
    view.rerender(canvas(lesson(), 'nested', onChange));
    drop();
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.dragStart(button, { dataTransfer: transfer });
    fireEvent.dragOver(screen.getByText('Target'));
    expect(screen.getByRole('status')).toHaveTextContent('after 5. Paragraph');
    drop();
    fireEvent.dragEnd(button);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(
        choose(data, 'nested', 'text', 'after'),
        'Component moved',
    );
});
