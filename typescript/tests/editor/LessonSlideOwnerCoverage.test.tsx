import { CanvasThemeProvider } from '@signalsafe/content-editor-react/CanvasTheme';
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { act, cleanup, fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { LessonSlides } from '../../src/lessons/editor/LessonSlides.js';
import { createBootstrapBlock } from '@signalsafe/content-editor-react/bootstrapRegistry';
import { createSlideDocument } from '../../src/lessons/editor/slideDocument.js';
import { SLIDE_DRAG_TYPE } from '@signalsafe/content-editor-react/ReorderHandle';
import type { LessonSlideDocumentInput } from '@signalsafe/learning-core/content/lessonContracts/types';

vi.mock('@signalsafe/content-editor-react/MarkdownEditor', () => ({ MarkdownEditor: () => null }));
vi.mock('../../src/lessons/editor/SlideSimulator.js', () => ({ SlideSimulator: () => null }));
afterEach(cleanup);

function fixture() {
    return createSlideDocument('', 'Lesson', [
        { name: 'Alpha', description: 'Alpha body' },
        { name: 'Beta', description: 'Beta body' },
    ]);
}

function setup(initial = fixture()) {
    let saved = initial;
    const changes = vi.fn();
    function Host() {
        const [document, setDocument] = useState<LessonSlideDocumentInput>(initial);
        return (
            <LessonSlides
                document={document}
                onChange={(next, label) => {
                    saved = next;
                    changes(next, label);
                    setDocument(next);
                }}
            />
        );
    }
    const view = render(<Host />);
    return { view, changes, current: () => saved };
}

function setupUnmounting(initial = fixture()) {
    let saved = initial;
    function Host() {
        const [mounted, setMounted] = useState(true);
        return mounted ? (
            <LessonSlides
                document={initial}
                onChange={(next) => {
                    saved = next;
                    flushSync(() => setMounted(false));
                }}
            />
        ) : (
            <output>Lesson closed</output>
        );
    }
    render(<Host />);
    return { current: () => saved };
}

function drop(target: Element, source: string) {
    const event = new MouseEvent('drop', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'dataTransfer', {
        value: {
            types: [SLIDE_DRAG_TYPE],
            getData: (key: string) => (key === SLIDE_DRAG_TYPE ? source : ''),
        },
    });
    fireEvent(target, event);
}

it('rejects stale and self drag identities, keeps keyboard reorders bounded and moves a real sibling', () => {
    const initial = fixture();
    const [first, second] = initial.lesson.slides;
    if (!first || !second) throw new Error('Expected two fixture slides');
    const changes = vi.fn();
    let current = initial;
    function Host() {
        const [document, setDocument] = useState<LessonSlideDocumentInput>(initial);
        return (
            <LessonSlides
                document={document}
                onChange={(next, label) => {
                    changes(next, label);
                    current = next;
                    setDocument(next);
                }}
            />
        );
    }
    render(<Host />);
    fireEvent.keyDown(screen.getByRole('button', { name: 'Reorder slide 1' }), {
        key: 'ArrowUp',
        altKey: true,
    });
    fireEvent.keyDown(screen.getByRole('button', { name: 'Reorder slide 2' }), {
        key: 'ArrowDown',
        altKey: true,
    });
    const target = screen.getByRole('button', { name: '01 Alpha' }).closest('.slide-tree-row');
    if (!target) throw new Error('Expected first slide drop target');
    drop(target, 'previously-removed-slide');
    drop(target, first.id);
    expect(changes).not.toHaveBeenCalled();
    expect(current).toBe(initial);
    fireEvent.keyDown(screen.getByRole('button', { name: 'Reorder slide 2' }), {
        key: 'ArrowUp',
        altKey: true,
    });
    expect(current.lesson.slides.map((slide) => slide.id)).toEqual([second.id, first.id]);
    expect(changes).toHaveBeenLastCalledWith(current, 'Slide moved');
    expect(screen.getByRole('button', { name: '02 Alpha' })).toHaveAttribute(
        'aria-current',
        'step',
    );
});

it('shows fallback outline titles for unfinished drafts and ignores learner drag mutations', () => {
    const document = fixture();
    const [first, second] = document.lesson.slides;
    if (!first || !second) throw new Error('Expected two fixture slides');
    const content = document.content[second.id];
    if (!content) throw new Error('Expected second fixture content');
    content.root.props.title = '';
    const changes = vi.fn();
    render(<LessonSlides document={document} readOnly onChange={changes} />);
    expect(screen.getByRole('button', { name: '02 Beta' })).toHaveAttribute('title', 'Beta');
    const target = screen.getByRole('button', { name: '01 Alpha' }).closest('.slide-tree-row');
    if (!target) throw new Error('Expected first slide drop target');
    drop(target, second.id);
    expect(changes).not.toHaveBeenCalled();
    expect(document.lesson.slides.map((slide) => slide.id)).toEqual([first.id, second.id]);
});

it('keeps an unselected missing-content draft visible in the outline when narration is disabled', () => {
    const document = fixture();
    const second = document.lesson.slides[1];
    if (!second) throw new Error('Expected second fixture slide');
    document.narration.enabled = false;
    delete document.content[second.id];
    render(<LessonSlides document={document} readOnly />);
    expect(screen.getByRole('button', { name: '02 Beta' })).toHaveAttribute('title', 'Beta');
    expect(screen.getByRole('button', { name: '01 Alpha' })).toHaveAttribute(
        'aria-current',
        'step',
    );
});

it('keeps workspace controls in the supplied portal while switching preview without editing the document', () => {
    const target = document.createElement('div');
    document.body.append(target);
    const changes = vi.fn();
    const view = render(
        <LessonSlides document={fixture()} controlsTarget={target} onChange={changes} />,
    );
    try {
        fireEvent.click(within(target).getByRole('button', { name: 'Preview' }));
        expect(
            within(target).queryByRole('combobox', { name: 'Canvas width' }),
        ).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Canvas settings' }));
        expect(screen.getByRole('combobox', { name: 'Canvas width' })).toBeInTheDocument();
        fireEvent.change(screen.getByRole('combobox', { name: 'Canvas width' }), {
            target: { value: 'mobile' },
        });
        expect(
            screen
                .getByRole('region', { name: 'Lesson slides' })
                .querySelector('.lesson-preview-mobile'),
        ).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Canvas settings' }));
        fireEvent.click(within(target).getByRole('button', { name: 'Back to editing' }));
        expect(within(target).getByRole('button', { name: 'Preview' })).toBeInTheDocument();
        expect(changes).not.toHaveBeenCalled();
    } finally {
        view.unmount();
        target.remove();
    }
});

it('retimes and changes one timeline event without altering its sibling and opens the real event inspector', () => {
    const initial = fixture();
    const slide = initial.lesson.slides[0];
    if (!slide) throw new Error('Expected first fixture slide');
    const content = initial.content[slide.id];
    if (!content) throw new Error('Expected first fixture content');
    content.root.props.simulator.visible = true;
    slide.events = [
        {
            id: 'first-event',
            atMs: 0,
            command: 'navigate',
            destination: { app: 'home', screen: 'home' },
        },
        {
            id: 'second-event',
            atMs: 4000,
            command: 'navigate',
            destination: { app: 'home', screen: 'home' },
        },
    ];
    const sibling = slide.events[1];
    const host = setup(initial);
    fireEvent.click(screen.getByRole('button', { name: /^\d+\. Simulator$/ }));
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Event 1 time' }), {
        target: { value: '1.2' },
    });
    expect(host.current().lesson.slides[0]?.events[0]?.atMs).toBe(1200);
    fireEvent.change(screen.getByRole('combobox', { name: 'Event 1 action' }), {
        target: { value: 'cursor' },
    });
    expect(host.current().lesson.slides[0]?.events[0]).toEqual({
        id: 'first-event',
        atMs: 1200,
        command: 'cursor',
        from: { kind: 'component', componentId: content.content[0]?.props.id },
        to: { kind: 'simulator', anchor: 'screen' },
        durationMs: 1000,
        color: '#f97316',
        rotationDegrees: 0,
        click: true,
    });
    expect(host.current().lesson.slides[0]?.events[1]).toBe(sibling);
    fireEvent.click(screen.getByRole('button', { name: 'Select timeline event 2' }));
    expect(screen.getByLabelText('Timeline events').closest('details')).toHaveAttribute('open');
});

