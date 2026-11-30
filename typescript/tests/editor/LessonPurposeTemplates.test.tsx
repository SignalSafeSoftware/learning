import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { LessonSlides } from '../../src/lessons/editor/LessonSlides.js';
import { createSlideTemplate } from '../../src/lessons/editor/slideTemplates.js';
import {
    createSlideDocument,
    validateSlideContent,
} from '../../src/lessons/editor/slideDocument.js';
import { LessonSlidePreview } from '../../src/lessons/editor/PuckSlideEditor.js';

vi.mock('../../src/lessons/editor/SlideSimulator.js', () => ({
    SlideSimulator: () => <div>Simulator preview</div>,
}));
vi.mock('@signalsafe/content-editor-react/MarkdownEditor', () => ({ MarkdownEditor: () => null }));
afterEach(cleanup);

it.each(['question', 'scenario-introduction', 'simulator-activity'] as const)(
    'creates a valid, independent %s template',
    (id) => {
        const first = createSlideTemplate(id);
        const second = createSlideTemplate(id);
        expect(validateSlideContent(first).success).toBe(true);
        expect(first.root.props.simulator.visible).toBe(id === 'simulator-activity');
        const ids = new Set(first.content.map((block) => block.props.id));
        expect(second.content.every((block) => !ids.has(block.props.id))).toBe(true);
    },
);

it('provides a question with a practice answer and an independently toggled explanation', () => {
    render(<LessonSlidePreview data={createSlideTemplate('question')} />);
    const answer = screen.getByRole('combobox', { name: 'Your answer' });
    expect(answer).toBeEnabled();
    expect(answer).toHaveValue('');
    fireEvent.change(answer, { target: { value: 'verify' } });
    expect(answer).toHaveValue('verify');
    const explanation = screen.getByText(/Explain the safest action/);
    expect(explanation).not.toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Show explanation' }));
    expect(explanation).toBeVisible();
});

it('keeps slide timing separate and editable when a component is selected, and inserts activity templates without replacing work', async () => {
    let saved = createSlideDocument();
    function Host() {
        const [document, setDocument] = useState(saved);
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
    const original = saved.lesson.slides[0];
    if (!original) throw new Error('Missing initial slide');
    const heading = saved.content[original.id]?.content[0];
    if (!heading) throw new Error('Missing heading');
    const outline = document.querySelector<HTMLButtonElement>(
        `[data-outline-block="${heading.props.id}"]`,
    );
    if (!outline) throw new Error('Missing outline');
    fireEvent.click(outline);
    const timing = screen.getByText('Slide timing and transition').closest('details');
    if (!timing) throw new Error('Missing timing panel');
    expect(within(timing).getByText(/Transition/)).toBeVisible();
    const duration = within(timing).getByRole('spinbutton');
    fireEvent.change(duration, { target: { value: '20' } });
    fireEvent.blur(duration);
    expect(saved.lesson.slides[0]?.durationMs).toBe(20000);
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Templates' }));
    });
    await act(async () => {
        fireEvent.click(screen.getByRole('menuitem', { name: 'Simulator activity' }));
    });
    expect(saved.lesson.slides).toHaveLength(2);
    expect(saved.lesson.slides[0]?.id).toBe(original.id);
    const activity = saved.lesson.slides[1];
    expect(activity && saved.content[activity.id]?.root.props.simulator.visible).toBe(true);
    fireEvent.click(screen.getByRole('tab', { name: 'Settings' }));
    expect(screen.getByRole('region', { name: 'Lesson narration' })).toBeVisible();
});
