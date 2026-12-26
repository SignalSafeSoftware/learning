import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ContentCanvasRenderingProvider } from '@signalsafe/content-editor-react/ContentCanvasRendering';
import { SlideInteractionProvider } from '@signalsafe/slide-editor-react/SlideInteractions';
import type { PuckSlideData } from '../../src/lessons/editor/slideCanvasTypes.js';
import { createSlideDocument } from '../../src/lessons/editor/slideDocument.js';
import { opaqueCanvasFixture } from './opaqueCanvasFixture.js';
import { InteractiveSlideCanvas } from '../../src/lessons/editor/PuckCanvasAdapter.js';
import { projectSlide } from '../../src/lessons/editor/slideProjection.js';
import { authoringConfig } from '../../src/lessons/editor/slideCanvasConfig.js';
import { nativeSlideMoves, type Placement } from '../../src/lessons/editor/nativeSlideMove.js';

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

function canvas(
    data: PuckSlideData,
    selectedId: string,
    onChange: (data: PuckSlideData) => void,
    config = authoringConfig(selectedId),
) {
    return (
        <ContentCanvasRenderingProvider
            value={{ blocks: data.content, timeMs: 0, editing: true, selectedId }}
        >
            <SlideInteractionProvider authoring blocks={data.content} selectedId={selectedId}>
                <InteractiveSlideCanvas
                    config={config}
                    onSelect={vi.fn()}
                    data={data}
                    selectedId={selectedId}
                    onChange={onChange}
                />
            </SlideInteractionProvider>
        </ContentCanvasRenderingProvider>
    );
}

it('accepts a newly created lesson with no explicit container and leaves it absent', () => {
    const [data] = Object.values(createSlideDocument().content);
    if (!data) throw new Error('Expected the first slide.');
    expect(projectSlide(data)).toBeTruthy();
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
    expect(projectSlide(data)).toBeTruthy();
    expect(projectSlide({ ...data, zones: { foreign: [] } })).toBeNull();
    data.content.push({ type: 'Group', props: { id: 'extra' } });
    expect(projectSlide(data)).toBeNull();
});

it('keeps the twelve-level boundary when nesting a subtree', () => {
    const data = lesson();
    data.content = Array.from({ length: 13 }, (_, i) => ({
        type: 'Group',
        props: { id: 'g' + i, ...(i > 0 && i < 12 ? { parentId: 'g' + (i - 1) } : {}) },
    }));
    expect(projectSlide(data)).toBeTruthy();
    expect(choose(data, 'g12', 'g11', 'inside')).toBeNull();
});

it('rejects invalid editor timing and unsafe field paths before rendering', () => {
    const invalid = opaqueCanvasFixture();
    invalid.root.props.durationSeconds = Number.NaN;
    expect(projectSlide(invalid)).toBeNull();
    invalid.root.props.durationSeconds = 0;
    expect(projectSlide(invalid)).toBeTruthy();
    Object.assign(invalid.content[0]?.props ?? {}, { 'ambiguous.key': 'unsafe' });
    expect(projectSlide(invalid)).toBeNull();
    expect(() => render(canvas(invalid, 'first', vi.fn()))).toThrow();
});

