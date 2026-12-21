import { requiredFixture } from './requiredFixture.js';
import { finishModalExit } from '../modalTransitions.js';
import { pickerButton } from './pickerTesting.js';
import { BLOCK_DRAG_TYPE } from '@signalsafe/content-editor-react/ReorderHandle';
import { createBootstrapBlock } from '@signalsafe/content-editor-react/bootstrapRegistry';
import { StrictMode, useState } from 'react';
import { act, cleanup, fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import {
    LessonImageLibraryContext,
    type LessonImageLibrary,
} from '../../src/lessons/editor/ImageAssetPicker.js';
import { PuckSlideEditor } from '../../src/lessons/editor/PuckSlideEditor.js';
import { createSlideDocument } from '../../src/lessons/editor/slideDocument.js';
import type { PuckSlideData } from '../../src/lessons/editor/slideCanvasTypes.js';
vi.mock('@signalsafe/content-editor-react/MarkdownEditor', () => ({ MarkdownEditor: () => null }));
afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});
function setup(
    initialOverride?: PuckSlideData,
    library: LessonImageLibrary | null = null,
    strict = false,
) {
    const document = createSlideDocument(),
        slide = requiredFixture(document.lesson.slides[0], 'first slide');
    if (!slide) throw new Error('Missing slide');
    const initial = requiredFixture(
        initialOverride ?? document.content[slide.id],
        'initial slide content',
    );
    if (!initial) throw new Error('Missing content');
    let saved: PuckSlideData = initial;
    const changes = vi.fn();
    function Host() {
        const [data, setData] = useState<PuckSlideData>(initial),
            [inspector, setInspector] = useState<HTMLDivElement | null>(null),
            [tree, setTree] = useState<HTMLDivElement | null>(null),
            [add, setAdd] = useState(false);
        return (
            <LessonImageLibraryContext.Provider value={library}>
                <div data-testid="picker-controls">
                    <button onClick={() => setAdd(true)}>Open component picker</button>
                </div>
                <div ref={setInspector} />
                <div ref={setTree} />
                <PuckSlideEditor
                    data={data}
                    slideId={slide.id}
                    addOpen={add}
                    onCloseAdd={() => setAdd(false)}
                    onChange={(next, label) => {
                        saved = next;
                        changes(next, label);
                        setData(next);
                    }}
                    jsonEditor={
                        <textarea
                            aria-label="Host document source"
                            value="Host-owned document"
                            readOnly
                        />
                    }
                    editing
                    timeMs={0}
                    transition="none"
                    simulator={null}
                    inspectorTarget={inspector}
                    treeTarget={tree}
                    properties={null}
                    settings={null}
                    narrationSettingsRef={() => {}}
                    simulatorEventsRef={() => {}}
                    slideSelectionKey={0}
                />
            </LessonImageLibraryContext.Provider>
        );
    }
    const view = render(
        strict ? (
            <StrictMode>
                <Host />
            </StrictMode>
        ) : (
            <Host />
        ),
    );
    function openPicker() {
        const controls = within(view.getByTestId('picker-controls'));
        fireEvent.click(controls.getByRole('button', { name: 'Open component picker' }));
        return screen.getByRole('dialog', { name: 'Add element' });
    }
    return { view, changes, current: () => saved, openPicker };
}
it('provides wrapping keyboard navigation for all editor tabs and leaves unrelated keys alone', () => {
    setup();
    const canvas = screen.getByRole('tab', { name: 'Canvas' });
    fireEvent.keyDown(canvas, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Settings' })).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Settings' }), { key: 'ArrowLeft' });
    expect(canvas).toHaveFocus();
    fireEvent.keyDown(canvas, { key: 'End' });
    expect(screen.getByRole('tab', { name: 'Source' })).toHaveFocus();
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Source' }), { key: 'Home' });
    expect(canvas).toHaveFocus();
    fireEvent.keyDown(canvas, { key: 'Escape' });
    expect(canvas).toHaveAttribute('aria-selected', 'true');
});
it('edits slide container modes, padding, background and title through its actual inspector controls', () => {
    const host = setup();
    const title = screen.getByRole('textbox', { name: 'Slide name' });
    fireEvent.change(title, { target: { value: 'Inspector title' } });
    expect(host.current().root.props?.title).toBe('Inspector title');
    const fluid = screen.getByRole('combobox', { name: 'Slide container' });
    for (const value of ['fixed', 'sm', 'md', 'lg', 'xl', 'xxl', 'fluid']) {
        fireEvent.change(fluid, { target: { value } });
        expect(host.current().root.props?.container?.fluid).toBe(
            value === 'fluid' ? true : value === 'fixed' ? false : value,
        );
    }
    fireEvent.change(screen.getByRole('combobox', { name: 'Slide padding' }), {
        target: { value: '5' },
    });
    fireEvent.change(screen.getByRole('combobox', { name: 'Slide background' }), {
        target: { value: 'primary' },
    });
    expect(host.current().root.props?.container).toMatchObject({
        padding: 5,
        background: 'primary',
    });
});
it.each(['Row', 'Heading', 'Paragraph', 'Callout', 'Image', 'Simulator'] as const)(
    'inserts a core %s using the public component picker and exposes its corresponding controls',
    async (type) => {
        const host = setup();
        const dialog = host.openPicker();
        const choice = pickerButton(type, dialog);
        await act(async () => {
            fireEvent.click(choice);
        });
        if (type === 'Simulator') {
            expect(host.current().root.props?.simulator?.visible).toBe(true);
            fireEvent.change(screen.getByRole('combobox', { name: 'Simulator size' }), {
                target: { value: 'large' },
            });
            fireEvent.change(screen.getByRole('combobox', { name: 'Simulator position' }), {
                target: { value: 'left' },
            });
            expect(host.current().root.props?.simulator).toMatchObject({
                size: 'large',
                position: 'left',
            });
            fireEvent.click(
                within(screen.getByRole('navigation', { name: 'Component selection' })).getByRole(
                    'button',
                    { name: 'Simulator' },
                ),
            );
        } else expect(host.current().content.at(-1)?.type).toBe(type);
        if (type === 'Heading') {
            fireEvent.change(screen.getByRole('combobox', { name: 'Heading level' }), {
                target: { value: '3' },
            });
            fireEvent.change(screen.getByRole('combobox', { name: 'Text alignment' }), {
                target: { value: 'center' },
            });
            expect(host.current().content.at(-1)?.props).toMatchObject({
                level: 3,
                alignment: 'center',
            });
            fireEvent.change(screen.getByRole('combobox', { name: 'Spacing after' }), {
                target: { value: 'compact' },
            });
            fireEvent.change(screen.getByRole('combobox', { name: 'Spacing after' }), {
                target: { value: '' },
            });
            fireEvent.change(screen.getByRole('spinbutton', { name: 'Opacity (%)' }), {
                target: { value: '50' },
            });
            expect(host.current().content.at(-1)?.props).toMatchObject({
                spacing: null,
                opacity: 50,
            });
        }
        if (type === 'Image') {
            await finishModalExit(dialog);
            await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
            fireEvent.click(await screen.findByRole('button', { name: 'Image properties' }));
            expect(screen.getByRole('textbox', { name: /^Image URL/ })).toHaveFocus();
        }
        if (type === 'Callout') {
            fireEvent.change(screen.getByRole('combobox', { name: 'Callout style' }), {
                target: { value: 'warning' },
            });
            fireEvent.change(screen.getByRole('spinbutton', { name: 'Show at (seconds)' }), {
                target: { value: '2' },
            });
            fireEvent.change(screen.getByRole('spinbutton', { name: 'Hide at (seconds)' }), {
                target: { value: '4' },
            });
            expect(host.current().content.at(-1)?.props).toMatchObject({
                variant: 'warning',
                showAfterSeconds: 2,
                hideAfterSeconds: 4,
            });
        }
    },
);
it('enables new columns only after a row exists and assigns the actual owning row', async () => {
    const host = setup();
    const dialog = host.openPicker();
    expect(pickerButton('Column', dialog)).toBeDisabled();
    const rowChoice = pickerButton('Row', dialog);
    await act(async () => {
        fireEvent.click(rowChoice);
    });
    const row = host.current().content.at(-1);
    if (row?.type !== 'Row') throw new Error('Missing new row');
    const columnChoice = pickerButton('Column', host.openPicker());
    await act(async () => {
        fireEvent.click(columnChoice);
    });
    expect(host.current().content.at(-1)).toMatchObject({
        type: 'Column',
        props: { parentId: row.props.id, width: 6, mobileWidth: 12 },
    });
});

