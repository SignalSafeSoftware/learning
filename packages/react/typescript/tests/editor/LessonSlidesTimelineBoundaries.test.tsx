import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { ZodIssue } from 'zod';
import { createBootstrapBlock } from '@signalsafe/content-editor-react/bootstrapRegistry';
import { LessonSlides } from '../../src/lessons/editor/LessonSlides.js';
import { createSlideDocument } from '../../src/lessons/editor/slideDocument.js';
import type { LessonSlideDocumentInput } from '@signalsafe/learning-core/content/lessonContracts/types';
vi.mock('@signalsafe/content-editor-react/MarkdownEditor', () => ({ MarkdownEditor: () => null }));
vi.mock('../../src/lessons/editor/SlideSimulator.js', () => ({ SlideSimulator: () => null }));
afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});
function fixture() {
    const document = createSlideDocument('', 'Lesson', [
        { name: 'First', description: 'First body' },
        { name: 'Second', description: 'Second body' },
    ]);
    for (const content of Object.values(document.content))
        content.root.props.simulator = { visible: true, size: 'medium', position: 'right' };
    return document;
}
function setup(initial = fixture(), validationIssues: readonly ZodIssue[] = []) {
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
                validationIssues={validationIssues}
            />
        );
    }
    const view = render(<Host />);
    return { view, changes, current: () => saved };
}
it('adds empty slides and moves selected slides in both directions through the outline gripper keyboard controls', async () => {
    const host = setup(),
        initial = host.current().lesson.slides.map((slide) => slide.id);
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Add slide' }));
    });
    expect(host.current().lesson.slides).toHaveLength(3);
    const added = host.current().lesson.slides.at(-1);
    if (!added) throw new Error('Missing added slide');
    expect(host.current().content[added.id]?.content).toEqual([]);
    expect(screen.queryByRole('button', { name: 'Move down' })).not.toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('button', { name: 'Reorder slide 3' }), {
        key: 'ArrowUp',
        altKey: true,
    });
    expect(host.current().lesson.slides.map((slide) => slide.id)).toEqual([
        initial[0],
        added.id,
        initial[1],
    ]);
    fireEvent.keyDown(screen.getByRole('button', { name: 'Reorder slide 2' }), {
        key: 'ArrowDown',
        altKey: true,
    });
    expect(host.current().lesson.slides.at(-1)?.id).toBe(added.id);
    fireEvent.click(screen.getByRole('button', { name: 'Collapse slide 3' }));
    expect(screen.queryByLabelText('Slide content')).not.toBeInTheDocument();
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Expand slide 1' }));
    });
    expect(screen.getByRole('button', { name: '01 First' })).toHaveAttribute(
        'aria-current',
        'step',
    );
});
it('navigates the outline with arrows, Home and End without turning unrelated keys into selections', async () => {
    setup();
    const first = screen.getByRole('button', { name: '01 First' }),
        second = screen.getByRole('button', { name: '02 Second' });
    await act(async () => {
        fireEvent.keyDown(first, { key: 'ArrowDown' });
    });
    expect(second).toHaveFocus();
    await act(async () => {
        fireEvent.keyDown(second, { key: 'ArrowUp' });
    });
    expect(first).toHaveFocus();
    await act(async () => {
        fireEvent.keyDown(first, { key: 'End' });
    });
    expect(second).toHaveFocus();
    await act(async () => {
        fireEvent.keyDown(second, { key: 'Home' });
    });
    expect(first).toHaveFocus();
    fireEvent.keyDown(first, { key: 'Escape' });
    expect(first).toHaveAttribute('aria-current', 'step');
    fireEvent.keyDown(first, { key: 'ArrowUp' });
    expect(first).toHaveAttribute('aria-current', 'step');
});
it('adds, retimes, converts and removes timeline events while clamping them to the selected slide duration', () => {
    const host = setup();
    fireEvent.click(screen.getByRole('button', { name: /^\d+\. Simulator$/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Add event' }));
    expect(host.current().lesson.slides[0]?.events).toHaveLength(1);
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Event 1 time' }), {
        target: { value: '3.5' },
    });
    expect(host.current().lesson.slides[0]?.events[0]?.atMs).toBe(3500);
    fireEvent.change(screen.getByRole('combobox', { name: 'Event 1 action' }), {
        target: { value: 'cursor' },
    });
    expect(host.current().lesson.slides[0]?.events[0]?.command).toBe('cursor');
    fireEvent.change(screen.getByRole('combobox', { name: 'Event 1 action' }), {
        target: { value: 'navigate' },
    });
    expect(host.current().lesson.slides[0]?.events[0]?.command).toBe('navigate');
    fireEvent.click(screen.getByRole('button', { name: 'First' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Transition' }), {
        target: { value: 'zoom' },
    });
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Duration (seconds)' }), {
        target: { value: '2' },
    });
    expect(host.current().lesson.slides[0]).toMatchObject({
        transition: 'zoom',
        durationMs: 2000,
        events: [{ atMs: 2000 }],
    });
    fireEvent.click(screen.getByRole('button', { name: /^\d+\. Simulator$/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove event 1' }));
    expect(host.current().lesson.slides[0]?.events).toEqual([]);
});
it('routes publication issues to content, timing, slide and lesson fields while preserving untouched data', async () => {
    const initial = fixture(),
        first = initial.lesson.slides[0],
        second = initial.lesson.slides[1];
    if (!first || !second) throw new Error('Missing slides');
    const issues: ZodIssue[] = [
        {
            code: 'custom',
            path: ['content', second.id, 'content', 2, 'props', 'hideAfterSeconds'],
            message: 'Bad hide time',
        },
        {
            code: 'custom',
            path: ['content', first.id, 'content', 2, 'props', 'showAfterSeconds'],
            message: 'Bad show time',
        },
        { code: 'custom', path: ['lesson', 'slides', 1, 'events', 0], message: 'Bad event' },
        { code: 'custom', path: ['lesson', 'slides', 1, 'title'], message: 'Bad title' },
        { code: 'custom', path: ['narration'], message: 'Bad lesson' },
    ];
    const host = setup(initial, issues),
        region = screen.getByLabelText('Issues');
    for (const message of [
        'Bad hide time',
        'Bad show time',
        'Bad event',
        'Bad title',
        'Bad lesson',
    ]) {
        await act(async () => {
            fireEvent.click(within(region).getByRole('button', { name: new RegExp(message) }));
        });
    }
    expect(host.changes).not.toHaveBeenCalled();
    expect(host.current()).toBe(initial);
    expect(screen.getByRole('button', { name: '02 Second' })).toHaveAttribute(
        'aria-current',
        'step',
    );
});

it('keeps learner slide actions within the first and last slide and restores previous navigation', () => {
    const document = fixture();
    for (const slide of document.lesson.slides) {
        const data = document.content[slide.id];
        if (!data) throw new Error('Missing content');
        for (const [action, text] of [
            ['previous-slide', 'Previous slide action'],
            ['next-slide', 'Next slide action'],
        ] as const) {
            const button = createBootstrapBlock('Button', `${slide.id}-${action}`);
            button.props.text = text;
            button.props.action = action;
            data.content.push(button);
        }
    }
    render(<LessonSlides document={document} readOnly />);
    expect(screen.getByRole('button', { name: 'Previous slide action' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Next slide action' }));
    expect(screen.getByRole('button', { name: 'Next slide action' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '02 Second' })).toHaveAttribute(
        'aria-current',
        'step',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Previous slide action' }));
    expect(screen.getByRole('button', { name: '01 First' })).toHaveAttribute(
        'aria-current',
        'step',
    );
});

it('plays each slide once in order and stops continuous playback at the lesson boundary', () => {
    const frames = new Map<number, FrameRequestCallback>();
    let next = 0;
    vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation(
        (callback: FrameRequestCallback) => {
            frames.set(++next, callback);
            return next;
        },
    );
    vi.spyOn(globalThis, 'cancelAnimationFrame').mockImplementation((id: number) =>
        frames.delete(id),
    );
    const document = fixture();
    for (const slide of document.lesson.slides) slide.durationMs = 1000;
    render(<LessonSlides document={document} readOnly />);
    const tick = (now: number) =>
        act(() => {
            const pending = [...frames.values()];
            frames.clear();
            pending.forEach((callback) => callback(now));
        });
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    tick(0);
    tick(1001);
    expect(screen.getByRole('button', { name: '02 Second' })).toHaveAttribute(
        'aria-current',
        'step',
    );
    tick(2000);
    tick(3001);
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '02 Second' })).toHaveAttribute(
        'aria-current',
        'step',
    );
    cleanup();
    vi.restoreAllMocks();
});

it('retains explicit failures for empty/missing public slide data and falls back after an external selection removal', async () => {
    const initial = fixture();
    expect(() =>
        render(
            <LessonSlides document={{ ...initial, lesson: { ...initial.lesson, slides: [] } }} />,
        ),
    ).toThrow('A lesson must contain a slide.');
    cleanup();
    expect(() => render(<LessonSlides document={{ ...initial, content: {} }} />)).toThrow(
        'Missing slide content.',
    );
    cleanup();
    const changes = vi.fn();
    const view = render(<LessonSlides document={initial} onChange={changes} />);
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: '02 Second' }));
    });
    const first = initial.lesson.slides[0];
    if (!first) throw new Error('Missing first slide');
    await act(async () => {
        view.rerender(
            <LessonSlides
                document={{ ...initial, lesson: { ...initial.lesson, slides: [first] } }}
                onChange={changes}
            />,
        );
    });
    expect(screen.getByRole('button', { name: '01 First' })).toBeInTheDocument();
    expect(
        within(screen.getByRole('navigation', { name: 'Component selection' })).getByRole(
            'button',
            { name: 'First' },
        ),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '01 First' })).toHaveAttribute(
        'aria-current',
        'step',
    );
    expect(screen.queryByRole('button', { name: 'Move up' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Move down' })).not.toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('button', { name: 'Reorder slide 1' }), {
        key: 'ArrowUp',
        altKey: true,
    });
    expect(changes).not.toHaveBeenCalled();
});
