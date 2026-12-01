import { imageSource } from '@signalsafe/content-editor-react/ContentImage';
import { useState } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LessonSlides } from '../../src/lessons/editor/LessonSlides.js';
import { createSlideDocument } from '../../src/lessons/editor/slideDocument.js';
import { createSlideTemplate } from '../../src/lessons/editor/slideTemplates.js';
import { finishModalExit } from '../modalTransitions.js';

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
vi.mock('../../src/lessons/editor/SlideSimulator.js', () => ({ SlideSimulator: () => null }));

function editor(initial = createSlideDocument()) {
    let current = initial;
    function Editor() {
        const [document, setDocument] = useState(initial);
        return (
            <LessonSlides
                document={document}
                onChange={(next) => {
                    current = next;
                    setDocument(next);
                }}
            />
        );
    }
    render(<Editor />);
    return { initial, document: () => current };
}
function pickerChoice(name: string): HTMLElement {
    const dialog = screen.getByRole('dialog', { name: 'Add element' });
    const item = within(dialog).getByRole('button', { name, hidden: true });
    const tabId = item.closest('[role="tabpanel"]')?.getAttribute('aria-labelledby');
    const tab = tabId ? document.getElementById(tabId) : null;
    if (!tab || !dialog.contains(tab)) throw new Error(`Missing picker category for ${name}`);
    fireEvent.click(tab);
    return within(dialog).getByRole('button', { name });
}
async function choose(name: string) {
    fireEvent.click(screen.getByRole('button', { name: 'Add element' }));
    const dialog = screen.getByRole('dialog');
    const choice = pickerChoice(name);
    await act(async () => {
        fireEvent.click(choice);
    });
    await finishModalExit(dialog);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
}

describe('lesson component picker', () => {
    it.each(['Heading', 'Paragraph', 'Callout', 'Image'] as const)(
        'adds and selects one %s in the current slide',
        async (type) => {
            const state = editor();
            await choose(type);
            const slide = Object.values(state.document().content)[0];
            expect(slide?.content).toHaveLength(4);
            expect(slide?.content.at(-1)?.type).toBe(type);
            expect(
                within(screen.getByRole('complementary', { name: 'Slide inspector' })).getByText(
                    type,
                    {
                        exact: true,
                    },
                ),
            ).toBeInTheDocument();
            expect(screen.queryByRole('button', { name: 'Add heading' })).not.toBeInTheDocument();
        },
    );
    it('finds choices in their category tabs and cancels without changing the document', async () => {
        const state = editor();
        fireEvent.click(screen.getByRole('button', { name: 'Add element' }));
        const dialog = screen.getByRole('dialog', { name: 'Add element' });
        for (const name of ['Heading', 'Paragraph', 'Callout', 'Image', 'Simulator'])
            expect(pickerChoice(name)).toBeVisible();
        fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        expect(state.document()).toEqual(state.initial);
    });
    it('enables and selects the existing simulator without duplicating content', async () => {
        const state = editor();
        await choose('Simulator');
        await choose('Simulator');
        const slide = Object.values(state.document().content)[0];
        expect(slide?.content).toHaveLength(3);
        expect(slide?.root.props.simulator.visible).toBe(true);
        expect(screen.getAllByRole('button', { name: '4. Simulator' })).toHaveLength(1);
        expect(screen.queryByRole('checkbox', { name: 'Show simulator' })).not.toBeInTheDocument();
        expect(screen.getByRole('combobox', { name: 'Simulator size' })).toBeInTheDocument();
    });
});

