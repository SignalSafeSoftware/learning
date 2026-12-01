import { requiredFixture } from './requiredFixture.js';
import { chooseCanvasWidth } from './canvasMenuTesting.js';
import { useRef } from 'react';
import { copyComponent } from '../../src/lessons/editor/reusableContent.js';
import { lessonQualityIssues } from '../../src/lessons/editor/qualityIssues.js';
import { useCanvasOverflow } from '@signalsafe/slide-editor-react/useCanvasOverflow';
import {
    CUSTOM_TEMPLATE_KEY,
    readCustomTemplates,
    instantiateCustomTemplate,
} from '../../src/lessons/editor/CustomTemplateMenu.js';
import { renderedNarrationText } from '@signalsafe/slide-editor-react/narrationDom';
import { act, cleanup, fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { LessonDocumentEditor } from '../../src/lessons/editor/LessonDocumentEditor.js';
import {
    createSlideDocument,
    slideDocumentSchema,
} from '../../src/lessons/editor/slideDocument.js';
import { useContentHistory } from '@signalsafe/content-editor-react/useContentHistory';
import { createSlideTemplate, SLIDE_TEMPLATES } from '../../src/lessons/editor/slideTemplates.js';
import { reorderBlocks } from '@signalsafe/content-editor-react/authoringActions';
import { resizeColumns } from '@signalsafe/content-editor-react/ColumnResizeHandle';
import { type LessonImageLibrary } from '../../src/lessons/editor/ImageAssetPicker.js';
import { BLOCK_DRAG_TYPE, SLIDE_DRAG_TYPE } from '@signalsafe/content-editor-react/ReorderHandle';

vi.mock('@signalsafe/content-editor-react/MarkdownEditor', () => ({
    MarkdownEditor: ({
        label,
        toolbarEnd,
        markdown,
        onChange,
    }: {
        label: string;
        toolbarEnd?: import('react').ReactNode;
        markdown: string;
        onChange: (text: string) => void;
    }) => (
        <>
            {toolbarEnd}
            <textarea
                aria-label={label}
                value={markdown}
                onChange={(event) => onChange(event.target.value)}
            />
        </>
    ),
}));
afterEach(() => {
    cleanup();
    localStorage.removeItem(CUSTOM_TEMPLATE_KEY);
    vi.restoreAllMocks();
});
function editor(initial = createSlideDocument(), library: LessonImageLibrary | null = null) {
    let raw = JSON.stringify(initial);
    function Editor() {
        const history = useContentHistory(JSON.stringify(initial));
        raw = history.value;
        return (
            <>
                <button onClick={history.undo}>Undo change</button>
                <button onClick={history.redo}>Redo change</button>
                <LessonDocumentEditor
                    text={history.value}
                    onChange={history.change}
                    properties={<p>Lesson properties</p>}
                    {...(library === null ? {} : { imageAssets: library })}
                />
            </>
        );
    }
    const view = render(<Editor />);
    return { ...view, document: () => slideDocumentSchema.parse(JSON.parse(raw)), raw: () => raw };
}
function transfer(type: string) {
    const values = new Map<string, string>();
    return {
        types: [type],
        setData: (key: string, value: string) => values.set(key, value),
        getData: (key: string) => values.get(key) ?? '',
        effectAllowed: 'move',
        dropEffect: 'move',
    };
}
it('edits rich text on the canvas, preserves focus between changes, and previews serialized content', async () => {
    const state = editor();
    const canvas = screen.getByRole('group', { name: 'Slide canvas' });
    const heading = await within(canvas).findByText('Slide 1', { selector: 'h2' });
    const dragSurface = heading.closest('[data-puck-component]');
    if (!dragSurface) throw new Error('Missing Puck selection surface');
    fireEvent.doubleClick(dragSurface);
    const input = await screen.findByLabelText('Edit heading on canvas');
    input.focus();
    fireEvent.change(input, { target: { value: '<u>Direct canvas edit</u>' } });
    expect(screen.getByLabelText('Edit heading on canvas')).toBe(input);
    expect(input).toHaveFocus();
    expect(screen.getByLabelText('Done editing')).toHaveAttribute('title', 'Done editing');
    expect(screen.getByLabelText('Done editing').querySelector('svg')).toBeInTheDocument();
    const slide = state.document().lesson.slides[0];
    if (!slide) throw new Error('Missing slide');
    expect(
        requiredFixture(state.document().content[slide.id], 'state.document().content[slide.id]')
            .content[0]?.props,
    ).toMatchObject({
        text: '<u>Direct canvas edit</u>',
    });
    fireEvent.click(screen.getByLabelText('Done editing'));
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    expect(
        screen.getByRole('heading', { name: 'Direct canvas edit' }).querySelector('u'),
    ).toHaveTextContent('Direct canvas edit');
});

it('keeps empty paragraphs visible and editable without adding placeholder content to previews', async () => {
    const state = editor();
    const canvas = screen.getByRole('group', { name: 'Slide canvas' });
    const placeholder = await within(canvas).findByText('Add paragraph text');
    expect(placeholder).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '2. Paragraph' }));
    fireEvent.click(within(canvas).getByText('Add paragraph text'));
    const input = await screen.findByLabelText('Edit paragraph on canvas');
    fireEvent.change(input, { target: { value: 'New paragraph content' } });
    fireEvent.click(screen.getByLabelText('Done editing'));
    expect(within(canvas).getByText('New paragraph content')).toBeVisible();
    expect(state.raw()).not.toContain('Add paragraph text');
    fireEvent.doubleClick(within(canvas).getByText('New paragraph content'));
    fireEvent.change(await screen.findByLabelText('Edit paragraph on canvas'), {
        target: { value: '' },
    });
    fireEvent.click(screen.getByLabelText('Done editing'));
    expect(within(canvas).getByText('Add paragraph text')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    expect(screen.queryByText('Add paragraph text')).not.toBeInTheDocument();
});

