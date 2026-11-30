import { requiredFixture } from './requiredFixture.js';
import { useState, type FormEvent } from 'react';
import { createBootstrapBlock } from '@signalsafe/content-editor-react/bootstrapRegistry';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { LessonEditor } from '../../src/lessons/editor/LessonEditor.js';
import type { LessonDraftState } from '../../src/lessons/editor/LessonDraftStatus.js';
import {
    createSlideDocument,
    slideDocumentSchema,
} from '../../src/lessons/editor/slideDocument.js';
vi.mock('@signalsafe/content-editor-react/MarkdownEditor', () => ({ MarkdownEditor: () => null }));
vi.mock('../../src/lessons/editor/SlideSimulator.js', () => ({ SlideSimulator: () => null }));
afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});
const clean: LessonDraftState = {
    failed: false,
    failureMessage: '',
    saving: false,
    dirty: false,
    savedAt: null,
};
function props() {
    return {
        title: 'Lesson',
        text: JSON.stringify(createSlideDocument()),
        onChange: vi.fn(),
        history: {
            canUndo: true,
            canRedo: true,
            undo: vi.fn(),
            redo: vi.fn(),
            label: 'Component deleted',
        },
        properties: null,
        workflow: { saveDraft: vi.fn(), cancel: vi.fn() },
        draftState: clean,
    };
}
it('wires explicit save, history and review actions to the owning host while keeping deletion undo accessible', () => {
    const value = props(),
        review = vi.fn((event: FormEvent<HTMLFormElement>) => event.preventDefault());
    const view = render(
        <form onSubmit={review}>
            <LessonEditor {...value} />
        </form>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Undo deletion' }));
    expect(value.history.undo).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByRole('button', { name: 'Redo' }));
    expect(value.history.redo).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(value.workflow.saveDraft).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Review' }));
    expect(review).toHaveBeenCalledOnce();
    view.rerender(
        <LessonEditor {...value} title="" history={{ ...value.history, label: 'Edited' }} />,
    );
    expect(screen.getByText('Untitled lesson')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Undo deletion' })).not.toBeInTheDocument();
});
it('recognizes platform undo/redo shortcuts without hijacking ordinary, unrelated or Alt-modified typing', () => {
    const value = props(),
        view = render(<LessonEditor {...value} />),
        editor = view.container.querySelector('.lesson-editor');
    if (!editor) throw new Error('Missing editor');
    fireEvent.keyDown(editor, { key: 'z' });
    fireEvent.keyDown(editor, { key: 'x', ctrlKey: true });
    fireEvent.keyDown(editor, { key: 'z', ctrlKey: true, altKey: true });
    expect(value.history.undo).not.toHaveBeenCalled();
    expect(value.history.redo).not.toHaveBeenCalled();
    fireEvent.keyDown(editor, { key: 'z', ctrlKey: true });
    fireEvent.keyDown(editor, { key: 'Y', ctrlKey: true });
    fireEvent.keyDown(editor, { key: 'Z', metaKey: true, shiftKey: true });
    expect(value.history.undo).toHaveBeenCalledOnce();
    expect(value.history.redo).toHaveBeenCalledTimes(2);
    view.rerender(<LessonEditor {...value} disabled />);
    fireEvent.keyDown(editor, { key: 'z', ctrlKey: true });
    expect(value.history.undo).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'Save draft' })).toBeDisabled();
});
it('keeps review and save availability consistent with saving, failed and disabled draft states', () => {
    const value = props(),
        view = render(<LessonEditor {...value} draftState={{ ...clean, saving: true }} />);
    expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Review' })).toBeDisabled();
    view.rerender(
        <LessonEditor
            {...value}
            draftState={{ ...clean, failed: true, failureMessage: 'Retry needed' }}
            history={{ ...value.history, canUndo: false, canRedo: false }}
        />,
    );
    expect(screen.getByRole('button', { name: 'Review' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Redo' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Retry save' }));
    expect(value.workflow.saveDraft).toHaveBeenCalledOnce();
});
it('confirms leaving dirty or uncertain drafts and leaves a clean draft immediately', () => {
    const value = props(),
        confirm = vi.spyOn(window, 'confirm').mockReturnValue(false),
        view = render(<LessonEditor {...value} />);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(value.workflow.cancel).toHaveBeenCalledOnce();
    expect(confirm).not.toHaveBeenCalled();
    view.rerender(<LessonEditor {...value} draftState={{ ...clean, dirty: true }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(value.workflow.cancel).toHaveBeenCalledOnce();
    confirm.mockReturnValue(true);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(value.workflow.cancel).toHaveBeenCalledTimes(2);
    view.rerender(<LessonEditor {...value} draftState={{ ...clean, saving: true }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    view.rerender(<LessonEditor {...value} draftState={{ ...clean, failed: true }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(value.workflow.cancel).toHaveBeenCalledTimes(4);
});

it('leaves native input undo to the input and component deletion keys out of inline editors', () => {
    const value = props();
    render(
        <LessonEditor
            {...value}
            properties={<input aria-label="Native lesson field" defaultValue="Text" />}
        />,
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Settings' }));
    const input = screen.getByRole('textbox', { name: 'Native lesson field' });
    expect(fireEvent.keyDown(input, { key: 'z', ctrlKey: true })).toBe(true);
    expect(value.history.undo).not.toHaveBeenCalled();
});

it('protects authored history while preview is active and restores it on return to editing', () => {
    const value = props();
    const view = render(<LessonEditor {...value} />);
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Redo' })).toBeDisabled();
    fireEvent.keyDown(view.container.querySelector('.lesson-editor') ?? view.container, {
        key: 'z',
        ctrlKey: true,
    });
    expect(value.history.undo).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Back to editing' }));
    expect(screen.getByRole('button', { name: 'Undo' })).toBeEnabled();
});

it('saves staged portalled inspector choices into the lesson passed to the host', () => {
    const document = createSlideDocument();
    const slideId = requiredFixture(document.lesson.slides[0], 'document.lesson.slides[0]').id;
    const choice = createBootstrapBlock('PracticeSelect', 'color');
    choice.props.options = [{ label: 'Blue', value: 'blue' }];
    requiredFixture(document.content[slideId], 'document.content[slideId]').content = [choice];
    const value = props();
    const saved = vi.fn<(text: string) => void>();
    function Host() {
        const [text, setText] = useState(JSON.stringify(document));
        return (
            <LessonEditor
                {...value}
                text={text}
                onChange={setText}
                workflow={{ saveDraft: () => saved(text), cancel: value.workflow.cancel }}
            />
        );
    }
    const view = render(<Host />);
    const row = view.container.querySelector('[data-outline-block="color"]');
    if (!row) throw new Error('Missing practice choice in the outline');
    fireEvent.click(row);
    fireEvent.change(screen.getByLabelText('Choice 1 label'), { target: { value: 'Sky blue' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(saved).toHaveBeenCalledTimes(1);
    const actual = slideDocumentSchema.parse(
        JSON.parse(requiredFixture(saved.mock.calls[0], 'saved.mock.calls[0]')[0]),
    );
    expect(
        requiredFixture(
            requiredFixture(actual.content[slideId], 'actual.content[slideId]').content[0],
            'saved first component',
        ).props,
    ).toMatchObject({
        options: [{ label: 'Sky blue', value: 'blue' }],
    });
});