function outline(id: string): HTMLButtonElement {
    const node = document.querySelector<HTMLButtonElement>(`[data-outline-block="${id}"]`);
    if (!node) throw new Error(`Missing outline item ${id}`);
    return node;
}
it('preserves keyboard selection, duplication and deletion commands through the actual outline', async () => {
    const host = setup();
    const first = host.current().content[0],
        second = host.current().content[1];
    if (!first || !second) throw new Error('Missing outline fixture');
    fireEvent.keyDown(outline(first.props.id), { key: 'ArrowDown' });
    await waitFor(() => expect(outline(second.props.id)).toHaveFocus());
    fireEvent.keyDown(outline(second.props.id), { key: 'ArrowUp' });
    await waitFor(() => expect(outline(first.props.id)).toHaveFocus());
    fireEvent.keyDown(outline(first.props.id), { key: 'End' });
    const last = host.current().content.at(-1);
    if (!last) throw new Error('Missing last item');
    await waitFor(() => expect(outline(last.props.id)).toHaveFocus());
    fireEvent.keyDown(outline(last.props.id), { key: 'Home' });
    await waitFor(() => expect(outline(first.props.id)).toHaveFocus());
    const count = host.current().content.length;
    fireEvent.click(outline(first.props.id));
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Duplicate component' }));
    });
    expect(host.current().content).toHaveLength(count + 1);
    const duplicated = host.current().content[1];
    if (!duplicated) throw new Error('Missing duplicate');
    await act(async () => {
        fireEvent.keyDown(outline(duplicated.props.id), { key: 'd', ctrlKey: true });
    });
    expect(host.current().content).toHaveLength(count + 2);
    fireEvent.keyDown(outline(first.props.id), { key: 'Enter' });
    expect(screen.getByRole('group', { name: 'Inline text editor' })).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('group', { name: 'Inline text editor' }), { key: 'Escape' });
    await act(async () => {
        fireEvent.keyDown(outline(first.props.id), { key: 'Backspace' });
    });
    expect(host.current().content.some((block) => block.props.id === first.props.id)).toBe(false);
});
it('keeps ancestor branch navigation and nested core insertion attached to the selected column', async () => {
    const initialDocument = createSlideDocument();
    const [initial] = Object.values(initialDocument.content);
    if (!initial) throw new Error('Missing slide content');
    const row = createBootstrapBlock('Row', 'row');
    const column = createBootstrapBlock('Column', 'column', row.props.id);
    initial.content = [row, column];
    const host = setup(initial);
    fireEvent.click(outline(column.props.id));
    const insert = async (name: string) => {
        const dialog = host.openPicker();
        fireEvent.click(pickerButton(name, dialog));
        await finishModalExit(dialog);
        await waitFor(() =>
            expect(
                screen.queryByRole('dialog', { name: 'Add element', hidden: true }),
            ).not.toBeInTheDocument(),
        );
    };
    await insert('Paragraph');
    const paragraph = host.current().content.at(-1);
    if (!paragraph) throw new Error('Missing paragraph');
    expect(paragraph.props).toMatchObject({ parentId: column.props.id });
    fireEvent.keyDown(outline(row.props.id), { key: 'ArrowLeft' });
    expect(
        document.querySelector(`[data-outline-block="${column.props.id}"]`),
    ).not.toBeInTheDocument();
    fireEvent.keyDown(outline(row.props.id), { key: 'ArrowRight' });
    expect(outline(column.props.id)).toBeInTheDocument();
    fireEvent.keyDown(outline(row.props.id), { key: 'ArrowRight' });
    await waitFor(() => expect(outline(column.props.id)).toHaveFocus());
    fireEvent.keyDown(outline(paragraph.props.id), { key: 'Escape' });
    await waitFor(() => expect(outline(column.props.id)).toHaveFocus());
    fireEvent.click(outline(paragraph.props.id));
    await insert('Heading');
    expect(host.current().content.at(-1)?.props).toMatchObject({ parentId: column.props.id });
    const navigation = screen.getByRole('navigation', { name: 'Component selection' });
    fireEvent.click(within(navigation).getByRole('button', { name: /^Row/ }));
    expect(outline(row.props.id)).toHaveAttribute('aria-pressed', 'true');
});