it.each(['Paragraph', 'Callout'] as const)(
    'keeps %s boundaries while populated and editing, but removes them in preview',
    async (type) => {
        const initial = createSlideDocument();
        const slide = initial.lesson.slides[0];
        if (!slide) throw new Error('Missing slide');
        const content = requiredFixture(initial.content[slide.id], 'initial slide content');
        content.content.push(
            type === 'Paragraph'
                ? {
                      type: 'Paragraph',
                      props: { id: 'boundary-text', text: 'Visible authored text' },
                  }
                : {
                      type: 'Callout',
                      props: {
                          id: 'boundary-text',
                          text: 'Visible authored text',
                          showAfterSeconds: 0,
                          hideAfterSeconds: 20,
                      },
                  },
        );
        editor(initial);
        const canvas = screen.getByRole('group', { name: 'Slide canvas' });
        const text = await within(canvas).findByText('Visible authored text');
        const boundary = text.closest('[data-authoring-text-boundary]');
        expect(boundary).toHaveAttribute('data-authoring-text-boundary', 'true');
        fireEvent.doubleClick(text);
        const input = await screen.findByLabelText(`Edit ${type.toLowerCase()} on canvas`);
        expect(input.closest('[data-authoring-text-boundary]')).toHaveAttribute(
            'data-authoring-text-boundary',
            'true',
        );
        fireEvent.change(input, { target: { value: 'Still editable' } });
        fireEvent.click(screen.getByLabelText('Done editing'));
        expect(
            within(canvas).getByText('Still editable').closest('[data-authoring-text-boundary]'),
        ).toHaveAttribute('data-authoring-text-boundary', 'true');
        fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
        expect(
            screen.getByText('Still editable').closest('[data-authoring-text-boundary]'),
        ).toBeNull();
    },
);

it('offers keyboard entry to inline editing and closes it for Preview', async () => {
    const state = editor();
    fireEvent.click(screen.getByRole('button', { name: '2. Paragraph' }));
    fireEvent.keyDown(screen.getByRole('button', { name: '2. Paragraph' }), { key: 'Enter' });
    expect(await screen.findByLabelText('Edit paragraph on canvas')).toBeInTheDocument();
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    });
    expect(screen.queryByLabelText('Edit paragraph on canvas')).not.toBeInTheDocument();
    expect(state.document().content).toBeDefined();
});

it('reorders components by drag and keyboard, retaining identities and undo/redo', async () => {
    const errors = vi.spyOn(console, 'error');
    const state = editor();
    const firstSlide = state.document().lesson.slides[0];
    if (!firstSlide) throw new Error('Missing slide');
    const before = requiredFixture(
        state.document().content[firstSlide.id],
        'state.document().content[firstSlide.id]',
    ).content.map((block) => block.props.id);
    const source = screen.getByRole('button', { name: '2. Paragraph' });
    const target = screen.getByRole('button', { name: '1. Heading' }).closest('.editor-list-row');
    if (!target) throw new Error('Missing row');
    const dataTransfer = transfer(BLOCK_DRAG_TYPE);
    await act(async () => {
        fireEvent.dragStart(source, { dataTransfer });
        fireEvent.dragOver(target, { dataTransfer });
        fireEvent.drop(target, { dataTransfer });
    });
    expect(
        requiredFixture(
            state.document().content[firstSlide.id],
            'state.document().content[firstSlide.id]',
        ).content.map((block) => block.props.id),
    ).toEqual([before[1], before[0], before[2]]);
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Undo change' }));
    });
    expect(
        requiredFixture(
            state.document().content[firstSlide.id],
            'state.document().content[firstSlide.id]',
        ).content.map((block) => block.props.id),
    ).toEqual(before);
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Redo change' }));
    });
    await act(async () => {
        fireEvent.keyDown(screen.getByRole('button', { name: '1. Paragraph' }), {
            key: 'ArrowDown',
            altKey: true,
        });
    });
    expect(
        requiredFixture(
            state.document().content[firstSlide.id],
            'state.document().content[firstSlide.id]',
        ).content.map((block) => block.props.id),
    ).toEqual(before);
    expect(errors).not.toHaveBeenCalled();
});

it('moves rows together with their nested columns and prevents cross-container outline drops', () => {
    const data = createSlideTemplate('two-column');
    const row = data.content[0];
    if (!row) throw new Error('Missing row');
    const extra = { type: 'Paragraph' as const, props: { id: 'extra', text: 'After row' } };
    const blocks = [...data.content, extra];
    const moved = reorderBlocks(blocks, row.props.id, extra.props.id, true);
    expect(moved[0]).toEqual(extra);
    expect(moved.slice(1)).toEqual(data.content);
    const nested = blocks.find((block) => 'parentId' in block.props);
    if (!nested) throw new Error('Missing child');
    expect(reorderBlocks(blocks, nested.props.id, extra.props.id)).toEqual(blocks);
});

it('reorders slides with drag and keyboard while preserving selected slide identity', () => {
    const initial = createSlideDocument('', 'First', [
        { name: 'First', description: '' },
        { name: 'Second', description: '' },
    ]);
    const state = editor(initial);
    const dataTransfer = transfer(SLIDE_DRAG_TYPE);
    const target = screen
        .getByRole('button', { name: 'Reorder slide 1' })
        .closest('.slide-tree-row');
    if (!target) throw new Error('Missing slide row');
    fireEvent.dragStart(screen.getByRole('button', { name: 'Reorder slide 2' }), { dataTransfer });
    fireEvent.drop(target, { dataTransfer });
    expect(state.document().lesson.slides.map((slide) => slide.title)).toEqual(['Second', 'First']);
    expect(screen.getByRole('button', { name: '02 First' })).toHaveAttribute(
        'aria-current',
        'step',
    );
    fireEvent.keyDown(screen.getByRole('button', { name: 'Reorder slide 1' }), {
        key: 'ArrowDown',
        altKey: true,
    });
    expect(state.document().lesson.slides.map((slide) => slide.title)).toEqual(['First', 'Second']);
});