it('preserves an intentionally empty title and the validated simulator through authoring callbacks', () => {
    const initial = fixture();
    const slide = initial.lesson.slides[0];
    if (!slide) throw new Error('Expected first fixture slide');
    const simulator = initial.content[slide.id]?.root.props.simulator;
    const host = setup(initial);
    fireEvent.change(screen.getByRole('textbox', { name: 'Slide name' }), {
        target: { value: '' },
    });
    expect(host.current().content[slide.id]?.root.props.title).toBe('');
    expect(host.current().content[slide.id]?.root.props.simulator).toEqual(simulator);
    expect(host.current().lesson.slides[0]?.title).toBe('Alpha');
});

it('rejects cleared native selector values without committing invalid timeline or transition unions', () => {
    const initial = fixture();
    const slide = initial.lesson.slides[0];
    if (!slide) throw new Error('Expected first fixture slide');
    const content = initial.content[slide.id];
    if (!content) throw new Error('Expected first fixture content');
    content.root.props.simulator.visible = true;
    slide.events = [
        { id: 'event', atMs: 0, command: 'navigate', destination: { app: 'home', screen: 'home' } },
    ];
    const host = setup(initial);
    fireEvent.change(screen.getByRole('combobox', { name: 'Transition' }), {
        target: { value: '' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^\d+\. Simulator$/ }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Event 1 action' }), {
        target: { value: '' },
    });
    expect(host.changes).not.toHaveBeenCalled();
    expect(host.current()).toBe(initial);
    expect(host.current().lesson.slides[0]?.transition).toBe('fade');
    expect(host.current().lesson.slides[0]?.events[0]?.command).toBe('navigate');
});