it('keeps oversized family insertion and keyboard duplication inside the 100-component limit', async () => {
    const document = createSlideDocument(),
        slide = requiredFixture(document.lesson.slides[0], 'first slide');
    if (!slide) throw new Error('Missing slide');
    const initial = document.content[slide.id];
    if (!initial) throw new Error('Missing content');
    initial.content = Array.from({ length: 99 }, (_, index) => ({
        type: 'Heading',
        props: { id: `heading-${index}`, text: `Heading ${index}` },
    }));
    const host = setup(initial);
    const dialog = host.openPicker();
    fireEvent.click(pickerButton('Card', dialog));
    expect(screen.getByRole('alert')).toHaveTextContent('A slide supports up to 100 components.');
    expect(host.current().content).toHaveLength(99);
    expect(screen.getByRole('dialog')).toBe(dialog);
    fireEvent.click(pickerButton('Text', dialog));
    await finishModalExit(dialog);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(host.current().content).toHaveLength(100);
    const added = host.current().content.at(-1);
    if (!added) throw new Error('Missing added text');
    const row = host.view.container.querySelector<HTMLElement>(
        `[data-outline-block="${added.props.id}"]`,
    );
    if (!row) throw new Error('Missing added outline row');
    const count = host.changes.mock.calls.length;
    fireEvent.keyDown(row, { key: 'D', ctrlKey: true });
    fireEvent.keyDown(row, { key: 'x', altKey: true });
    expect(host.current().content).toHaveLength(100);
    expect(host.changes).toHaveBeenCalledTimes(count);
});
it('moves keyboard editing focus into an image tool without entering inline prose', async () => {
    const host = setup();
    const dialog = host.openPicker();
    fireEvent.click(pickerButton('Image', dialog));
    await finishModalExit(dialog);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    const image = host.current().content.at(-1);
    if (!image) throw new Error('Missing image');
    const row = host.view.container.querySelector<HTMLElement>(
        `[data-outline-block="${image.props.id}"]`,
    );
    if (!row) throw new Error('Missing image outline');
    fireEvent.keyDown(row, { key: 'F2' });
    await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Image properties' })).toHaveFocus(),
    );
});