it('edits simulator layout only through its component and removes it without losing settings', async () => {
    const state = editor();
    const inspector = screen.getByRole('complementary', { name: 'Slide inspector' });
    expect(
        within(inspector).queryByRole('combobox', { name: 'Simulator size' }),
    ).not.toBeInTheDocument();
    await choose('Simulator');
    fireEvent.change(within(inspector).getByRole('combobox', { name: 'Simulator size' }), {
        target: { value: 'large' },
    });
    fireEvent.change(within(inspector).getByRole('combobox', { name: 'Simulator position' }), {
        target: { value: 'left' },
    });
    fireEvent.click(screen.getByRole('button', { name: '01 Slide 1' }));
    expect(
        within(inspector).queryByRole('combobox', { name: 'Simulator size' }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '4. Simulator' }));
    expect(within(inspector).getByRole('combobox', { name: 'Simulator size' })).toHaveValue(
        'large',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Delete block' }));
    expect(screen.queryByRole('button', { name: '4. Simulator' })).not.toBeInTheDocument();
    expect(
        within(inspector).queryByRole('combobox', { name: 'Simulator size' }),
    ).not.toBeInTheDocument();
    expect(Object.values(state.document().content)[0]?.root.props.simulator).toMatchObject({
        visible: false,
        size: 'large',
        position: 'left',
    });
    await choose('Simulator');
    expect(within(inspector).getByRole('combobox', { name: 'Simulator size' })).toHaveValue(
        'large',
    );
    expect(within(inspector).getByRole('combobox', { name: 'Simulator position' })).toHaveValue(
        'left',
    );
});

it('places narration warnings in the left Issues panel rather than the playback footer', () => {
    const document = createSlideDocument('Long narration '.repeat(50));
    const view = render(<LessonSlides document={document} onChange={() => undefined} />);
    const tree = screen.getByRole('complementary', { name: 'Slides tree' });
    const issues = within(tree).getByLabelText('Issues');
    expect(within(issues).getAllByRole('listitem')).toHaveLength(2);
    for (const item of within(issues).getAllByRole('listitem')) {
        const action = within(item).getByRole('button');
        expect(action).toHaveClass('list-group-item-warning', 'list-group-item-action');
        expect(action).not.toHaveClass('btn-link');
    }
    expect(view.container.querySelector('.center-playback-footer')).not.toHaveTextContent(
        'Narration timing',
    );
    view.rerender(
        <LessonSlides
            document={{ ...document, narration: { enabled: false, voice: '' } }}
            onChange={() => undefined}
        />,
    );
    expect(within(issues).getByText('No issues')).toBeInTheDocument();
});

it('adds an empty slide without default components or a simulator', async () => {
    const state = editor();
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Add slide' }));
    });
    const next = state.document().lesson.slides[1];
    expect(next).toBeDefined();
    const content = next && state.document().content[next.id];
    expect(content?.content).toEqual([]);
    expect(content?.root.props.simulator.visible).toBe(false);
    const tree = screen.getByLabelText('Slide content');
    expect(
        within(tree).queryByRole('button', { name: /Heading|Paragraph|Callout|Simulator/ }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add element' })).toBeEnabled();
});

it('keeps reorder grips without redundant slide or content movement buttons', () => {
    editor();
    fireEvent.click(screen.getByRole('button', { name: '2. Paragraph' }));
    expect(screen.queryByRole('button', { name: 'Move block up' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Move block down' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Duplicate component' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Delete block' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Move up' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reorder slide 1' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Move down' })).not.toBeInTheDocument();
});

it('creates a Bootstrap row and column with nested content and editable widths', async () => {
    const state = editor();
    await choose('Row');
    await choose('Column');
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Desktop width (out of 12)' }), {
        target: { value: '8' },
    });
    await choose('Paragraph');
    const slide = Object.values(state.document().content)[0];
    const row = slide?.content.find((block) => block.type === 'Row');
    const column = slide?.content.find((block) => block.type === 'Column');
    const paragraph = slide?.content.at(-1);
    expect(column?.type === 'Column' && column.props.width).toBe(8);
    expect(column?.type === 'Column' && column.props.parentId).toBe(row?.props.id);
    expect(paragraph && 'parentId' in paragraph.props && paragraph.props.parentId).toBe(
        column?.props.id,
    );
    expect(
        document.querySelector('.row.lesson-responsive-row .lesson-layout-column .slide-paragraph'),
    ).toHaveTextContent('Lesson text');
    const renderedColumn = document.querySelector<HTMLElement>('.lesson-layout-column');
    expect(renderedColumn?.style.getPropertyValue('--lesson-column-width-xs')).toBe('100%');
    expect(renderedColumn?.style.getPropertyValue('--lesson-column-width-md')).toBe(
        `${(8 / 12) * 100}%`,
    );
    fireEvent.click(
        within(screen.getByRole('navigation', { name: 'Component selection' })).getByRole(
            'button',
            {
                name: 'Row',
            },
        ),
    );
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Delete block' }));
    });
    expect(Object.values(state.document().content)[0]?.content).toHaveLength(3);
});

