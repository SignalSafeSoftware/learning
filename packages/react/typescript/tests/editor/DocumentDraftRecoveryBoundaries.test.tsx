import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { LessonDocumentEditor } from '../../src/lessons/editor/LessonDocumentEditor.js';
import { createSlideDocument } from '../../src/lessons/editor/slideDocument.js';
vi.mock('@signalsafe/content-editor-react/MarkdownEditor', () => ({ MarkdownEditor: () => null }));
vi.mock('../../src/lessons/editor/SlideSimulator.js', () => ({ SlideSimulator: () => null }));
afterEach(cleanup);
it.each(['{ unfinished', 'null', '{"format":"incorrect","version":3}'])(
    'preserves incomplete draft JSON and exposes its validation errors: %s',
    (text) => {
        const onChange = vi.fn();
        render(<LessonDocumentEditor text={text} onChange={onChange} properties={null} />);
        expect(screen.getByRole('alert')).toHaveTextContent('Your draft text is preserved');
        expect(screen.getByRole('textbox', { name: 'Lesson content JSON' })).toHaveValue(text);
        expect(screen.getByRole('alert').querySelectorAll('li').length).toBeGreaterThan(0);
        expect(onChange).not.toHaveBeenCalled();
    },
);
it('keeps numeric draft edits in the original document and publishes corrections through the authoring context', () => {
    const document = createSlideDocument('', 'Lesson', [{ name: 'Slide', description: 'Body' }]);
    const slide = document.lesson.slides[0];
    if (!slide) throw new Error('Missing slide');
    const content = document.content[slide.id];
    if (!content) throw new Error('Missing content');
    const change = vi.fn();
    render(
        <LessonDocumentEditor
            text={JSON.stringify(document)}
            onChange={change}
            properties={null}
        />,
    );
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Duration (seconds)' }), {
        target: { value: '7.5' },
    });
    expect(change).toHaveBeenCalled();
    const emitted: unknown = JSON.parse(change.mock.calls.at(-1)?.[0] ?? 'null');
    expect(emitted).toMatchObject({ lesson: { slides: [{ id: slide.id, durationMs: 7500 }] } });
    expect(document.lesson.slides[0]?.durationMs).not.toBe(7500);
});

it('keeps structurally valid unfinished timing editable while showing publication issues', () => {
    const document = createSlideDocument();
    const slide = document.lesson.slides[0];
    if (!slide) throw new Error('Missing slide');
    const data = document.content[slide.id];
    if (!data) throw new Error('Missing content');
    data.content = [
        {
            type: 'Callout',
            props: {
                id: 'unfinished',
                text: 'Timing draft',
                showAfterSeconds: 2,
                hideAfterSeconds: 1,
            },
        },
    ];
    const change = vi.fn();
    render(
        <LessonDocumentEditor
            text={JSON.stringify(document)}
            onChange={change}
            properties={null}
        />,
    );
    expect(screen.queryByText(/The slide JSON is incomplete or invalid/)).not.toBeInTheDocument();
    expect(
        screen.getByRole('button', { name: /Hide time must be later than show time/ }),
    ).toBeInTheDocument();
    expect(change).not.toHaveBeenCalled();
});

it('mounts the document source directly in its named tab panel without the settings inset', () => {
    const text = JSON.stringify(createSlideDocument());
    render(<LessonDocumentEditor text={text} onChange={vi.fn()} properties={null} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Source' }));
    const panel = screen.getByRole('tabpanel', { name: 'Source' });
    expect(panel.firstElementChild).toHaveClass('json-text-editor');
    expect(panel.querySelector('.slide-editor-properties')).toBeNull();
    expect(screen.getByRole('textbox', { name: 'Lesson content JSON' })).toHaveValue(text);
});