it.each([
    ['nested-heading', 'nested-row'],
    ['nested-column', 'nested-row'],
    ['nested-row', 'nested-row'],
    ['outer-row', 'outer-row'],
    ['outer-column', 'outer-row'],
])('adds a new column after selecting %s to the owning row %s', async (selectedId, expectedRow) => {
    const document = createSlideDocument(),
        slide = requiredFixture(document.lesson.slides[0], 'first slide');
    if (!slide) throw new Error('Missing slide');
    const initial = document.content[slide.id];
    if (!initial) throw new Error('Missing content');
    initial.content = [
        { type: 'Row', props: { id: 'outer-row', gap: 3, alignment: 'stretch' } },
        {
            type: 'Column',
            props: { id: 'outer-column', parentId: 'outer-row', width: 12, mobileWidth: 12 },
        },
        {
            type: 'Row',
            props: { id: 'nested-row', parentId: 'outer-column', gap: 3, alignment: 'stretch' },
        },
        {
            type: 'Column',
            props: { id: 'nested-column', parentId: 'nested-row', width: 6, mobileWidth: 12 },
        },
        {
            type: 'Heading',
            props: { id: 'nested-heading', parentId: 'nested-column', text: 'Nested heading' },
        },
    ];
    const host = setup(initial);
    if (selectedId) {
        const child = host.view.container.querySelector<HTMLElement>(
            `[data-outline-block="${selectedId}"]`,
        );
        if (!child) throw new Error('Missing selected component');
        fireEvent.click(child);
    }
    const dialog = host.openPicker();
    fireEvent.click(pickerButton('Column', dialog));
    await finishModalExit(dialog);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(host.current().content.at(-1)).toMatchObject({
        type: 'Column',
        props: { parentId: expectedRow, width: 6, mobileWidth: 12 },
    });
    expect(host.current().content.slice(0, 5)).toEqual(initial.content);
    const added = host.current().content.at(-1);
    if (!added) throw new Error('Missing added column');
    expect(
        host.view.container.querySelector(`[data-outline-block="${added.props.id}"]`),
    ).toHaveAttribute('aria-pressed', 'true');
});

it('requires a selected owning row instead of inserting into an arbitrary existing row', () => {
    const document = createSlideDocument();
    const slide = requiredFixture(document.lesson.slides[0], 'first slide');
    if (!slide) throw new Error('Missing slide');
    const initial = document.content[slide.id];
    if (!initial) throw new Error('Missing content');
    initial.content = [createBootstrapBlock('Row', 'unselected-row')];
    const host = setup(initial);
    const dialog = host.openPicker();
    expect(pickerButton('Column', dialog)).toBeDisabled();
    expect(host.changes).not.toHaveBeenCalled();
    expect(host.current().content).toEqual(initial.content);
});