it('edits callout timing visually, respects boundaries, and applies the same timing in Preview', () => {
    const initial = createSlideDocument('Visible timed text');
    const state = editor(initial);
    fireEvent.change(screen.getByRole('slider', { name: 'Callout 1 show time' }), {
        target: { value: '2' },
    });
    fireEvent.change(screen.getByRole('slider', { name: 'Callout 1 hide time' }), {
        target: { value: '4' },
    });
    const slide = state.document().lesson.slides[0];
    if (!slide) throw new Error('Missing slide');
    expect(
        requiredFixture(
            state.document().content[slide.id],
            'state.document().content[slide.id]',
        ).content.find((block) => block.type === 'Callout')?.props,
    ).toMatchObject({ showAfterSeconds: 2, hideAfterSeconds: 4 });
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    expect(screen.queryByRole('region', { name: 'Callout timeline' })).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('slider', { name: 'Slide time' }), {
        target: { value: '3000' },
    });
    expect(
        screen.getByText('Visible timed text', { selector: '.slide-editor-canvas p' }),
    ).toBeVisible();
    fireEvent.change(screen.getByRole('slider', { name: 'Slide time' }), {
        target: { value: '4000' },
    });
    expect(
        screen.getByText('Visible timed text', { selector: '.slide-editor-canvas p' }),
    ).not.toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Back to editing' }));
    fireEvent.change(screen.getByRole('slider', { name: 'Callout 1 show time' }), {
        target: { value: '5' },
    });
    expect(screen.getByRole('slider', { name: 'Callout 1 show time' })).toHaveValue('3.9');
    const serialized = state.raw();
    state.unmount();
    editor(slideDocumentSchema.parse(JSON.parse(serialized)));
    expect(screen.getByRole('slider', { name: 'Callout 1 hide time' })).toHaveValue('4');
});

it.each(SLIDE_TEMPLATES)('creates valid independent $label templates', ({ id }) => {
    const first = createSlideTemplate(id);
    const second = createSlideTemplate(id);
    const ids = new Set(first.content.map((block) => block.props.id));
    expect(ids.size).toBe(first.content.length);
    expect(second.content.some((block) => ids.has(block.props.id))).toBe(false);
    expect(first.root.props.simulator.visible).toBe(id === 'simulator-activity');
});

it.each(['Title slide', 'Summary'])(
    'inserts the %s template without replacing existing slides',
    async (label) => {
        const state = editor();
        fireEvent.click(screen.getByRole('button', { name: 'Templates' }));
        const template = await screen.findByRole('menuitem', { name: label });
        await act(async () => {
            fireEvent.click(template);
        });
        expect(state.document().lesson.slides).toHaveLength(2);
        expect(state.document().lesson.slides[1]?.title).toBe(label);
    },
);

it('shows the exact insertion edge and clears it after a drop', async () => {
    editor();
    const target = screen
        .getByRole('button', { name: '1. Heading' })
        .closest('.lesson-reorder-target');
    if (!target) throw new Error('Missing target');
    const dataTransfer = transfer(BLOCK_DRAG_TYPE);
    fireEvent.dragStart(screen.getByRole('button', { name: '2. Paragraph' }), {
        dataTransfer,
    });
    fireEvent.dragOver(target, { dataTransfer, clientY: -1 });
    expect(target).toHaveAttribute('data-drop-position', 'before');
    expect(target).toHaveAttribute('data-drop-label', 'Move before 1. Heading');
    const after = new MouseEvent('dragover', { bubbles: true, clientY: 5 });
    Object.defineProperty(after, 'dataTransfer', { value: dataTransfer });
    fireEvent(target, after);
    expect(target).toHaveAttribute('data-drop-position', 'after');
    await act(async () => {
        fireEvent.drop(target, { dataTransfer });
    });
    expect(target).not.toHaveAttribute('data-drop-position');
});

function layoutDocument() {
    const initial = createSlideDocument();
    const slide = initial.lesson.slides[0];
    if (!slide) throw new Error('Missing slide');
    initial.content[slide.id] = createSlideTemplate('two-column');
    return initial;
}

it('collapses nested branches without hiding their content on the canvas', () => {
    editor(layoutDocument());
    expect(screen.queryByRole('button', { name: 'Reorder row 1' })).not.toBeInTheDocument();
    const child = screen.getByRole('button', { name: '2. Column' });
    expect(child).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Collapse Row 1' }));
    expect(screen.queryByRole('button', { name: '2. Column' })).not.toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Slide canvas' })).toHaveTextContent('Main idea');
    fireEvent.keyDown(screen.getByRole('button', { name: '1. Row' }), { key: 'ArrowRight' });
    expect(screen.getByRole('button', { name: '2. Column' })).toBeVisible();
    fireEvent.keyDown(screen.getByRole('button', { name: '1. Row' }), { key: 'ArrowLeft' });
    expect(screen.queryByRole('button', { name: '2. Column' })).not.toBeInTheDocument();
});

it('rejects cross-container drop markers as well as cross-container moves', () => {
    const initial = layoutDocument();
    const state = editor(initial);
    const target = screen.getByRole('button', { name: '1. Row' }).closest('.lesson-reorder-target');
    if (!target) throw new Error('Missing target');
    const nested = requiredFixture(
        initial.content[initial.lesson.slides[0]?.id ?? ''],
        "initial.content[initial.lesson.slides[0]?.id ?? '']",
    ).content.find((block) => block.type === 'Column');
    if (nested?.type !== 'Column') throw new Error('Missing column');
    const dataTransfer = transfer(BLOCK_DRAG_TYPE);
    dataTransfer.types.push(`${BLOCK_DRAG_TYPE}-scope-${nested.props.parentId}`);
    dataTransfer.setData(BLOCK_DRAG_TYPE, nested.props.id);
    fireEvent.dragOver(target, { dataTransfer });
    expect(target).not.toHaveAttribute('data-drop-position');
    fireEvent.drop(target, { dataTransfer });
    expect(state.document()).toEqual(initial);
});

it('resizes adjacent columns in grid units, preserving content, mobile sizes, undo and reopen', async () => {
    const initial = layoutDocument();
    const state = editor(initial);
    const handle = await screen.findByLabelText('Resize columns 1 and 2');
    fireEvent.keyDown(handle, { key: 'ArrowRight' });
    const slideId = initial.lesson.slides[0]?.id ?? '';
    const widths = () =>
        requiredFixture(
            state.document().content[slideId],
            'state\n            .document()\n            .content[slideId]',
        )
            .content.filter((block) => block.type === 'Column')
            .map((block) => block.props.width);
    expect(widths()).toEqual([7, 5]);
    expect(
        requiredFixture(
            state.document().content[slideId],
            'state.document().content[slideId]',
        ).content.map((block) => block.props.id),
    ).toEqual(
        requiredFixture(initial.content[slideId], 'initial.content[slideId]').content.map(
            (block) => block.props.id,
        ),
    );
    fireEvent.keyDown(handle, { key: 'Home' });
    expect(widths()).toEqual([1, 11]);
    fireEvent.keyDown(handle, { key: 'ArrowLeft' });
    expect(widths()).toEqual([1, 11]);
    fireEvent.click(screen.getByRole('button', { name: 'Undo change' }));
    expect(widths()).toEqual([7, 5]);
    const saved = state.document();
    state.unmount();
    editor(saved);
    expect(await screen.findByLabelText('Resize columns 1 and 2')).toHaveAttribute(
        'aria-valuenow',
        '7',
    );
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    });
    expect(screen.queryByLabelText('Resize columns 1 and 2')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Main idea' })).toBeInTheDocument();
});