it('disables unavailable cursor conversions using the same current-render event choices', () => {
    const initial = fixture();
    const slide = initial.lesson.slides[0];
    if (!slide) throw new Error('Expected first fixture slide');
    const content = initial.content[slide.id];
    if (!content) throw new Error('Expected first fixture content');
    content.root.props.simulator.visible = true;
    slide.durationMs = 1000;
    slide.events = [
        {
            id: 'navigation',
            atMs: 0,
            command: 'navigate',
            destination: { app: 'home', screen: 'home' },
        },
        {
            id: 'occupied',
            atMs: 0,
            command: 'cursor',
            from: { kind: 'simulator', anchor: 'screen' },
            to: { kind: 'simulator', anchor: 'screen' },
            durationMs: 1000,
            color: '#f97316',
            rotationDegrees: 0,
            click: false,
        },
    ];
    const host = setup(initial);
    fireEvent.click(screen.getByRole('button', { name: /^\d+\. Simulator$/ }));
    const action = screen.getByRole('combobox', { name: 'Event 1 action' });
    expect(within(action).getByRole('option', { name: 'Move cursor' })).toBeDisabled();
    expect(within(action).getByRole('option', { name: 'Navigate simulator' })).toBeEnabled();
    expect(
        within(screen.getByRole('combobox', { name: 'Event 2 action' })).getByRole('option', {
            name: 'Move cursor',
        }),
    ).toBeEnabled();
    expect(host.changes).not.toHaveBeenCalled();
});

it('keeps the copy dialog open and the source unchanged when the destination already has 100 components', () => {
    const initial = fixture();
    const destination = initial.lesson.slides[1];
    if (!destination) throw new Error('Expected second fixture slide');
    const content = initial.content[destination.id];
    if (!content) throw new Error('Expected second fixture content');
    content.content = Array.from({ length: 100 }, (_, index) =>
        createBootstrapBlock('Text', `destination-${index}`),
    );
    const host = setup(initial);
    fireEvent.click(screen.getByRole('button', { name: '1. Heading' }));
    fireEvent.click(screen.getByRole('button', { name: 'Copy to slide…' }));
    fireEvent.click(screen.getByRole('button', { name: 'Copy component' }));
    expect(screen.getByRole('alert')).toHaveTextContent('100-component limit');
    expect(screen.getByRole('dialog', { name: 'Copy component to slide' })).toBeInTheDocument();
    expect(host.changes).not.toHaveBeenCalled();
    expect(host.current()).toBe(initial);
});

it('opens the owning closed event panel before an insertion callback synchronously unmounts the lesson', () => {
    const initial = fixture();
    const slide = initial.lesson.slides[0];
    if (!slide) throw new Error('Expected first fixture slide');
    const content = initial.content[slide.id];
    if (!content) throw new Error('Expected first fixture content');
    content.root.props.simulator.visible = true;
    const host = setupUnmounting(initial);
    fireEvent.click(screen.getByRole('button', { name: /^\d+\. Simulator$/ }));
    const summary = screen.getByLabelText('Timeline events');
    const panel = summary.closest('details');
    if (!panel) throw new Error('Expected owning timeline details');
    fireEvent.click(summary);
    expect(panel).not.toHaveAttribute('open');
    fireEvent.click(screen.getByRole('button', { name: 'Add event' }));
    expect(panel).toHaveAttribute('open');
    expect(panel.isConnected).toBe(false);
    expect(host.current().lesson.slides[0]?.events).toHaveLength(1);
    expect(screen.queryByRole('region', { name: 'Lesson slides' })).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Lesson closed');
});

it('does not run pending outline focus against a root synchronously removed by its host', () => {
    const host = setupUnmounting();
    fireEvent.click(screen.getByRole('button', { name: 'Remove slide' }));
    expect(host.current().lesson.slides).toHaveLength(1);
    expect(screen.queryByRole('region', { name: 'Lesson slides' })).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Lesson closed');
});