it('offers the two-column layout through the Templates menu', async () => {
    editor();
    fireEvent.click(screen.getByRole('button', { name: 'Templates' }));
    const template = await screen.findByRole('menuitem', { name: 'Two column' });
    await act(async () => {
        fireEvent.click(template);
    });
    expect(screen.getByRole('button', { name: /02 Two-column slide/ })).toBeInTheDocument();
});

it('selects canvas content in the existing inspector without mounting Puck sidebars', async () => {
    editor();
    fireEvent.click(await screen.findByText('Slide 1', { selector: 'h2' }));
    expect(screen.getByRole('button', { name: '1. Heading' })).toHaveAttribute(
        'aria-pressed',
        'true',
    );
    expect(screen.queryByRole('textbox', { name: 'Text' })).not.toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Heading level' })).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('button', { name: '1. Heading' }), { key: 'Enter' });
    expect(await screen.findByLabelText('Edit heading on canvas')).toHaveValue('Slide 1');
    expect(screen.queryByText('Publish')).not.toBeInTheDocument();
});

it('persists appearance presets in JSON and renders the selected heading level', async () => {
    const state = editor();
    fireEvent.click(screen.getByRole('button', { name: '1. Heading' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Heading level' }), {
        target: { value: '3' },
    });
    fireEvent.change(screen.getByRole('combobox', { name: 'Text alignment' }), {
        target: { value: 'center' },
    });
    fireEvent.change(screen.getByRole('combobox', { name: 'Spacing after' }), {
        target: { value: 'relaxed' },
    });
    const heading = Object.values(state.document().content)[0]?.content.find(
        (block) => block.type === 'Heading',
    );
    expect(heading?.props).toMatchObject({ level: 3, alignment: 'center', spacing: 'relaxed' });
    expect(await screen.findByText('Slide 1', { selector: 'h3' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '3. Callout' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Callout style' }), {
        target: { value: 'warning' },
    });
    expect(
        Object.values(state.document().content)[0]?.content.find(
            (block) => block.type === 'Callout',
        )?.props,
    ).toMatchObject({ variant: 'warning' });
    expect(document.querySelector('.slide-editor-canvas .alert-warning')).toBeInTheDocument();
});

it('keeps narration in lesson settings and slide controls in the inspector', () => {
    editor();
    const inspector = screen.getByRole('complementary', { name: 'Slide inspector' });
    expect(inspector.querySelectorAll('details details')).toHaveLength(0);
    expect(
        within(inspector).getByRole('spinbutton', { name: 'Duration (seconds)' }),
    ).toBeInTheDocument();
    expect(
        within(inspector).queryByRole('checkbox', { name: 'Narration enabled' }),
    ).not.toBeInTheDocument();
    expect(
        within(inspector).queryByRole('combobox', { name: 'Simulator size' }),
    ).not.toBeInTheDocument();
    expect(
        within(inspector).queryByRole('combobox', { name: 'Simulator position' }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '1. Heading' }));
    expect(
        within(inspector).getByRole('spinbutton', { name: 'Duration (seconds)' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '01 Slide 1' }));
    expect(
        within(inspector).queryByRole('combobox', { name: 'Simulator size' }),
    ).not.toBeInTheDocument();
    expect(
        within(inspector).queryByRole('combobox', { name: 'Simulator position' }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Settings' }));
    const lessonSettings = screen.getByRole('tabpanel', { name: 'Settings' });
    expect(
        within(lessonSettings).getByRole('checkbox', { name: 'Narration enabled' }),
    ).toBeInTheDocument();
    expect(
        within(lessonSettings).getByRole('combobox', { name: 'Narrator voice' }),
    ).toBeInTheDocument();
});

it.each([
    'Introduction',
    'Two column',
    'Comparison',
    'Key takeaway',
    'Image and text',
    'Text and image',
])('adds the %s template without replacing existing work', async (name) => {
    const state = editor();
    fireEvent.click(screen.getByRole('button', { name: 'Templates' }));
    const template = await screen.findByRole('menuitem', { name });
    await act(async () => {
        fireEvent.click(template);
    });
    const next = state.document();
    expect(next.lesson.slides).toHaveLength(2);
    const originalId = state.initial.lesson.slides[0]?.id;
    expect(originalId && next.content[originalId]).toEqual(
        originalId && state.initial.content[originalId],
    );
    const added = next.lesson.slides[1];
    expect(added && next.content[added.id]?.content.length).toBeGreaterThan(1);
    expect(added && next.content[added.id]?.root.props.simulator.visible).toBe(false);
});

it('applies row presets and mobile stacking while preserving nested selection', async () => {
    const state = editor();
    fireEvent.click(screen.getByRole('button', { name: 'Templates' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Two column' }));
    fireEvent.click(screen.getByRole('button', { name: '1. Row' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Column layout' }), {
        target: { value: '1' },
    });
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Spacing' }), {
        target: { value: '4' },
    });
    fireEvent.change(screen.getByRole('combobox', { name: 'Vertical alignment' }), {
        target: { value: 'center' },
    });
    const slideId = state.document().lesson.slides[1]?.id;
    const columns =
        slideId &&
        state.document().content[slideId]?.content.filter((block) => block.type === 'Column');
    expect(columns && columns.map((column) => column.props.width)).toEqual([8, 4]);
    await waitFor(() =>
        expect(
            document.querySelector(
                '.slide-editor-canvas .row.lesson-responsive-row.align-items-center',
            ),
        ).toBeInTheDocument(),
    );
    const renderedRow = document.querySelector<HTMLElement>('.lesson-responsive-row');
    expect(renderedRow?.style.getPropertyValue('--lesson-row-gutter-x-xs')).toBe('1.5rem');
    expect(renderedRow?.style.getPropertyValue('--lesson-row-gutter-y-xs')).toBe('1.5rem');
    fireEvent.click(screen.getByRole('button', { name: '2. Column' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Mobile layout' }), {
        target: { value: 'keep' },
    });
    expect(screen.getByRole('spinbutton', { name: 'Mobile width (out of 12)' })).toHaveValue(8);
    fireEvent.change(screen.getByRole('combobox', { name: 'Mobile layout' }), {
        target: { value: 'stack' },
    });
    expect(screen.getByRole('spinbutton', { name: 'Mobile width (out of 12)' })).toHaveValue(12);
    fireEvent.click(screen.getByRole('button', { name: '3. Heading' }));
    const path = screen.getByRole('navigation', { name: 'Component selection' });
    expect(within(path).getByRole('button', { name: 'Heading' })).toHaveAttribute(
        'aria-current',
        'location',
    );
    expect(screen.getByLabelText('Component location')).toHaveTextContent(
        'Two-column slide / Row / Column / Heading',
    );
    expect(
        screen.getByRole('button', { name: '3. Heading' }).closest('.editor-list-row'),
    ).toHaveClass('selected');
    expect(
        screen.getByRole('button', { name: '2. Column' }).closest('.editor-list-row'),
    ).toHaveClass('selection-ancestor');
    expect(document.querySelectorAll('.slide-editor-canvas [data-selected="true"]')).toHaveLength(
        1,
    );
    fireEvent.click(within(path).getByRole('button', { name: 'Row' }));
    expect(screen.getByRole('combobox', { name: 'Column layout' })).toHaveValue('1');
});

it('edits image fields in serialized JSON and uses identical learner rendering', async () => {
    const state = editor();
    await choose('Image');
    fireEvent.change(screen.getByRole('textbox', { name: 'Image URL' }), {
        target: { value: '/images/lesson.png' },
    });
    fireEvent.blur(screen.getByRole('textbox', { name: 'Image URL' }));
    fireEvent.change(screen.getByRole('textbox', { name: /Alt text/ }), {
        target: { value: 'A message with a suspicious sender' },
    });
    fireEvent.blur(screen.getByRole('textbox', { name: /Alt text/ }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Caption' }), {
        target: { value: 'Check the sender first.' },
    });
    fireEvent.blur(screen.getByRole('textbox', { name: 'Caption' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Image size' }), {
        target: { value: 'medium' },
    });
    fireEvent.change(screen.getByRole('combobox', { name: 'Image alignment' }), {
        target: { value: 'end' },
    });
    const image = Object.values(state.document().content)[0]?.content.find(
        (block) => block.type === 'Image',
    );
    expect(image?.props).toMatchObject({
        src: '/images/lesson.png',
        alt: 'A message with a suspicious sender',
        caption: 'Check the sender first.',
        size: 'medium',
        alignment: 'end',
    });
    await waitFor(() =>
        expect(document.querySelector('.lesson-image')?.outerHTML).toContain(
            'alt="A message with a suspicious sender"',
        ),
    );
    expect(document.querySelector('.lesson-image img')).toHaveAttribute(
        'src',
        '/images/lesson.png',
    );
    expect(document.querySelector('.lesson-image')).toHaveStyle({ width: '50%' });
    await waitFor(() => expect(document.querySelector('.lesson-image')).toHaveClass('ms-auto'));
    const presentation = () => {
        const figure = document.querySelector('.lesson-image');
        if (!figure) throw new Error('Missing image presentation');
        return {
            className: figure.className,
            style: figure.getAttribute('style'),
            content: figure.innerHTML,
        };
    };
    const before = presentation();
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    });
    expect(presentation()).toEqual(before);
    expect(screen.getByRole('img', { name: 'A message with a suspicious sender' })).toHaveAttribute(
        'src',
        '/images/lesson.png',
    );
    expect(screen.getByText('Check the sender first.')).toBeInTheDocument();
});

it.each(['incomplete', 'javascript:alert(1)'])(
    'preserves unfinished image URL %s without loading unsupported sources and handles broken images',
    async (unfinished) => {
        const state = editor();
        await choose('Image');
        const input = screen.getByRole('textbox', { name: 'Image URL' });
        fireEvent.change(input, { target: { value: unfinished } });
        fireEvent.blur(input);
        expect(screen.getByText('Enter an HTTP(S) URL or site-relative path')).toBeInTheDocument();
        expect(Object.values(state.document().content)[0]?.content.at(-1)?.props).toMatchObject({
            src: unfinished,
        });
        expect(document.querySelector('.lesson-image img')).not.toBeInTheDocument();
        fireEvent.change(input, { target: { value: 'https://example.com/image.png' } });
        fireEvent.blur(input);
        expect(
            screen.queryByText('Enter an HTTP(S) URL or site-relative path'),
        ).not.toBeInTheDocument();
        const img = document.querySelector('.lesson-image img');
        if (!img) throw new Error('Missing lesson image');
        fireEvent.error(img);
        expect(screen.getByText('Image could not be loaded')).toBeInTheDocument();
        fireEvent.change(input, { target: { value: '/images/replacement.png' } });
        fireEvent.blur(input);
        expect(document.querySelector('.lesson-image img')).toHaveAttribute(
            'src',
            '/images/replacement.png',
        );
    },
);

it('adds images inside columns and duplicates their content and layout identities', async () => {
    const state = editor();
    await choose('Row');
    await choose('Column');
    await choose('Image');
    fireEvent.change(screen.getByRole('textbox', { name: /Alt text/ }), {
        target: { value: 'A screenshot' },
    });
    fireEvent.blur(screen.getByRole('textbox', { name: /Alt text/ }));
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Duplicate component' }));
    });
    const blocks = Object.values(state.document().content)[0]?.content ?? [];
    const images = blocks.filter((block) => block.type === 'Image');
    expect(images).toHaveLength(2);
    expect(new Set(images.map((block) => block.props.id)).size).toBe(2);
    expect(images[0]?.props.parentId).toBe(images[1]?.props.parentId);
    expect(images[1]?.props.alt).toBe('A screenshot');
    // Parent selection is intentionally hidden; duplicate preserves its tree location.
    expect(screen.queryByRole('combobox', { name: 'Container' })).not.toBeInTheDocument();
});

it.each([
    'javascript:alert(1)',
    'data:image/svg+xml,<svg/>',
    '//example.com/image.png',
    '/\\example.com/image.png',
    'https://user:password@example.com/image.png',
    'https://example.com/a b.png',
    'file:///tmp/image.png',
])('does not render unsupported image source %s', (source) =>
    expect(imageSource(source)).toBeNull(),
);
it.each([
    '/images/lesson.png',
    'https://example.com/image.png',
    'http://localhost:18400/image.png',
])('accepts supported image source %s', (source) => expect(imageSource(source)).toBe(source));

it('keeps timeline controls on the simulator and authors exact navigation or cursor actions', async () => {
    const state = editor();
    expect(screen.queryByRole('button', { name: 'Add event' })).not.toBeInTheDocument();
    await choose('Simulator');
    fireEvent.click(screen.getByRole('button', { name: 'Add event' }));
    const action = screen.getByRole('combobox', { name: 'Event 1 action' });
    expect(action).toHaveValue('navigate');
    expect(state.document().version).toBe(3);
    expect(state.document().lesson.format).toBe('deliveryplus-slides-v3');
    expect(state.document().lesson.slides[0]?.events[0]).toEqual({
        id: expect.any(String),
        atMs: 0,
        command: 'navigate',
        destination: { app: 'home', screen: 'home' },
    });
    expect(within(action).getByRole('option', { name: 'Navigate simulator' })).toBeEnabled();
    expect(within(action).getByRole('option', { name: 'Move cursor' })).toBeEnabled();
    for (const name of ['home', 'messages', 'conversation', 'email', 'browser', 'reveal', 'hide'])
        expect(within(action).queryByRole('option', { name })).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Event 1 time' }), {
        target: { value: '2' },
    });
    expect(state.document().lesson.slides[0]?.events[0]?.atMs).toBe(2000);
    fireEvent.change(action, { target: { value: 'cursor' } });
    expect(state.document().lesson.slides[0]?.events[0]).toMatchObject({
        atMs: 2000,
        command: 'cursor',
        durationMs: 1000,
        click: true,
    });
    expect(state.document().lesson.slides[0]?.events[0]).not.toHaveProperty('destination');
    fireEvent.change(action, { target: { value: 'navigate' } });
    expect(state.document().lesson.slides[0]?.events[0]).toEqual({
        id: expect.any(String),
        atMs: 2000,
        command: 'navigate',
        destination: { app: 'home', screen: 'home' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Remove event 1' }));
    expect(state.document().lesson.slides[0]?.events).toEqual([]);
});

it('keeps the virtual simulator in the breadcrumb and resets selection through its slide or another slide', async () => {
    const title =
        'First slide with a long title that should keep the selected Simulator in the same breadcrumb trail';
    const initial = createSlideDocument('', title, [
        { name: title, description: '' },
        { name: 'Second slide', description: '' },
    ]);
    for (const slide of initial.lesson.slides) {
        const content = initial.content[slide.id];
        if (!content) throw new Error('Expected the created slide content');
        content.root.props.simulator.visible = true;
    }
    const before = structuredClone(initial);
    const state = editor(initial);
    const path = () => screen.getByRole('navigation', { name: 'Component selection' });
    const expectCurrent = (name: string) => {
        const current = within(path()).getAllByRole('button', { current: 'location' });
        expect(current).toHaveLength(1);
        expect(current[0]).toHaveAccessibleName(name);
    };
    fireEvent.click(screen.getByRole('button', { name: '4. Simulator' }));
    expectCurrent('Simulator');
    const simulator = within(path()).getByRole('button', { name: 'Simulator' });
    expect(within(path()).getByRole('button', { name: title })).not.toHaveAttribute('aria-current');
    expect(path().closest('footer')).toHaveClass('editor-page-statusbar');
    expect(screen.getByRole('button', { name: '4. Simulator' })).toHaveAttribute(
        'aria-pressed',
        'true',
    );
    expect(screen.getByRole('combobox', { name: 'Simulator size' })).toBeInTheDocument();
    fireEvent.click(simulator);
    expectCurrent('Simulator');
    expect(screen.getByRole('combobox', { name: 'Simulator size' })).toBeInTheDocument();
    fireEvent.click(within(path()).getByRole('button', { name: title }));
    expectCurrent(title);
    expect(within(path()).queryByRole('button', { name: 'Simulator' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '4. Simulator' })).toHaveAttribute(
        'aria-pressed',
        'false',
    );
    expect(screen.queryByRole('combobox', { name: 'Simulator size' })).not.toBeInTheDocument();
    expect(screen.getByRole('spinbutton', { name: 'Duration (seconds)' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '4. Simulator' }));
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: '02 Second slide' }));
    });
    expectCurrent('Second slide');
    expect(within(path()).queryByRole('button', { name: 'Simulator' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '4. Simulator' })).toHaveAttribute(
        'aria-pressed',
        'false',
    );
    expect(screen.queryByRole('combobox', { name: 'Simulator size' })).not.toBeInTheDocument();
    expect(state.document()).toEqual(before);
});