it('extends the divider to the tallest sibling when columns have different heights and alignment', async () => {
    const initial = layoutDocument();
    const slideId = initial.lesson.slides[0]?.id ?? '';
    const first = requiredFixture(
        initial.content[slideId],
        'initial.content[slideId]',
    ).content.find((block) => block.type === 'Column');
    if (!first) throw new Error('Missing column');
    const row = requiredFixture(initial.content[slideId], 'initial.content[slideId]').content.find(
        (block) => block.type === 'Row',
    );
    if (!row) throw new Error('Missing row');
    const original = HTMLElement.prototype.getBoundingClientRect;
    const measurement = vi
        .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
        .mockImplementation(function (this: HTMLElement) {
            if (this.dataset.blockId === row.props.id) return new DOMRect(0, 20, 600, 220);
            if (this.classList.contains('lesson-layout-column')) {
                return this.dataset.blockId === first.props.id
                    ? new DOMRect(0, 100, 300, 80)
                    : new DOMRect(300, 40, 300, 200);
            }
            return original.call(this);
        });
    try {
        editor(initial);
        const handle = await screen.findByLabelText('Resize columns 1 and 2');
        expect(handle).toHaveStyle({ top: '-80px', height: '220px', bottom: 'auto' });
    } finally {
        measurement.mockRestore();
    }
});

it('clears the canvas immediately when the final item in a column is deleted', async () => {
    editor(layoutDocument());
    fireEvent.click(screen.getByRole('button', { name: '3. Heading' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete block' }));
    await waitFor(() => {
        expect(document.querySelector('.slide-editor-canvas')?.textContent).not.toContain(
            'Main idea',
        );
    });
    expect(
        document.querySelectorAll(
            '.lesson-layout-column > .content-column-content[data-empty="true"][data-puck-dropzone]',
        ),
    ).toHaveLength(1);
});

it('does not resize unrelated columns or silently normalize wrapped layouts', () => {
    const data = createSlideTemplate('two-column');
    const columns = data.content.filter((block) => block.type === 'Column');
    const left = columns[0];
    const right = columns[1];
    if (!left || !right) throw new Error('Missing columns');
    expect(resizeColumns(data, left.props.id, 'missing', 9)).toBe(data);
    expect(
        resizeColumns(data, left.props.id, right.props.id, 99)
            .content.filter((block) => block.type === 'Column')
            .map((block) => block.props.width),
    ).toEqual([11, 1]);
});

it('stacks all row columns on mobile without changing desktop widths', () => {
    const initial = layoutDocument();
    const slideId = initial.lesson.slides[0]?.id ?? '';
    requiredFixture(initial.content[slideId], 'initial.content[slideId]').content = requiredFixture(
        initial.content[slideId],
        'initial.content[slideId]',
    ).content.map((block) =>
        block.type === 'Column' ? { ...block, props: { ...block.props, mobileWidth: 6 } } : block,
    );
    const state = editor(initial);
    fireEvent.click(screen.getByRole('button', { name: '1. Row' }));
    fireEvent.click(screen.getByRole('button', { name: 'Stack columns on mobile' }));
    expect(
        requiredFixture(
            state.document().content[slideId],
            'state\n            .document()\n            .content[slideId]',
        )
            .content.filter((block) => block.type === 'Column')
            .map((block) => [block.props.width, block.props.mobileWidth]),
    ).toEqual([
        [6, 12],
        [6, 12],
    ]);
});

it('supports keyboard selection, inline exit, duplicate and delete with focus restoration', async () => {
    const state = editor();
    const heading = screen.getByRole('button', { name: '1. Heading' });
    heading.focus();
    fireEvent.keyDown(heading, { key: 'ArrowDown' });
    const paragraph = screen.getByRole('button', { name: '2. Paragraph' });
    await waitFor(() => expect(paragraph).toHaveFocus());
    fireEvent.keyDown(paragraph, { key: 'Enter' });
    const input = await screen.findByLabelText('Edit paragraph on canvas');
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(screen.queryByLabelText('Edit paragraph on canvas')).not.toBeInTheDocument();
    await waitFor(() => expect(paragraph).toHaveFocus());
    fireEvent.keyDown(paragraph, { key: 'd', ctrlKey: true });
    await waitFor(() => expect(screen.getByRole('button', { name: '3. Paragraph' })).toHaveFocus());
    fireEvent.keyDown(screen.getByRole('button', { name: '3. Paragraph' }), { key: 'Delete' });
    await waitFor(() => expect(screen.getByRole('button', { name: '3. Callout' })).toHaveFocus());
    const slideId = state.document().lesson.slides[0]?.id ?? '';
    expect(
        requiredFixture(state.document().content[slideId], 'state.document().content[slideId]')
            .content,
    ).toHaveLength(3);
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Undo change' }));
    });
    expect(
        requiredFixture(state.document().content[slideId], 'state.document().content[slideId]')
            .content,
    ).toHaveLength(4);
});

it('navigates slides by keyboard and exposes shortcut help', async () => {
    editor(
        createSlideDocument('', 'First', [
            { name: 'First', description: '' },
            { name: 'Second', description: '' },
        ]),
    );
    fireEvent.keyDown(screen.getByRole('button', { name: '01 First' }), { key: 'End' });
    expect(screen.getByRole('button', { name: '02 Second' })).toHaveFocus();
    fireEvent.keyDown(screen.getByRole('button', { name: '02 Second' }), { key: 'Home' });
    expect(screen.getByRole('button', { name: '01 First' })).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Keyboard shortcuts' }));
    expect(await screen.findByRole('dialog', { name: 'Keyboard shortcuts' })).toHaveTextContent(
        'Text and form fields keep their normal editing keys.',
    );
});

it('replaces an image directly on the canvas without losing image appearance or accessible text', async () => {
    const initial = createSlideDocument();
    const slideId = initial.lesson.slides[0]?.id ?? '';
    initial.content[slideId] = createSlideTemplate('image-left');
    initial.content[slideId].content = initial.content[slideId].content.map((block) =>
        block.type === 'Image'
            ? {
                  ...block,
                  props: {
                      ...block.props,
                      src: '/old.png',
                      alt: 'An example',
                      caption: 'Caption',
                      size: 'medium',
                      alignment: 'end',
                  },
              }
            : block,
    );
    const asset = {
        id: 'a'.repeat(32),
        name: 'replacement.png',
        width: 20,
        height: 12,
        bytes: 100,
        created_at: '2026-11-14T00:00:00+00:00',
        url: '/replacement.png',
    };
    const state = editor(initial, {
        list: vi.fn(async () => ({ items: [asset], next_cursor: null })),
        upload: vi.fn(async () => asset),
    });
    const canvas = screen.getByRole('group', { name: 'Slide canvas' });
    fireEvent.click(await within(canvas).findByAltText('An example'));
    expect(screen.getByRole('button', { name: '3. Image' })).toHaveAttribute(
        'aria-pressed',
        'true',
    );
    fireEvent.keyDown(screen.getByRole('button', { name: '3. Image' }), { key: 'Enter' });
    const replace = await within(canvas).findByText('Replace image', { selector: 'button' });
    await waitFor(() => expect(replace).toHaveFocus());
    fireEvent.click(replace);
    fireEvent.click(await screen.findByRole('button', { name: 'Use replacement.png' }));
    expect(
        requiredFixture(
            state.document().content[slideId],
            'state.document().content[slideId]',
        ).content.find((block) => block.type === 'Image')?.props,
    ).toMatchObject({
        src: '/replacement.png',
        alt: 'An example',
        caption: 'Caption',
        size: 'medium',
        alignment: 'end',
    });
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    expect(screen.getByRole('img', { name: 'An example' })).toHaveAttribute(
        'src',
        '/replacement.png',
    );
    expect(screen.getByText('Caption', { selector: 'figcaption' })).toBeInTheDocument();
});

it('previews at explicit desktop, tablet and phone widths using the learner renderer', async () => {
    editor();
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    for (const [value, width] of [
        ['lg (992px)', '992px'],
        ['md (768px)', '768px'],
        ['xs (<576px)', '375px'],
    ]) {
        await chooseCanvasWidth(value ?? 'Available');
        expect(screen.getByRole('group', { name: 'Slide canvas' })).toHaveStyle({ width });
        expect(screen.getByRole('heading', { name: 'Slide 1' })).toBeInTheDocument();
    }
    fireEvent.click(screen.getByRole('button', { name: 'Back to editing' }));
    await chooseCanvasWidth('md (768px)');
    expect(screen.getByRole('group', { name: 'Slide canvas' })).toHaveStyle({ width: '768px' });
});

it('opens a lazy, inert slide overview and supports keyboard navigation without duplicate accessible content', async () => {
    const initial = createSlideDocument('', 'First', [
        { name: 'First', description: '' },
        { name: 'Second', description: '' },
    ]);
    editor(initial);
    fireEvent.click(screen.getByRole('button', { name: 'Slide overview' }));
    const overview = screen.getByRole('region', { name: 'Slide overview' });
    const first = within(overview).getByRole('button', { name: 'Open slide 1: First' });
    expect(overview.querySelectorAll('[data-slide-thumbnail]')).toHaveLength(2);
    expect(overview.querySelector('[data-slide-thumbnail]')).toHaveAttribute('aria-hidden', 'true');
    expect(overview.querySelector('[data-slide-thumbnail]')).toHaveAttribute('inert');
    expect(within(overview).queryByRole('heading')).not.toBeInTheDocument();
    fireEvent.keyDown(first, { key: 'ArrowRight' });
    expect(within(overview).getByRole('button', { name: 'Open slide 2: Second' })).toHaveFocus();
    expect(within(overview).getByRole('button', { name: 'Open slide 2: Second' })).toHaveAttribute(
        'aria-current',
        'step',
    );
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Slide overview' }));
    });
    expect(screen.getByRole('button', { name: '02 Second' })).toHaveAttribute(
        'aria-current',
        'step',
    );
    expect(screen.getByRole('button', { name: '1. Heading' })).toBeInTheDocument();
});

