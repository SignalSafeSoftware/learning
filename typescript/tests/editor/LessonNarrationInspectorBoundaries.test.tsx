import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { LessonSlides } from '../../src/lessons/editor/LessonSlides.js';
import { createSlideDocument } from '../../src/lessons/editor/slideDocument.js';
import type { LessonSlideDocumentInput } from '@signalsafe/learning-core/content/lessonContracts/types';
vi.mock('@signalsafe/content-editor-react/MarkdownEditor', () => ({ MarkdownEditor: () => null }));
vi.mock('../../src/lessons/editor/SlideSimulator.js', () => ({ SlideSimulator: () => null }));
const speechDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'speechSynthesis');
afterEach(() => {
    cleanup();
    if (speechDescriptor) Object.defineProperty(globalThis, 'speechSynthesis', speechDescriptor);
    else Reflect.deleteProperty(globalThis, 'speechSynthesis');
});
it('routes narration timing warnings to their slide and persists narrator settings through the owning lesson', () => {
    const initial = createSlideDocument('', 'Lesson', [
        { name: 'First', description: '' },
        { name: 'Second', description: 'Long narration '.repeat(50) },
    ]);
    initial.narration.enabled = true;
    const second = initial.lesson.slides[1];
    if (!second) throw new Error('Missing second slide');
    second.durationMs = 1000;
    Object.defineProperty(globalThis, 'speechSynthesis', {
        configurable: true,
        value: {
            getVoices: () => [],
            cancel: vi.fn(),
            pause: vi.fn(),
            resume: vi.fn(),
            speak: vi.fn(),
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
        },
    });
    let saved = initial;
    function Host() {
        const [document, setDocument] = useState<LessonSlideDocumentInput>(initial);
        return (
            <LessonSlides
                document={document}
                onChange={(next) => {
                    saved = next;
                    setDocument(next);
                }}
            />
        );
    }
    render(<Host />);
    fireEvent.click(screen.getByRole('button', { name: /Slide 2 · Narration timing/ }));
    expect(screen.getByRole('button', { name: '02 Second' })).toHaveAttribute(
        'aria-current',
        'step',
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Settings' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Narration enabled' }));
    expect(saved.narration.enabled).toBe(false);
    expect(initial.narration.enabled).toBe(true);
});
it('shows invalid cursor timing in the simulator inspector while retaining the draft event', () => {
    const document = createSlideDocument('', 'Timing', [{ name: 'Slide', description: 'Body' }]);
    const slide = document.lesson.slides[0];
    if (!slide) throw new Error('Missing slide');
    const data = document.content[slide.id];
    if (!data) throw new Error('Missing content');
    data.root.props.simulator = { visible: true, size: 'medium', position: 'right' };
    slide.events = [
        {
            id: 'late-cursor',
            command: 'cursor',
            atMs: slide.durationMs - 100,
            durationMs: 1000,
            click: false,
            from: { kind: 'component', componentId: data.content[0]?.props.id ?? 'heading' },
            to: { kind: 'simulator', anchor: 'screen' },
            color: '#000000',
            rotationDegrees: 0,
        },
    ];
    const change = vi.fn();
    render(<LessonSlides document={document} onChange={change} />);
    fireEvent.click(screen.getByRole('button', { name: /^\d+\. Simulator$/ }));
    expect(
        screen
            .getAllByRole('alert')
            .some((node) => node.textContent?.includes('must finish within this slide')),
    ).toBe(true);
    expect(change).not.toHaveBeenCalled();
    expect(document.lesson.slides[0]?.events[0]?.id).toBe('late-cursor');
});