it('uses actual nested ancestry for breadcrumb navigation and resets it when changing slides', async () => {
    const initial = createSlideDocument('', 'Nested slide', [
        { name: 'Nested slide', description: '' },
        { name: 'Other slide', description: '' },
    ]);
    const first = initial.lesson.slides[0];
    if (!first) throw new Error('Missing nested selection slide');
    const data = createSlideTemplate('two-column');
    data.root.props.title = first.title;
    data.content.push(
        { type: 'Row', props: { id: 'second-row', gap: 1, alignment: 'start' } },
        {
            type: 'Column',
            props: { id: 'second-column', parentId: 'second-row', width: 4, mobileWidth: 12 },
        },
        {
            type: 'Paragraph',
            props: {
                id: 'nested-paragraph',
                parentId: 'second-column',
                text: 'Nested selection text',
            },
        },
    );
    initial.content[first.id] = data;
    const before = structuredClone(initial);
    const state = editor(initial);
    const path = () => screen.getByRole('navigation', { name: 'Component selection' });
    const expectCurrent = (name: string) => {
        const current = within(path()).getAllByRole('button', { current: 'location' });
        expect(current).toHaveLength(1);
        expect(current[0]).toHaveAccessibleName(name);
    };
    fireEvent.click(screen.getByRole('button', { name: '8. Paragraph' }));
    expectCurrent('Paragraph');
    const row = within(path()).getByRole('button', { name: 'Row' });
    const column = within(path()).getByRole('button', { name: 'Column' });
    const paragraph = within(path()).getByRole('button', { name: 'Paragraph' });
    expect(row.compareDocumentPosition(column) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
    expect(column.compareDocumentPosition(paragraph) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(
        0,
    );
    expect(within(path()).queryByRole('button', { name: 'Row 1' })).not.toBeInTheDocument();
    expect(within(path()).queryByRole('button', { name: 'Column 2' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '8. Paragraph' })).toHaveAttribute(
        'aria-pressed',
        'true',
    );
    fireEvent.click(column);
    expectCurrent('Column');
    expect(screen.getByRole('spinbutton', { name: 'Desktop width (out of 12)' })).toHaveValue(4);
    expect(screen.getByRole('button', { name: '7. Column' })).toHaveAttribute(
        'aria-pressed',
        'true',
    );
    expect(screen.getByRole('button', { name: '8. Paragraph' })).toHaveAttribute(
        'aria-pressed',
        'false',
    );
    fireEvent.click(within(path()).getByRole('button', { name: 'Row' }));
    expectCurrent('Row');
    expect(screen.getByRole('spinbutton', { name: 'Spacing' })).toHaveValue(1);
    expect(screen.getByRole('button', { name: '6. Row' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(within(path()).getByRole('button', { name: 'Nested slide' }));
    expectCurrent('Nested slide');
    expect(within(path()).queryByRole('button', { name: 'Row' })).not.toBeInTheDocument();
    expect(screen.getByRole('spinbutton', { name: 'Duration (seconds)' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '8. Paragraph' }));
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: '02 Other slide' }));
    });
    expectCurrent('Other slide');
    expect(within(path()).queryByRole('button', { name: 'Paragraph' })).not.toBeInTheDocument();
    expect(
        within(path()).queryByRole('button', { name: /^(Row|Column)( \d+)?$/ }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '1. Heading' })).toHaveAttribute(
        'aria-pressed',
        'false',
    );
    expect(state.document()).toEqual(before);
});