it('never narrates thumbnail content alongside the selected slide', () => {
    const view = render(
        <>
            <div data-slide-thumbnail className="lesson-slide">
                <div className="slide-text-column">
                    <p data-narration-segment="intro">Thumbnail prose</p>
                </div>
            </div>
            <div className="lesson-slide">
                <div className="slide-text-column">
                    <p data-narration-segment="intro">Active prose</p>
                </div>
            </div>
        </>,
    );
    view.container.querySelectorAll('[data-narration-segment]').forEach((node) =>
        Object.defineProperty(node, 'getClientRects', {
            value: () => [node.getBoundingClientRect()],
        }),
    );
    expect(
        renderedNarrationText(
            { id: 'intro', atMs: 0, text: 'Fallback' },
            '.lesson-slide .slide-text-column, .reveal .present .slide-text-column',
        ),
    ).toBe('Active prose');
});

it('reports image descriptions, desktop wrapping and out-of-slide timing as actionable warnings', async () => {
    const initial = layoutDocument();
    const slideId = initial.lesson.slides[0]?.id ?? '';
    requiredFixture(initial.content[slideId], 'initial.content[slideId]').content = requiredFixture(
        initial.content[slideId],
        'initial.content[slideId]',
    ).content.map((block) =>
        block.type === 'Column' ? { ...block, props: { ...block.props, width: 8 } } : block,
    );
    requiredFixture(initial.content[slideId], 'initial.content[slideId]').content.push({
        type: 'Image',
        props: {
            id: 'image-warning',
            src: '/test.png',
            alt: '',
            caption: '',
            size: 'full',
            alignment: 'center',
        },
    });
    requiredFixture(initial.content[slideId], 'initial.content[slideId]').content.push({
        type: 'Callout',
        props: { id: 'timing-warning', text: 'Timed', showAfterSeconds: 2, hideAfterSeconds: 20 },
    });
    const state = editor(initial);
    const issues = screen.getByLabelText('Issues');
    fireEvent.click(within(issues).getByRole('button', { name: /Image description/ }));
    await waitFor(() => expect(screen.getByRole('textbox', { name: /Alt text/ })).toHaveFocus());
    fireEvent.change(screen.getByRole('textbox', { name: /Alt text/ }), {
        target: { value: 'An informative image' },
    });
    fireEvent.blur(screen.getByRole('textbox', { name: /Alt text/ }));
    expect(
        within(issues).queryByRole('button', { name: /Image description/ }),
    ).not.toBeInTheDocument();
    fireEvent.click(within(issues).getByRole('button', { name: /Columns wrap/ }));
    await waitFor(() =>
        expect(screen.getByRole('combobox', { name: 'Column layout' })).toHaveFocus(),
    );
    fireEvent.click(within(issues).getByRole('button', { name: /Callout timing/ }));
    await waitFor(() =>
        expect(screen.getByRole('spinbutton', { name: 'Hide at (seconds)' })).toHaveFocus(),
    );
    expect(screen.getByRole('button', { name: 'Preview' })).toBeEnabled();
    expect(
        requiredFixture(
            state.document().content[slideId],
            'state.document().content[slideId]',
        ).content.find((block) => block.type === 'Image')?.props,
    ).toMatchObject({ alt: 'An informative image' });
});