it('rejects an oversized image-library source at the document boundary and keeps later valid replacement usable', async () => {
    const asset = (id: string, url: string) => ({
        id,
        name: id,
        url,
        width: 20,
        height: 20,
        bytes: 20,
        created_at: '2026-11-23T00:00:00Z',
    });
    const host = setup(undefined, {
        list: async () => ({
            items: [
                asset('Oversized source', 'https://example.test/' + 'x'.repeat(2048)),
                asset('Valid source', '/valid.png'),
            ],
            next_cursor: null,
        }),
        upload: vi.fn(),
    });
    const dialog = host.openPicker();
    fireEvent.click(pickerButton('Image', dialog));
    await finishModalExit(dialog);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    const inspector = screen.getByRole('complementary', { name: 'Block properties' });
    const before = host.changes.mock.calls.length;
    fireEvent.click(within(inspector).getByRole('button', { name: 'Choose image' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Use Oversized source' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByRole('alert')).toHaveTextContent('Check src:');
    expect(host.changes).toHaveBeenCalledTimes(before);
    fireEvent.click(within(inspector).getByRole('button', { name: 'Choose image' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Use Valid source' }));
    expect(host.current().content.at(-1)?.props).toMatchObject({ src: '/valid.png' });
});

it('keeps relationships valid, restores inspector focus and ignores unsupported movement at component boundaries', async () => {
    const document = createSlideDocument();
    const slide = requiredFixture(document.lesson.slides[0], 'first slide');
    if (!slide) throw new Error('Missing slide');
    const data = document.content[slide.id];
    if (!data) throw new Error('Missing content');
    const progress = createBootstrapBlock('Progress', 'progress-control');
    data.content = [progress];
    const host = setup(data);
    fireEvent.click(outline('progress-control'));
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Min' }), { target: { value: '101' } });
    expect(host.current().content[0]?.props).toEqual(progress.props);
    expect(screen.getByRole('alert')).toHaveTextContent(
        'This property would create an invalid component relationship.',
    );
    fireEvent.keyDown(outline('progress-control'), { key: 'F2' });
    await waitFor(() => expect(screen.getByRole('spinbutton', { name: 'Value' })).toHaveFocus());
    const canvas = screen.getByRole('group', { name: 'Slide canvas' });
    fireEvent.doubleClick(canvas);
    const rendered = canvas.ownerDocument.querySelector('[data-block-id="progress-control"]');
    if (!rendered) throw new Error('Missing rendered progress');
    fireEvent.doubleClick(rendered);
    fireEvent.keyDown(rendered, { key: 'Escape' });
    fireEvent.keyDown(canvas, { key: 'Escape' });
    fireEvent.keyDown(outline('progress-control'), { key: 'ArrowLeft' });
    fireEvent.keyDown(outline('progress-control'), { key: 'ArrowUp', altKey: true });
    fireEvent.keyDown(outline('progress-control'), { key: 'ArrowDown', altKey: true });
    fireEvent.keyDown(outline('progress-control'), { key: 'Escape', altKey: true });
    expect(host.changes).not.toHaveBeenCalled();
});
it('creates a cite with inline text and preserves inline semantics for subsequently inserted text', async () => {
    const document = createSlideDocument();
    const slide = requiredFixture(document.lesson.slides[0], 'first slide');
    if (!slide) throw new Error('Missing slide');
    const data = document.content[slide.id];
    if (!data) throw new Error('Missing content');
    data.content = [createBootstrapBlock('Blockquote', 'quote-owner')];
    const host = setup(data);
    fireEvent.click(outline('quote-owner'));
    const dialog = host.openPicker();
    const citeChoice = pickerButton('Citation', dialog);
    await act(async () => {
        fireEvent.click(citeChoice);
    });
    const cite = host.current().content.find((block) => block.type === 'Cite');
    if (!cite) throw new Error('Missing cite');
    expect(host.current().content.at(-1)?.props).toMatchObject({
        parentId: cite.props.id,
        element: 'span',
    });
    fireEvent.click(outline(cite.props.id));
    const textChoice = pickerButton('Text', host.openPicker());
    await act(async () => {
        fireEvent.click(textChoice);
    });
    expect(host.current().content.at(-1)?.props).toMatchObject({
        parentId: cite.props.id,
        element: 'span',
    });
});

it('rejects generated identity collisions when duplicating or inserting instead of saving an ambiguous component tree', () => {
    const host = setup();
    const first = host.current().content[0];
    if (!first) throw new Error('Missing first block');
    const original = structuredClone(host.current());
    fireEvent.click(outline(first.props.id));
    vi.spyOn(crypto, 'randomUUID').mockReturnValue(
        first.props.id as ReturnType<Crypto['randomUUID']>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Duplicate component' }));
    expect(host.changes).not.toHaveBeenCalled();
    expect(host.current()).toEqual(original);
    expect(
        screen.getAllByRole('alert').some((alert) => alert.textContent?.includes('unique')),
    ).toBe(true);
    const dialog = host.openPicker();
    fireEvent.click(pickerButton('Badge', dialog));
    expect(host.changes).not.toHaveBeenCalled();
    expect(host.current()).toEqual(original);
});
it('keeps native canvas input editing keys from deleting or duplicating its component', () => {
    const document = createSlideDocument();
    const slide = requiredFixture(document.lesson.slides[0], 'first slide');
    if (!slide) throw new Error('Missing slide');
    const data = document.content[slide.id];
    if (!data) throw new Error('Missing content');
    data.content = [createBootstrapBlock('PracticeInput', 'practice-input')];
    const host = setup(data);
    const input = host.view.container.querySelector('[aria-label="Slide canvas"] input');
    if (!input) throw new Error('Missing native canvas input');
    expect(fireEvent.keyDown(input, { key: 'Backspace' })).toBe(true);
    expect(fireEvent.keyDown(input, { key: 'd', ctrlKey: true })).toBe(true);
    expect(host.changes).not.toHaveBeenCalled();
    expect(host.current().content).toEqual(data.content);
});
it('ignores stale and self drops and refuses a table section move that violates structural order', () => {
    const document = createSlideDocument();
    const slide = requiredFixture(document.lesson.slides[0], 'first slide');
    if (!slide) throw new Error('Missing slide');
    const data = document.content[slide.id];
    if (!data) throw new Error('Missing content');
    data.content = [
        createBootstrapBlock('Table', 'table'),
        createBootstrapBlock('TableHead', 'head', 'table'),
        createBootstrapBlock('TableBody', 'body', 'table'),
        createBootstrapBlock('TableFoot', 'foot', 'table'),
    ];
    const host = setup(data);
    const target = outline('head').closest('.editor-list-row');
    if (!target) throw new Error('Missing table section drop target');
    for (const source of ['removed', 'head', 'foot']) {
        fireEvent.drop(target, {
            clientY: -1,
            dataTransfer: { types: [BLOCK_DRAG_TYPE], getData: () => source },
        });
        expect(host.changes).not.toHaveBeenCalled();
        expect(host.current()).toEqual(data);
    }
    expect(
        screen
            .getAllByRole('alert')
            .some((alert) =>
                alert.textContent?.includes(
                    'Table sections must follow caption, head, body and foot order.',
                ),
            ),
    ).toBe(true);
});
it('closes inline editing when selecting a component or the root from navigation', () => {
    const host = setup();
    const first = host.current().content[0],
        second = host.current().content[1];
    if (!first || !second) throw new Error('Missing components');
    fireEvent.keyDown(outline(first.props.id), { key: 'Enter' });
    expect(screen.getByRole('group', { name: 'Inline text editor' })).toBeInTheDocument();
    fireEvent.click(outline(first.props.id));
    expect(screen.queryByRole('group', { name: 'Inline text editor' })).not.toBeInTheDocument();
    fireEvent.keyDown(outline(first.props.id), { key: 'Enter' });
    const root = within(
        screen.getByRole('navigation', { name: 'Component selection' }),
    ).getAllByRole('button')[0];
    if (!root) throw new Error('Missing slide breadcrumb');
    fireEvent.click(root);
    expect(screen.queryByRole('group', { name: 'Inline text editor' })).not.toBeInTheDocument();
    fireEvent.click(outline(second.props.id));
    expect(screen.queryByRole('group', { name: 'Inline text editor' })).not.toBeInTheDocument();
    expect(outline(second.props.id)).toHaveAttribute('aria-pressed', 'true');
    expect(host.changes).not.toHaveBeenCalled();
});
it('deletes the final component without inventing a replacement identity and restores focus to the slide', async () => {
    const document = createSlideDocument();
    const slide = requiredFixture(document.lesson.slides[0], 'first slide');
    if (!slide) throw new Error('Missing slide');
    const data = document.content[slide.id];
    if (!data) throw new Error('Missing content');
    data.content = [createBootstrapBlock('Text', 'last-text')];
    const host = setup(data);
    fireEvent.keyDown(outline('last-text'), { key: 'Delete' });
    expect(host.current().content).toEqual([]);
    const root = within(
        screen.getByRole('navigation', { name: 'Component selection' }),
    ).getAllByRole('button')[0];
    if (!root) throw new Error('Missing slide breadcrumb');
    await waitFor(() => expect(root).toHaveFocus());
    expect(host.changes).toHaveBeenCalledTimes(1);
});
it('selects authored links without navigating and leaves formatless text outside the rich-text editor', () => {
    const document = createSlideDocument();
    const slide = requiredFixture(document.lesson.slides[0], 'first slide');
    if (!slide) throw new Error('Missing slide');
    const data = document.content[slide.id];
    if (!data) throw new Error('Missing content');
    const link = createBootstrapBlock('CardLink', 'card-link', 'card-body');
    link.props.text = 'Visit documentation';
    link.props.href = 'https://example.test/documentation';
    data.content = [
        createBootstrapBlock('Card', 'card'),
        createBootstrapBlock('CardBody', 'card-body', 'card'),
        link,
    ];
    const host = setup(data);
    const anchor = screen.getByRole('link', { name: 'Visit documentation' });
    expect(fireEvent.click(anchor)).toBe(false);
    fireEvent.doubleClick(anchor);
    expect(outline('card-link')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('group', { name: 'Inline text editor' })).not.toBeInTheDocument();
    expect(host.changes).not.toHaveBeenCalled();
});

it('preserves the latest focus request across rapid StrictMode selections and cancels the owned frame on unmount', async () => {
    const document = createSlideDocument();
    const slide = requiredFixture(document.lesson.slides[0], 'first slide');
    if (!slide) throw new Error('Missing slide');
    const data = document.content[slide.id];
    if (!data) throw new Error('Missing content');
    const first = createBootstrapBlock('Progress', 'first-progress');
    const second = createBootstrapBlock('Progress', 'second-progress');
    second.props.value = 42;
    data.content = [first, second];
    const cancelled = vi.spyOn(globalThis, 'cancelAnimationFrame');
    const host = setup(data, null, true);
    fireEvent.keyDown(outline(first.props.id), { key: 'F2' });
    fireEvent.keyDown(outline(second.props.id), { key: 'F2' });
    await waitFor(() => expect(screen.getByRole('spinbutton', { name: 'Value' })).toHaveFocus());
    expect(screen.getByRole('spinbutton', { name: 'Value' })).toHaveValue(42);
    expect(outline(second.props.id)).toHaveAttribute('aria-pressed', 'true');
    expect(cancelled).toHaveBeenCalled();
    const previous = cancelled.mock.calls.length;
    fireEvent.keyDown(outline(first.props.id), { key: 'F2' });
    host.view.unmount();
    expect(cancelled.mock.calls.length).toBeGreaterThan(previous);
    await new Promise((resolve) => setTimeout(resolve, 25));
    expect(host.changes).not.toHaveBeenCalled();
});
it('restores focus within the nearest editor when two independent lessons are mounted', async () => {
    const document = createSlideDocument();
    const slide = requiredFixture(document.lesson.slides[0], 'first slide');
    if (!slide) throw new Error('Missing slide');
    const base = document.content[slide.id];
    if (!base) throw new Error('Missing content');
    const first = setup({
        ...base,
        root: { props: { ...base.root.props, title: 'First editor' } },
        content: [createBootstrapBlock('Text', 'first-editor-text')],
    });
    const second = setup({
        ...base,
        root: { props: { ...base.root.props, title: 'Second editor' } },
        content: [createBootstrapBlock('Text', 'second-editor-text')],
    });
    fireEvent.keyDown(outline('second-editor-text'), { key: 'Delete' });
    const root = within(second.view.container).getByRole('button', { name: 'Second editor' });
    await waitFor(() => expect(root).toHaveFocus());
    expect(first.current().content).toHaveLength(1);
    expect(first.changes).not.toHaveBeenCalled();
    expect(second.current().content).toEqual([]);
    expect(second.changes).toHaveBeenCalledTimes(1);
});

it.each(['Group', 'Column'] as const)(
    'inserts a child through the native empty %s guide',
    async (type) => {
        const document = createSlideDocument();
        const slide = requiredFixture(document.lesson.slides[0], 'first slide');
        if (!slide) throw new Error('Missing slide');
        const initial = document.content[slide.id];
        if (!initial) throw new Error('Missing content');
        initial.content =
            type === 'Group'
                ? [createBootstrapBlock('Group', 'empty')]
                : [
                      createBootstrapBlock('Row', 'row'),
                      {
                          type: 'Column',
                          props: { id: 'empty', parentId: 'row', width: 12, mobileWidth: 12 },
                      },
                  ];
        const host = setup(initial);
        fireEvent.click(outline('empty'));
        const guide = (
            await screen.findAllByRole('button', { name: `Add content to ${type}` })
        ).find((node) => node.tagName === 'BUTTON');
        if (!guide) throw new Error('Missing native insertion guide');
        fireEvent.pointerDown(guide);
        fireEvent.click(guide);
        const dialog = await screen.findByRole('dialog', { name: 'Add element' });
        fireEvent.click(pickerButton('Paragraph', dialog));
        await waitFor(() =>
            expect(
                host
                    .current()
                    .content.some(
                        (block) => block.type === 'Paragraph' && block.props.parentId === 'empty',
                    ),
            ).toBe(true),
        );
    },
);

it('moves focus from image canvas tools into the owning inspector', async () => {
    const document = createSlideDocument();
    const slide = requiredFixture(document.lesson.slides[0], 'first slide');
    if (!slide) throw new Error('Missing slide');
    const initial = document.content[slide.id];
    if (!initial) throw new Error('Missing content');
    initial.content = [
        {
            type: 'Image',
            props: {
                id: 'photo',
                src: '/photo.png',
                alt: 'Photo',
                caption: '',
                size: 'full',
                alignment: 'center',
            },
        },
    ];
    const host = setup(initial);
    fireEvent.click(outline('photo'));
    fireEvent.click(await screen.findByRole('button', { name: 'Image properties' }));
    expect(
        window.document.activeElement?.closest('[aria-label="Block properties"]'),
    ).not.toBeNull();
    expect(host.changes).not.toHaveBeenCalled();
});

it.each(['Tabs', 'Accordion'] as const)(
    'keeps native %s disclosure keys separate from canvas selection commands',
    async (type) => {
        const document = createSlideDocument();
        const slide = requiredFixture(document.lesson.slides[0], 'first slide');
        if (!slide) throw new Error('Missing slide');
        const initial = document.content[slide.id];
        if (!initial) throw new Error('Missing content');
        const owner = createBootstrapBlock(type, 'owner');
        const child =
            type === 'Tabs'
                ? createBootstrapBlock('Tab', 'child', 'owner')
                : createBootstrapBlock('AccordionItem', 'child', 'owner');
        child.props.title = 'Native disclosure';
        child.props.eventKey = 'one';
        initial.content = [owner, child];
        const host = setup(initial);
        const trigger =
            type === 'Tabs'
                ? screen.getByRole('tab', { name: 'Native disclosure' })
                : screen.getByRole('button', { name: 'Native disclosure' });
        fireEvent.keyDown(trigger, { key: 'ArrowRight' });
        fireEvent.click(trigger);
        await waitFor(() => expect(outline('owner')).toHaveAttribute('aria-pressed', 'true'));
        expect(host.changes).not.toHaveBeenCalled();
    },
);

it('shows an authoring prompt for empty inline content and safely handles an authored orphan disclosure class', () => {
    const document = createSlideDocument();
    const slide = requiredFixture(document.lesson.slides[0], 'first slide');
    if (!slide) throw new Error('Missing slide');
    const initial = document.content[slide.id];
    if (!initial) throw new Error('Missing content');
    const empty = createBootstrapBlock('Text', 'empty');
    empty.props.text = '';
    const custom = createBootstrapBlock('Button', 'custom');
    custom.props.cssClasses = 'accordion-button';
    custom.props.text = 'Custom disclosure';
    initial.content = [empty, custom];
    const host = setup(initial);
    expect(screen.getByText('Add text', { selector: '.content-empty-text' })).toBeInTheDocument();
    const trigger = screen.getByRole('button', { name: 'Custom disclosure' });
    fireEvent.keyDown(trigger, { key: 'Delete' });
    fireEvent.click(trigger);
    expect(host.changes).not.toHaveBeenCalled();
    expect(outline('empty')).toHaveAttribute('aria-pressed', 'false');
});

it('uses the host-owned document Source without restoring the removed per-slide editor', () => {
    setup();
    fireEvent.click(screen.getByRole('tab', { name: 'Source' }));
    expect(screen.getByLabelText('Host document source')).toHaveValue('Host-owned document');
    expect(screen.queryByRole('button', { name: 'Apply JSON' })).not.toBeInTheDocument();
});