it('offers keyboard moves, returns focus and renders only a host-accepted change', () => {
    const data = lesson();
    const onChange = vi.fn();
    const view = render(canvas(data, 'nested', onChange));
    const button = screen.getByRole('button', { name: 'Move component' });
    fireEvent.click(button);
    fireEvent.keyDown(screen.getByLabelText('Move destination'), { key: 'ArrowDown' });
    expect(screen.getByText('Move here')).toBeDisabled();
    fireEvent.keyDown(screen.getByLabelText('Move destination'), { key: 'Escape' });
    expect(button).toHaveFocus();
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(button);
    view.rerender(canvas({ ...data, root: { ...data.root } }, 'nested', onChange));
    const option = screen.getByRole('option', { name: 'inside 6. Group' });
    fireEvent.change(screen.getByLabelText('Move destination'), {
        target: { value: option.getAttribute('value') },
    });
    expect(view.container.querySelector('[data-lesson-drop="inside"]')).toHaveAttribute(
        'data-block-id',
        'empty',
    );
    fireEvent.click(screen.getByText('Move here'));
    expect(view.container.querySelector('[data-lesson-drop]')).toBeNull();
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

it('allows reordering but not reparenting when the parent field is locked', () => {
    const data = lesson();
    const selected = data.content.find((block) => block.props.id === 'nested');
    if (!selected) throw new Error('Missing nested group.');
    selected.readOnly = { parentId: true };
    const { destinations } = nativeSlideMoves(data.content, 'nested');
    expect(destinations).toEqual([{ target: 'left', placement: 'inside' }]);
});

it('cancels keyboard and drag attempts without changing the document', () => {
    const onChange = vi.fn();
    render(canvas(lesson(), 'nested', onChange));
    const button = screen.getByText('Move component');
    fireEvent.click(button);
    fireEvent.click(screen.getByText('Cancel move'));
    expect(button).toHaveFocus();
    const text = screen.getByText('Target');
    fireEvent.dragOver(text);
    const start = () => fireEvent.dragStart(button, { dataTransfer: { setData: vi.fn() } });
    start();
    fireEvent.dragEnd(button);
    expect(screen.getByRole('status')).toHaveTextContent('Move cancelled.');
    start();
    fireEvent.drop(screen.getByText('Stay together'));
    expect(screen.getByRole('status')).toHaveTextContent('Component unchanged.');
    start();
    const node = text.firstChild;
    if (!node) throw new Error('Missing text node');
    fireEvent.drop(node);
    expect(onChange).not.toHaveBeenCalled();
});

it('distinguishes before, inside, and end-of-slide drag targets', () => {
    const onChange = vi.fn();
    const data = lesson();
    const view = render(canvas(data, 'nested', onChange));
    const button = screen.getByText('Move component');
    const start = () => fireEvent.dragStart(button, { dataTransfer: { setData: vi.fn() } });
    const target = view.container.querySelector<HTMLElement>('[data-block-id="right"]');
    const slot = view.container.querySelector<HTMLElement>('[data-canvas-slot]');
    if (!target || !slot) throw new Error('Missing target group or slot.');
    start();
    fireEvent.drop(target);
    expect(onChange).toHaveBeenLastCalledWith(
        choose(data, 'nested', 'right', 'inside'),
        'Component moved',
    );
    start();
    fireEvent.dragOver(slot);
    expect(view.container.querySelector('[data-lesson-drop="inside"]')).toContainElement(slot);
    fireEvent.drop(slot);
    expect(onChange).toHaveBeenLastCalledWith(
        choose(data, 'nested', '', 'inside'),
        'Component moved',
    );
    start();
    vi.spyOn(target, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 100));
    fireEvent(target, new MouseEvent('drop', { bubbles: true, clientY: 1 }));
    expect(onChange).toHaveBeenLastCalledWith(
        choose(data, 'nested', 'right', 'before'),
        'Component moved',
    );
});

it('disables moves when the host locks the root collection', () => {
    const data = lesson();
    const onChange = vi.fn();
    const view = render(canvas(data, 'nested', onChange));
    fireEvent.click(screen.getByText('Move component'));
    expect(screen.getByLabelText('Move destination')).toBeInTheDocument();
    const locked = { ...data, root: { ...data.root, readOnly: { slideBlocks: true } } };
    view.rerender(canvas(locked, 'nested', onChange));
    expect(screen.getByText('Move component')).toBeDisabled();
    expect(screen.queryByLabelText('Move destination')).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
});

it('denies component moves from the keyboard and forged drag events when drag permission is off', () => {
    const data = opaqueCanvasFixture();
    const config = authoringConfig('first');
    config.components.Heading.permissions = { drag: false };
    const onChange = vi.fn();
    render(canvas(data, 'first', onChange, config));
    const button = screen.getByText('Move component');
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('draggable', 'false');
    fireEvent.click(button);
    expect(screen.queryByLabelText('Move destination')).toBeNull();
    fireEvent.dragStart(button, { dataTransfer: { setData: vi.fn() } });
    fireEvent.drop(screen.getByText('Second paragraph'));
    expect(onChange).not.toHaveBeenCalled();
});

it('honors the configured destination slot without turning a denied inside drop into a sibling reorder', () => {
    const data: PuckSlideData = opaqueCanvasFixture();
    data.content.push({ type: 'Group', props: { id: 'group' } });
    const config = authoringConfig('first');
    config.components.Group.fields = { childBlocks: { type: 'slot', allow: ['Paragraph'] } };
    const onChange = vi.fn();
    const view = render(canvas(data, 'first', onChange, config));
    const button = screen.getByText('Move component');
    fireEvent.click(button);
    expect(screen.queryByRole('option', { name: 'inside 3. Group' })).toBeNull();
    expect(screen.getByRole('option', { name: 'after 3. Group' })).toBeInTheDocument();
    fireEvent.click(screen.getByText('Cancel move'));
    const group = view.container.querySelector('[data-block-id="group"]');
    if (!group) throw new Error('Missing group');
    fireEvent.dragStart(button, { dataTransfer: { setData: vi.fn() } });
    fireEvent.dragOver(group);
    expect(view.container.querySelector('[data-lesson-drop]')).toBeNull();
    fireEvent.drop(group);
    expect(onChange).not.toHaveBeenCalled();
});

it('revalidates the pending gesture after a policy refresh and waits for dynamic permission', async () => {
    const data = opaqueCanvasFixture();
    const onChange = vi.fn();
    const host = (config: ReturnType<typeof authoringConfig>) =>
        canvas(data, 'first', onChange, config);
    const view = render(host(authoringConfig('first')));
    const button = screen.getByText('Move component');
    const start = () => fireEvent.dragStart(button, { dataTransfer: { setData: vi.fn() } });
    start();
    view.rerender(host(authoringConfig('first')));
    fireEvent.drop(screen.getByText('Second paragraph'));
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(button);
    fireEvent.change(screen.getByLabelText('Move destination'), { target: { selectedIndex: 1 } });
    const revoked = authoringConfig('first');
    const deny = vi.fn(async () => ({ drag: false }));
    revoked.components.Heading.resolvePermissions = deny;
    view.rerender(host(revoked));
    expect(button).toBeDisabled();
    expect(screen.queryByText('Move here')).toBeNull();
    await waitFor(() => expect(deny).toHaveBeenCalled());
    expect(button).toBeDisabled();
    const restored = authoringConfig('first');
    restored.components.Heading.resolvePermissions = async () => ({ drag: true });
    view.rerender(host(restored));
    await waitFor(() => expect(button).toBeEnabled());
    expect(onChange).not.toHaveBeenCalled();
    start();
    fireEvent.drop(screen.getByText('Second paragraph'));
    expect(onChange).toHaveBeenCalledExactlyOnceWith(
        { ...data, content: [...data.content].reverse() },
        'Component moved',
    );
});

it('does not commit a keyboard destination chosen against a previous configuration', () => {
    const data = opaqueCanvasFixture();
    const onChange = vi.fn();
    const view = render(canvas(data, 'first', onChange));
    fireEvent.click(screen.getByText('Move component'));
    fireEvent.change(screen.getByLabelText('Move destination'), { target: { selectedIndex: 1 } });
    const config = authoringConfig('first');
    config.components.Heading.permissions = { drag: true };
    view.rerender(canvas(data, 'first', onChange, config));
    fireEvent.click(screen.getByText('Move here'));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent('Component unchanged.');
});