it('measures overflowing leaf content without treating the viewport or row handles as overflow', async () => {
    const change = vi.fn();
    const blocks = [
        { type: 'Paragraph', props: { id: 'overflowing' } },
        { type: 'Row', props: { id: 'layout' } },
    ];
    function MeasuredCanvas() {
        const ref = useRef<HTMLDivElement>(null);
        useCanvasOverflow(ref, blocks, true, 'mobile', change);
        return (
            <div ref={ref}>
                <div data-block-id="overflowing">
                    <p>Wide content</p>
                </div>
                <div data-block-id="layout">
                    <div>Row handle</div>
                </div>
            </div>
        );
    }
    const view = render(<MeasuredCanvas />);
    const leaf = view.container.querySelector('[data-block-id="overflowing"]');
    const prose = leaf?.querySelector('p');
    if (!leaf || !prose) throw new Error('Missing measured leaf');
    Object.defineProperty(leaf, 'clientWidth', { value: 100 });
    Object.defineProperty(prose, 'clientWidth', { value: 200 });
    Object.defineProperty(prose, 'scrollWidth', { value: 200 });
    await waitFor(() => expect(change).toHaveBeenCalledWith(['overflowing']));
});

it('copies nested content to another slide with independent identities and undo', async () => {
    const initial = layoutDocument();
    initial.lesson.slides.push({
        ...initial.lesson.slides[0],
        id: 'destination',
        title: 'Destination',
        body: '',
        note: '',
        events: [],
        durationMs: 16000,
        transition: 'fade',
    });
    initial.content.destination = createSlideTemplate('title');
    const state = editor(initial);
    const sourceId = initial.lesson.slides[0]?.id ?? '';
    fireEvent.click(screen.getByRole('button', { name: '1. Row' }));
    expect(screen.getByRole('button', { name: 'Copy to slide…' })).toHaveTextContent('');
    expect(
        screen.getByRole('button', { name: 'Copy to slide…' }).querySelector('svg'),
    ).toHaveAttribute('aria-hidden', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Copy to slide…' }));
    fireEvent.click(screen.getByRole('button', { name: 'Copy component' }));
    await waitFor(() =>
        expect(
            requiredFixture(state.document().content.destination, 'destination slide content')
                .content,
        ).toHaveLength(7),
    );
    expect(state.document().content[sourceId]).toEqual(initial.content[sourceId]);
    const originalIds = new Set(
        requiredFixture(initial.content[sourceId], 'initial.content[sourceId]').content.map(
            (block) => block.props.id,
        ),
    );
    expect(
        requiredFixture(
            state.document().content.destination,
            'destination slide content',
        ).content.some((block) => originalIds.has(block.props.id)),
    ).toBe(false);
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Undo change' }));
    });
    expect(state.document().content.destination).toEqual(initial.content.destination);
});

it('detaches copied leaves and gives copied columns an owning row, rejecting over-capacity targets', () => {
    const source = createSlideTemplate('two-column');
    const target = createSlideTemplate('title');
    const heading = source.content.find((block) => block.type === 'Heading');
    const column = source.content.find((block) => block.type === 'Column');
    if (!heading || !column) throw new Error('Missing layout');
    const leaf = copyComponent(source, target, heading.props.id);
    expect(leaf?.content.at(-1)?.props).not.toHaveProperty('parentId');
    const copiedColumn = copyComponent(source, target, column.props.id);
    const row = copiedColumn?.content[target.content.length];
    const nested = copiedColumn?.content[target.content.length + 1];
    expect(row?.type).toBe('Row');
    expect(nested?.props).toMatchObject({ parentId: row?.props.id });
    const full = {
        ...target,
        content: Array.from({ length: 100 }, (_, index) => ({
            type: 'Paragraph' as const,
            props: { id: `full-${index}`, text: 'Content' },
        })),
    };
    expect(copyComponent(source, full, column.props.id)).toBeNull();
});

it('copies a component into a new slide when the lesson has no other destination', async () => {
    const state = editor();
    fireEvent.click(screen.getByRole('button', { name: '1. Heading' }));
    fireEvent.click(screen.getByRole('button', { name: 'Copy to slide…' }));
    expect(screen.getByRole('combobox', { name: 'Destination slide' })).toHaveValue('');
    fireEvent.click(screen.getByRole('button', { name: 'Copy component' }));
    await waitFor(() => expect(state.document().lesson.slides).toHaveLength(2));
    const newSlide = state.document().lesson.slides[1];
    if (!newSlide) throw new Error('Missing copied slide');
    expect(
        requiredFixture(
            state.document().content[newSlide.id],
            'state.document().content[newSlide.id]',
        ).content,
    ).toHaveLength(1);
    expect(
        requiredFixture(
            state.document().content[newSlide.id],
            'state.document().content[newSlide.id]',
        ).content[0]?.props,
    ).toMatchObject({
        text: 'Slide 1',
    });
});

