import { requiredFixture } from './requiredFixture.js';
import { finishModalExit } from '../modalTransitions.js';
import { createBootstrapFamily } from '@signalsafe/content-editor-react/bootstrapFamilies';
import { pickerButton } from './pickerTesting.js';
import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { LessonSlidePreview } from '../../src/lessons/editor/PuckSlideEditor.js';
import {
    createBootstrapBlock,
    BOOTSTRAP_BLOCK_TYPES,
    type BootstrapBlockType,
} from '@signalsafe/content-editor-react/bootstrapRegistry';
import type { PuckSlideContentInput } from '@signalsafe/learning-core/content/lessonContracts/types';
import { LessonDocumentEditor } from '../../src/lessons/editor/LessonDocumentEditor.js';
import {
    createSlideDocument,
    slideDocumentSchema,
    validateSlideContent,
} from '../../src/lessons/editor/slideDocument.js';
vi.hoisted(() => {
    vi.stubGlobal(
        'ResizeObserver',
        class {
            observe() {}
            unobserve() {}
            disconnect() {}
        },
    );
});
vi.mock('../../src/lessons/editor/SlideSimulator.js', () => ({ SlideSimulator: () => null }));
vi.mock('@signalsafe/content-editor-react/MarkdownEditor', () => ({
    MarkdownEditor: ({
        label,
        markdown,
        onChange,
        onHtmlChange,
    }: {
        label: string;
        markdown: string;
        onChange: (value: string) => void;
        onHtmlChange?: (value: string) => void;
    }) => (
        <textarea
            aria-label={label}
            value={markdown}
            onChange={(event) => {
                onChange(event.currentTarget.value);
                onHtmlChange?.(event.currentTarget.value);
            }}
        />
    ),
}));
afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});
function mountEditableDocument(initial: ReturnType<typeof createSlideDocument>) {
    let current = JSON.stringify(slideDocumentSchema.parse(initial));
    function Editor() {
        const [text, setText] = useState(current);
        return (
            <LessonDocumentEditor
                text={text}
                onChange={(next) => {
                    current = next;
                    setText(next);
                }}
                properties={<p>Lesson metadata</p>}
            />
        );
    }
    render(<Editor />);
    return () => current;
}
function emptyDocument() {
    const initial = createSlideDocument();
    for (const content of Object.values(initial.content)) content.content = [];
    return initial;
}
it('inserts a Bootstrap table with its default cells and valid saved relationships', async () => {
    const current = mountEditableDocument(emptyDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Add element' }));
    const dialog = screen.getByRole('dialog', { name: 'Add element' });
    fireEvent.click(pickerButton('Table'));
    await finishModalExit(dialog);
    await waitFor(() =>
        expect(
            screen.queryByRole('dialog', { name: 'Add element', hidden: true }),
        ).not.toBeInTheDocument(),
    );
    const document = slideDocumentSchema.parse(JSON.parse(current()));
    expect(document.version).toBe(3);
    const blocks = Object.values(document.content).flatMap((slide) => slide.content);
    expect(blocks.filter((block) => block.type === 'Table')).toHaveLength(1);
    expect(blocks.filter((block) => block.type === 'TableHeader')).toHaveLength(2);
    expect(blocks.filter((block) => block.type === 'TableCell')).toHaveLength(2);
    expect(blocks.some((block) => block.type === 'Text')).toBe(true);
});
it('edits nested table text with HTML storage and valid saved relationships', async () => {
    const initial = emptyDocument();
    const [content] = Object.values(initial.content);
    if (!content) throw new Error('Missing slide content');
    content.content = createBootstrapFamily('Table', undefined, () => {
        throw new Error('Table fixtures do not create images');
    }).additions;
    const current = mountEditableDocument(initial);
    const blocks = content.content;
    const text = blocks.find((block) => block.type === 'Text');
    if (!text) throw new Error('Missing nested table text');
    const textIndex = blocks.findIndex((block) => block.props.id === text.props.id);
    fireEvent.click(screen.getByRole('button', { name: `${textIndex + 1}. Text` }));
    const inspector = await screen.findByRole('region', { name: 'Text properties' });
    expect(within(inspector).queryByRole('textbox', { name: 'Text' })).toBeNull();
    fireEvent.doubleClick(
        requiredFixture(
            within(screen.getByLabelText('Slide canvas')).getAllByText('Text')[0],
            'text component',
        ),
    );
    const input = await screen.findByRole('textbox', { name: 'Edit text on canvas' });
    fireEvent.change(input, { target: { value: '<strong>Edited cell</strong>' } });
    await waitFor(() => expect(current()).toContain('Edited cell'));
    fireEvent.keyDown(input, { key: 'Escape' });
    await waitFor(() =>
        expect(
            within(screen.getByLabelText('Slide canvas')).getByText('Edited cell'),
        ).toBeVisible(),
    );
    const edited = Object.values(slideDocumentSchema.parse(JSON.parse(current())).content)
        .flatMap((slide) => slide.content)
        .find((block) => block.props.id === text.props.id);
    expect(edited?.type).toBe('Text');
    if (edited?.type === 'Text') {
        expect(edited.props.text).toBe('<strong>Edited cell</strong>');
        expect(edited.props.format).toBe('html');
        expect(edited.props.parentId).toBe(text.props.parentId);
    }
});

it('inserts a Bootstrap card with its default nested content', async () => {
    let saved = JSON.stringify(createSlideDocument());
    function Editor() {
        const [text, setText] = useState(saved);
        return (
            <LessonDocumentEditor
                text={text}
                onChange={(next) => {
                    saved = next;
                    setText(next);
                }}
                properties={<p>Lesson metadata</p>}
            />
        );
    }
    render(<Editor />);
    fireEvent.click(screen.getByRole('button', { name: 'Add element' }));
    fireEvent.click(pickerButton('Card'));
    await waitFor(() => expect(saved).toContain('CardBody'));
    const blocks = Object.values(slideDocumentSchema.parse(JSON.parse(saved)).content).flatMap(
        (slide) => slide.content,
    );
    expect(blocks.some((block) => block.type === 'CardTitle')).toBe(true);
    expect(
        screen.getByRole('group', { name: 'Slide canvas' }).querySelector('.card .card-title'),
    ).not.toBeNull();
});

it('previews every Bootstrap and legacy family with native table/list structure and semantic headings', async () => {
    const errors = vi.spyOn(console, 'error');
    const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
    const data: PuckSlideContentInput = {
        root: {
            props: {
                title: 'All component families',
                simulator: { visible: false, size: 'medium', position: 'right' },
            },
        },
        content: [],
    };
    let next = 0;
    const inlineParents = new Set<string>();
    function add(type: BootstrapBlockType, parentId?: string) {
        const block = createBootstrapBlock(type, `preview-${++next}`, parentId);
        if (block.type === 'Text' && parentId && inlineParents.has(parentId))
            block.props.element = 'span';
        data.content.push(block);
        if (type === 'Cite') inlineParents.add(block.props.id);
        return block.props.id;
    }
    const container = add('Container');
    add('Text', container);
    const figure = add('Figure', container);
    const caption = add('Figcaption', figure);
    add('Text', caption);
    const quote = add('Blockquote', container);
    add('Text', quote);
    add('Text', add('Cite', quote));
    const table = add('Table', container);
    add('Text', add('TableCaption', table));
    for (const section of ['TableHead', 'TableBody', 'TableFoot'] as const) {
        const row = add('TableRow', add(section, table));
        add('Text', add('TableHeader', row));
        add('Text', add('TableCell', row));
    }
    const stack = add('Stack', container);
    add('Divider', stack);
    add('Text', add('Alert', stack));
    add('Text', add('ContentListItem', add('ContentList', stack)));
    const definitions = add('DescriptionList', stack);
    add('Text', add('DescriptionTerm', definitions));
    add('Text', add('DescriptionDetails', definitions));
    const list = add('ListGroup', container);
    const item = add('ListGroupItem', list);
    add('Badge', item);
    add('Indicator', item);
    const card = add('Card', add('CardGroup', container));
    const header = add('CardHeader', card);
    add('Text', header);
    const body = add('CardBody', card);
    add('CardTitle', body);
    add('CardSubtitle', body);
    add('CardText', body);
    add('CardLink', body);
    add('Text', add('CardFooter', card));
    add('CardImage', card);
    add('Text', add('CardImageOverlay', card));
    add('Group', container);
    add('Ratio', container);
    const accordion = add('Accordion', container);
    add('Text', add('AccordionItem', accordion));
    const tabs = add('Tabs', container);
    add('Text', add('Tab', tabs));
    add('Button', add('ButtonGroup', container));
    const reveal = add('Reveal', container);
    add('Tooltip', container);
    add('Popover', container);
    add('Text', add('CarouselItem', add('Carousel', container)));
    add('Progress', container);
    const modal = add('Modal', container);
    const offcanvas = add('Offcanvas', container);
    const dropdown = add('Dropdown', container);
    add('DropdownItem', dropdown);
    add('Toast', container);
    add('PracticeInput', container);
    add('PracticeSelect', container);
    add('PracticeCheck', container);
    add('PracticeRange', container);
    add('BreadcrumbItem', add('Breadcrumb', container));
    add('Video', container);
    add('Audio', container);
    add('Embed', container);
    for (const block of data.content) {
        if (block.type === 'Reveal') block.props.defaultOpen = true;
        if (block.type === 'Carousel') block.props.fade = true;
        if (block.type === 'Modal') block.props.title = 'Example modal';
        if (block.type === 'Offcanvas') block.props.title = 'Example drawer';
        if (block.type === 'PracticeInput') block.props.label = 'Practice answer';
        if (block.type === 'PracticeSelect') block.props.label = 'Practice choice';
        if (block.type === 'PracticeCheck') block.props.label = 'Practice confirmation';
        if (block.type === 'PracticeRange') block.props.label = 'Practice confidence';
        if (block.type === 'Embed') block.props.title = 'Embedded example';
    }
    const modalTrigger = createBootstrapBlock('Button', `preview-${++next}`, container);
    if (modalTrigger.type === 'Button') {
        modalTrigger.props.text = 'Open example modal';
        modalTrigger.props.action = 'show';
        modalTrigger.props.targetId = modal;
    }
    const drawerTrigger = createBootstrapBlock('Button', `preview-${++next}`, container);
    if (drawerTrigger.type === 'Button') {
        drawerTrigger.props.text = 'Open example drawer';
        drawerTrigger.props.action = 'show';
        drawerTrigger.props.targetId = offcanvas;
    }
    data.content.push(modalTrigger, drawerTrigger);
    data.content.push(
        {
            type: 'Heading',
            props: { id: 'legacy-heading', text: 'Legacy semantic heading', level: 3 },
        },
        { type: 'Paragraph', props: { id: 'legacy-paragraph', text: 'Legacy paragraph' } },
        {
            type: 'Callout',
            props: {
                id: 'legacy-callout',
                text: 'Timed callout',
                showAfterSeconds: 0,
                hideAfterSeconds: 10,
            },
        },
        {
            type: 'Image',
            props: {
                id: 'legacy-image',
                src: '/lesson.png',
                alt: 'Legacy illustration',
                caption: '',
                size: 'full',
                alignment: 'center',
            },
        },
        { type: 'Row', props: { id: 'legacy-row', gap: 3, alignment: 'start' } },
        {
            type: 'Column',
            props: { id: 'legacy-column', parentId: 'legacy-row', width: 6, mobileWidth: 12 },
        },
        {
            type: 'Paragraph',
            props: { id: 'legacy-nested', parentId: 'legacy-column', text: 'Legacy nested column' },
        },
    );
    const originalTypes = data.content
        .filter(
            (block) =>
                block.type !== 'Heading' &&
                block.type !== 'Paragraph' &&
                block.type !== 'Callout' &&
                block.type !== 'Image' &&
                block.type !== 'Row' &&
                block.type !== 'Column',
        )
        .map((block) => block.type);
    const validation = validateSlideContent(data);
    if (!validation.success) throw new Error(JSON.stringify(validation.error.issues));
    const view = render(<LessonSlidePreview data={data} timeMs={1000} simulator={null} />);
    const renderedTable = view.container.querySelector('table');
    expect(renderedTable).not.toBeNull();
    expect(Array.from(renderedTable?.children ?? [], (child) => child.tagName)).toEqual([
        'CAPTION',
        'THEAD',
        'TBODY',
        'TFOOT',
    ]);
    for (const section of ['thead', 'tbody', 'tfoot']) {
        const node = renderedTable?.querySelector(section);
        expect(Array.from(node?.children ?? [], (child) => child.tagName)).toEqual(['TR']);
        expect(
            Array.from(node?.firstElementChild?.children ?? [], (child) => child.tagName),
        ).toEqual(['TH', 'TD']);
    }
    expect(renderedTable?.querySelector('div')).toBeNull();
    expect(view.container.querySelector('ul.list-group > li.list-group-item')).not.toBeNull();
    expect(
        screen.getByRole('heading', { level: 3, name: 'Legacy semantic heading' }),
    ).toBeVisible();
    expect(screen.getByRole('heading', { level: 5, name: 'Card title' })).toBeVisible();
    expect(screen.getByRole('heading', { level: 6, name: 'Card subtitle' })).toBeVisible();
    expect(screen.getByText('Legacy nested column')).toBeVisible();
    expect(view.container.querySelector('.card-group > .card > .card-body')).not.toBeNull();
    expect(view.container.querySelector('.accordion .accordion-item')).not.toBeNull();
    expect(screen.getByRole('tablist')).toBeInTheDocument();
    expect(screen.getByRole('tabpanel')).toBeInTheDocument();
    expect(view.container.querySelector('.carousel-fade .carousel-item.active')).not.toBeNull();
    expect(view.container.querySelector('.ratio')).not.toBeNull();
    expect(view.container.querySelector(`[data-block-id="${reveal}"]`)).toBeVisible();
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.getByLabelText('Practice answer')).toBeInTheDocument();
    expect(screen.getByLabelText('Practice choice')).toBeInTheDocument();
    expect(screen.getByLabelText('Practice confirmation')).toBeInTheDocument();
    expect(screen.getByLabelText('Practice confidence')).toBeInTheDocument();
    expect(view.container.querySelector('video')).not.toBeNull();
    expect(view.container.querySelector('audio')).not.toBeNull();
    expect(pause.mock.contexts).toEqual([
        view.container.querySelector('video'),
        view.container.querySelector('audio'),
    ]);
    expect(screen.getByTitle('Embedded example')).toBeInTheDocument();
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Options' }));
    });
    expect(view.container.querySelector('.dropdown-menu.show')).not.toBeNull();
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Options' }));
    });
    fireEvent.click(screen.getByRole('button', { name: 'Open example modal' }));
    const modalDialog = screen.getByRole('dialog', { name: 'Example modal' });
    await waitFor(() => expect(modalDialog).toHaveClass('show'));
    fireEvent.click(within(modalDialog).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(modalDialog).not.toBeInTheDocument());
    await waitFor(() => expect(document.querySelector('.modal-backdrop')).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: 'Open example drawer' }));
    const drawerDialog = screen.getByRole('dialog', { name: 'Example drawer' });
    await waitFor(() => expect(drawerDialog).toHaveClass('show'));
    fireEvent.click(within(drawerDialog).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(drawerDialog).not.toBeInTheDocument());
    await waitFor(() => expect(document.querySelector('.offcanvas-backdrop')).toBeNull());
    expect(
        errors.mock.calls
            .flat()
            .some((value) =>
                /validateDOMNesting|cannot appear as a child|cannot be a child/.test(String(value)),
            ),
    ).toBe(false);
    view.unmount();
    data.content = [];
    const nativeRoot = add('Container');
    const navbar = add('Navbar', nativeRoot);
    add('NavbarBrand', navbar);
    add('NavbarToggle', navbar);
    const navigation = add('Nav', add('NavbarCollapse', navbar));
    add('NavLink', navigation);
    add('PaginationItem', add('Pagination', nativeRoot));
    const inputGroup = add('InputGroup', nativeRoot);
    add('InputGroupText', inputGroup);
    add('FormControl', inputGroup);
    add('FormLabel', nativeRoot);
    add('FormSelect', nativeRoot);
    add('FormRange', nativeRoot);
    const nativePane = add('TabPane', add('TabContent', add('TabContainer', nativeRoot)));
    const paneBlock = data.content.find((block) => block.props.id === nativePane);
    if (paneBlock?.type === 'TabPane') paneBlock.props.eventKey = 'home';
    add('Progress', add('ProgressGroup', nativeRoot));
    const grid = add('Row', nativeRoot);
    add('Column', grid);
    add('Spinner', nativeRoot);
    add('Image', nativeRoot);
    add('CloseButton', nativeRoot);
    add('Placeholder', nativeRoot);
    add('PlaceholderButton', nativeRoot);
    const nativeDropdown = add('Dropdown', nativeRoot);
    add('DropdownHeader', nativeDropdown);
    add('DropdownDivider', nativeDropdown);
    expect(new Set([...originalTypes, ...data.content.map((block) => block.type)])).toEqual(
        new Set(BOOTSTRAP_BLOCK_TYPES),
    );
    const nativeValidation = validateSlideContent(data);
    if (!nativeValidation.success) throw new Error(JSON.stringify(nativeValidation.error.issues));
    const nativeView = await act(async () =>
        render(<LessonSlidePreview data={data} timeMs={1000} simulator={null} />),
    );
    expect(nativeView.container.querySelector('.navbar')).not.toBeNull();
    expect(nativeView.container.querySelector('.pagination')).not.toBeNull();
    expect(nativeView.container.querySelector('.input-group > input')).not.toBeNull();
    expect(nativeView.container.querySelector('.progress > .progress-bar')).not.toBeNull();
    errors.mockRestore();
});