it('keeps authoring canvas controls out of read-only learner rendering', () => {
    render(<LessonSlides document={fixture()} readOnly onChange={vi.fn()} />);
    expect(
        screen.queryByRole('navigation', { name: 'Component selection' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Canvas width' })).not.toBeInTheDocument();
});

it('keeps keyboard navigation, nesting, inspector focus and row commands attached to the selected slide', async () => {
    const host = setup();
    function row(index: number) {
        const id = host.current().lesson.slides[index]?.id;
        const button = host.view.container.querySelector<HTMLButtonElement>(
            `[data-outline-collection="${id}"]`,
        );
        if (!button) throw new Error('Missing slide row');
        return button;
    }
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Expand slide 2' }));
    });
    expect(row(1)).toHaveAttribute('aria-current', 'step');
    await act(async () => {
        fireEvent.keyDown(row(1), { key: 'Home' });
    });
    await waitFor(() => expect(row(0)).toHaveFocus());
    fireEvent.keyDown(row(0), { key: 'ArrowLeft' });
    expect(screen.getByRole('button', { name: 'Expand slide 1' })).toHaveAttribute(
        'aria-expanded',
        'false',
    );
    await act(async () => {
        fireEvent.keyDown(row(0), { key: 'ArrowRight' });
    });
    fireEvent.keyDown(row(0), { key: 'ArrowRight' });
    await waitFor(() => expect(document.activeElement).toHaveAttribute('data-outline-block'));
    fireEvent.keyDown(row(0), { key: 'F2' });
    await waitFor(() =>
        expect(document.activeElement?.closest('.content-editor-inspector')).not.toBeNull(),
    );
    await act(async () => {
        fireEvent.keyDown(row(0), { key: 'd', ctrlKey: true });
    });
    expect(host.current().lesson.slides).toHaveLength(3);
    await act(async () => {
        fireEvent.keyDown(row(2), { key: 'ArrowUp', altKey: true });
    });
    expect(host.changes).toHaveBeenLastCalledWith(expect.anything(), 'Slide moved');
    await act(async () => {
        fireEvent.keyDown(row(1), { key: 'Delete' });
    });
    expect(host.current().lesson.slides).toHaveLength(2);
    await act(async () => {
        fireEvent.keyDown(row(0), { key: 'ArrowDown' });
    });
    expect(row(1)).toHaveAttribute('aria-current', 'step');
});

it('preserves a disabled-narration draft when duplicating an inactive slide whose content is missing', () => {
    const initial = fixture();
    const second = initial.lesson.slides[1];
    if (!second) throw new Error('Expected second fixture slide');
    initial.narration.enabled = false;
    delete initial.content[second.id];
    const host = setup(initial);
    const row = host.view.container.querySelector(`[data-outline-collection="${second.id}"]`);
    if (!row) throw new Error('Expected second slide row');
    fireEvent.keyDown(row, { key: 'd', ctrlKey: true });
    expect(host.changes).not.toHaveBeenCalled();
    expect(host.current()).toBe(initial);
});

it('persists learner viewport choices through the shared canvas preference provider', async () => {
    render(
        <CanvasThemeProvider>
            <LessonSlides document={fixture()} onChange={vi.fn()} />
        </CanvasThemeProvider>,
    );
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Canvas settings' }));
    });
    const width = screen.getByRole('combobox', { name: 'Canvas width' });
    await act(async () => {
        fireEvent.change(width, { target: { value: '768' } });
    });
    expect(width).toHaveValue('768');
    await act(async () => {
        fireEvent.change(width, { target: { value: 'fluid' } });
    });
    expect(width).toHaveValue('fluid');
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Canvas settings' }));
    });
});

it('keeps slide row keyboard commands bounded and ignores text editing and learner mutations', () => {
    const initial = createSlideDocument();
    const host = setup(initial);
    const row = host.view.container.querySelector('[data-outline-collection]');
    if (!row) throw new Error('Missing slide row');
    fireEvent.keyDown(row, { key: 'Delete' });
    fireEvent.keyDown(row, { key: 'ArrowUp', altKey: true });
    fireEvent.keyDown(row, { key: 'ArrowDown', altKey: true });
    row.setAttribute('contenteditable', 'true');
    fireEvent.keyDown(row, { key: 'd', ctrlKey: true });
    expect(host.changes).not.toHaveBeenCalled();
    host.view.unmount();
    render(<LessonSlides document={fixture()} readOnly onChange={host.changes} />);
    fireEvent.keyDown(screen.getByRole('button', { name: '01 Alpha' }), { key: 'Delete' });
    expect(host.changes).not.toHaveBeenCalled();
});

it('rejects keyboard duplication at the 100-slide document limit', () => {
    const initial = createSlideDocument(
        '',
        'Limit',
        Array.from({ length: 100 }, (_, index) => ({ name: `Slide ${index}`, description: '' })),
    );
    const host = setup(initial);
    const row = host.view.container.querySelector('[data-outline-collection]');
    if (!row) throw new Error('Missing slide row');
    fireEvent.keyDown(row, { key: 'd', ctrlKey: true });
    expect(host.changes).not.toHaveBeenCalled();
    expect(host.current().lesson.slides).toHaveLength(100);
});