it('saves a custom template in this browser and reuses layout with fresh identities after reopen', async () => {
    const initial = layoutDocument();
    const source = initial.lesson.slides[0];
    if (!source) throw new Error('Missing source');
    source.durationMs = 24000;
    source.transition = 'zoom';
    const state = editor(initial);
    fireEvent.click(screen.getByRole('button', { name: 'Templates' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save current slide as template…' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Template name' }), {
        target: { value: 'Reusable workflow layout' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save template' }));
    const templates = readCustomTemplates(localStorage.getItem(CUSTOM_TEMPLATE_KEY));
    expect(templates).toHaveLength(1);
    expect(state.document()).toEqual(initial);
    state.unmount();
    const reopened = editor();
    fireEvent.click(screen.getByRole('button', { name: 'Templates' }));
    const template = await screen.findByRole('button', { name: 'Reusable workflow layout' });
    await act(async () => {
        fireEvent.click(template);
    });
    expect(reopened.document().lesson.slides).toHaveLength(2);
    const inserted = reopened.document().lesson.slides[1];
    if (!inserted) throw new Error('Missing inserted template');
    expect(inserted).toMatchObject({ durationMs: 24000, transition: 'zoom', events: [] });
    expect(
        requiredFixture(
            reopened.document().content[inserted.id],
            'reopened.document().content[inserted.id]',
        ).content,
    ).toHaveLength(5);
    expect(
        requiredFixture(
            reopened.document().content[inserted.id],
            'reopened.document().content[inserted.id]',
        ).content.map((block) => block.props.id),
    ).not.toEqual(
        requiredFixture(initial.content[source.id], 'initial.content[source.id]').content.map(
            (block) => block.props.id,
        ),
    );
});

it('preserves lessons and saved data when template storage is corrupt or unavailable', async () => {
    localStorage.setItem(CUSTOM_TEMPLATE_KEY, 'invalid stored data');
    const state = editor();
    const original = state.raw();
    fireEvent.click(screen.getByRole('button', { name: 'Templates' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save current slide as template…' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save template' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not save the template');
    expect(localStorage.getItem(CUSTOM_TEMPLATE_KEY)).toBe('invalid stored data');
    expect(state.raw()).toBe(original);
});

it('rejects malformed template versions and strips lesson-specific simulator actions on instantiation', () => {
    expect(() => readCustomTemplates('{"version":2,"templates":[]}')).toThrow();
    const document = createSlideDocument();
    const slide = document.lesson.slides[0];
    if (!slide) throw new Error('Missing slide');
    const template = {
        id: '11111111-1111-4111-8111-111111111111',
        name: 'Portable',
        slide: {
            ...slide,
            events: [
                {
                    id: 'event',
                    atMs: 1000,
                    command: 'navigate' as const,
                    destination: { app: 'home' as const, screen: 'home' },
                },
            ],
        },
        content: requiredFixture(document.content[slide.id], 'custom template content'),
    };
    const first = instantiateCustomTemplate(template);
    const second = instantiateCustomTemplate(template);
    expect(first.slide.events).toEqual([]);
    expect(first.slide.id).not.toBe(second.slide.id);
    expect(first.content.content[0]?.props.id).not.toBe(second.content.content[0]?.props.id);
    expect(lessonQualityIssues(document)).toEqual([]);
});

it('checks heading order in nested reading order, including Markdown and explicit level overrides', () => {
    const initial = createSlideDocument();
    const slide = initial.lesson.slides[0];
    if (!slide) throw new Error('Missing slide');
    requiredFixture(initial.content[slide.id], 'initial.content[slide.id]').content = [
        { type: 'Heading', props: { id: 'detail', parentId: 'col', text: 'Detail', level: 4 } },
        { type: 'Heading', props: { id: 'intro', text: '###### Rendered H2', level: 2 } },
        { type: 'Row', props: { id: 'row', gap: 3, alignment: 'start' } },
        { type: 'Column', props: { id: 'col', parentId: 'row', width: 12, mobileWidth: 12 } },
        {
            type: 'Paragraph',
            props: {
                id: 'markdown',
                text: '## Next section\n\n<h4>Skipped subsection</h4>\n\n```html\n<h6>Code is not a heading</h6>\n```',
            },
        },
    ];
    const issues = lessonQualityIssues(initial).filter((issue) =>
        issue.title.includes('Heading order'),
    );
    expect(issues).toEqual([
        expect.objectContaining({
            blockId: 'detail',
            field: 'Heading level',
            message: expect.stringContaining('Heading 4 follows Heading 2'),
        }),
        expect.objectContaining({ blockId: 'markdown', field: 'Text' }),
    ]);
});

it('checks every slide independently and flags empty headings, unnamed links, unreachable links and undescribed rich-text images', () => {
    const initial = createSlideDocument();
    const slide = initial.lesson.slides[0];
    if (!slide) throw new Error('Missing slide');
    requiredFixture(initial.content[slide.id], 'initial.content[slide.id]').content = [
        {
            type: 'Heading',
            props: { id: 'first', text: '![Course overview](/cover.png)', level: 2 },
        },
    ];
    const second = { ...slide, id: 'a11y-second' };
    initial.lesson.slides.push(second);
    initial.content[second.id] = {
        root: {
            props: {
                ...requiredFixture(initial.content[slide.id], 'initial.content[slide.id]').root
                    .props,
                title: 'Second',
            },
        },
        content: [
            { type: 'Heading', props: { id: 'high', text: '#### Deep heading' } },
            { type: 'Heading', props: { id: 'empty', text: ' ' } },
            {
                type: 'Paragraph',
                props: {
                    id: 'bad',
                    text: '<a href="/guide"></a> <a>Missing destination</a> [Placeholder](#)\n\n![](/decorative.png)',
                },
            },
            {
                type: 'Callout',
                props: {
                    id: 'good',
                    text: '[Read the guide](/guide) [![Guide cover](/cover.png)](/guide)\n\n![A described illustration](/image.png)',
                    showAfterSeconds: 2,
                    hideAfterSeconds: 6,
                },
            },
        ],
    };
    const before = JSON.stringify(initial);
    const issues = lessonQualityIssues(initial);
    expect(issues).toContainEqual(
        expect.objectContaining({
            slideId: second.id,
            blockId: 'high',
            title: 'Accessibility · Heading order',
        }),
    );
    expect(issues).toContainEqual(
        expect.objectContaining({
            blockId: 'empty',
            title: 'Accessibility · Empty heading',
            field: 'Text',
        }),
    );
    expect(issues.filter((issue) => issue.blockId === 'bad').map((issue) => issue.title)).toEqual(
        expect.arrayContaining([
            'Accessibility · Link name',
            'Accessibility · Keyboard link',
            'Accessibility · Image description',
        ]),
    );
    expect(issues.filter((issue) => issue.blockId === 'good')).toHaveLength(0);
    expect(JSON.stringify(initial)).toBe(before);
});

it('focuses heading-level accessibility corrections and renders the corrected level in learner preview', async () => {
    const initial = createSlideDocument();
    const slide = initial.lesson.slides[0];
    if (!slide) throw new Error('Missing slide');
    requiredFixture(initial.content[slide.id], 'initial.content[slide.id]').content = [
        { type: 'Heading', props: { id: 'intro', text: 'Introduction', level: 2 } },
        { type: 'Heading', props: { id: 'skip', text: 'Details', level: 4 } },
    ];
    editor(initial);
    const issues = screen.getByLabelText('Issues');
    fireEvent.click(within(issues).getByRole('button', { name: /Accessibility · Heading order/ }));
    const level = await screen.findByRole('combobox', { name: 'Heading level' });
    await waitFor(() => expect(level).toHaveFocus());
    fireEvent.change(level, { target: { value: '3' } });
    expect(
        within(issues).queryByRole('button', { name: /Accessibility · Heading order/ }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    expect(
        within(screen.getByRole('group', { name: 'Slide canvas' })).getByRole('heading', {
            name: 'Details',
            level: 3,
        }),
    ).toBeInTheDocument();
});

it('focuses rich-text accessibility corrections and preserves valid keyboard-focusable learner links', async () => {
    const initial = createSlideDocument();
    const slide = initial.lesson.slides[0];
    if (!slide) throw new Error('Missing slide');
    requiredFixture(initial.content[slide.id], 'initial.content[slide.id]').content = [
        { type: 'Paragraph', props: { id: 'links', text: '<a>Read the guide</a>' } },
    ];
    editor(initial);
    const issues = screen.getByLabelText('Issues');
    fireEvent.click(within(issues).getByRole('button', { name: /Accessibility · Keyboard link/ }));
    const text = await screen.findByLabelText('Edit paragraph on canvas');
    await waitFor(() => expect(text).toHaveFocus());
    fireEvent.change(text, { target: { value: '[Read the guide](/guide)' } });
    expect(
        within(issues).queryByRole('button', { name: /Accessibility · Keyboard link/ }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    const link = within(screen.getByRole('group', { name: 'Slide canvas' })).getByRole('link', {
        name: 'Read the guide',
    });
    expect(link).toHaveAttribute('href', '/guide');
    expect(link.tabIndex).toBe(0);
    link.focus();
    expect(link).toHaveFocus();
});

it('uses one timeline for playback and callout bounds without changing timing while scrubbing', () => {
    const state = editor();
    const timeline = screen.getByRole('region', { name: 'Callout timeline' });
    expect(screen.getAllByRole('slider', { name: 'Slide time' })).toHaveLength(1);
    expect(within(timeline).getByRole('slider', { name: 'Slide time' })).toBeInTheDocument();
    expect(timeline.querySelectorAll('.lesson-time-track')).toHaveLength(1);
    const before = state.raw();
    fireEvent.change(within(timeline).getByRole('slider', { name: 'Slide time' }), {
        target: { value: '7000' },
    });
    expect(screen.getByRole('slider', { name: 'Slide time' })).toHaveValue('7000');
    expect(state.raw()).toBe(before);
    fireEvent.change(within(timeline).getByRole('slider', { name: 'Callout 1 show time' }), {
        target: { value: '5' },
    });
    expect(screen.getByRole('slider', { name: 'Slide time' })).toHaveValue('7000');
});

it('switches callout bounds on the shared timeline without changing other callouts', () => {
    const initial = createSlideDocument();
    const slide = initial.lesson.slides[0];
    if (!slide) throw new Error('Missing slide');
    requiredFixture(initial.content[slide.id], 'initial.content[slide.id]').content.push({
        type: 'Callout',
        props: {
            id: 'second-window',
            text: 'Second callout',
            showAfterSeconds: 1,
            hideAfterSeconds: 5,
        },
    });
    const state = editor(initial);
    fireEvent.change(screen.getByRole('combobox', { name: 'Callout timing selection' }), {
        target: { value: 'second-window' },
    });
    expect(screen.queryByRole('slider', { name: 'Callout 1 show time' })).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('slider', { name: 'Callout 2 hide time' }), {
        target: { value: '8' },
    });
    const callouts = requiredFixture(
        state.document().content[slide.id],
        'state\n        .document()\n        .content[slide.id]',
    ).content.filter((block) => block.type === 'Callout');
    expect(callouts.map((block) => block.props.hideAfterSeconds)).toEqual([13, 8]);
    expect(screen.getAllByRole('slider', { name: 'Slide time' })).toHaveLength(1);
    expect(document.querySelectorAll('.lesson-time-track')).toHaveLength(1);
});

it('toggles narration mute, restores the previous volume, and updates the speaker icon and accessible state', () => {
    editor();
    const volume = screen.getByRole('slider', { name: 'Narration volume' });
    fireEvent.change(volume, { target: { value: '0.35' } });
    const mute = screen.getByRole('button', { name: 'Mute narration' });
    expect(mute.querySelector('i')).toHaveClass('bi-volume-down-fill');
    fireEvent.click(mute);
    const unmute = screen.getByRole('button', { name: 'Unmute narration' });
    expect(unmute).toHaveAttribute('aria-pressed', 'true');
    expect(unmute.querySelector('i')).toHaveClass('bi-volume-mute-fill');
    expect(volume).toHaveValue('0');
    fireEvent.click(unmute);
    expect(volume).toHaveValue('0.35');
    expect(screen.getByRole('button', { name: 'Mute narration' })).toHaveAttribute(
        'aria-pressed',
        'false',
    );
    fireEvent.change(volume, { target: { value: '0.8' } });
    fireEvent.change(volume, { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Unmute narration' }));
    expect(volume).toHaveValue('0.8');
    expect(screen.getByRole('button', { name: 'Mute narration' }).querySelector('i')).toHaveClass(
        'bi-volume-up-fill',
    );
});

it('positions the playback line at the track edges and centre', () => {
    editor();
    const time = screen.getByRole('slider', { name: 'Slide time' });
    const cursor = document.querySelector<HTMLElement>('.lesson-time-cursor');
    if (!cursor) throw new Error('Missing playback line');
    expect(cursor.style.left).toBe('0%');
    fireEvent.change(time, { target: { value: '8000' } });
    expect(cursor.style.left).toBe('50%');
    fireEvent.change(time, { target: { value: '16000' } });
    expect(cursor.style.left).toBe('100%');
});
