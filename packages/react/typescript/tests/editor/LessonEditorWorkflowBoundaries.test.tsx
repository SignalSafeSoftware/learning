import { LearningAppearanceContext } from '../../src/authoring/LearningAppearance.js';
import { requiredFixture } from './requiredFixture.js';
import { useState, type FormEvent, type ReactNode } from 'react';
import { createBootstrapBlock } from '@signalsafe/content-editor-react/bootstrapRegistry';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { StaffContentNavigationContext } from '../../src/authoring/StaffContentNavigation.js';
import type { ContentEditorPage } from '../../src/authoring/staffContentRoutes.js';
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
function LessonNavigation({
    children,
    initialPage = 'properties',
}: Readonly<{
    children: ReactNode;
    initialPage?: ContentEditorPage;
}>) {
    const [page, setPage] = useState<ContentEditorPage>(initialPage);
    return (
        <StaffContentNavigationContext.Provider
            value={{
                route: { type: 'new', kind: 'lesson', page },
                changePage: setPage,
                setTitle: vi.fn(),
                editRelease: vi.fn(),
                previewRelease: vi.fn(),
                savedDraft: vi.fn(),
                allowDeparture: vi.fn(),
                departureAllowed: () => false,
            }}
        >
            <button type="button" onClick={() => setPage('properties')}>
                Browser back to details
            </button>
            {children}
        </StaffContentNavigationContext.Provider>
    );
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
    const input = screen.getByRole('textbox', { name: 'Native lesson field' });
    expect(fireEvent.keyDown(input, { key: 'z', ctrlKey: true })).toBe(true);
    expect(value.history.undo).not.toHaveBeenCalled();
});

it('protects authored history while preview is active and restores it on return to editing', () => {
    const value = props();
    const view = render(<LessonEditor {...value} />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit lesson slides' }));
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
            <LessonNavigation>
                <LessonEditor
                    {...value}
                    text={text}
                    onChange={setText}
                    workflow={{ saveDraft: () => saved(text), cancel: value.workflow.cancel }}
                />
            </LessonNavigation>
        );
    }
    const view = render(<Host />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit lesson slides' }));
    const row = view.container.querySelector('[data-outline-block="color"]');
    if (!row) throw new Error('Missing practice choice in the outline');
    fireEvent.click(row);
    fireEvent.change(screen.getByLabelText('Choice 1 label'), { target: { value: 'Sky blue' } });
    fireEvent.click(screen.getByRole('button', { name: 'Browser back to details' }));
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

it('keeps lesson details separate from slide settings while both edit the same retained draft', async () => {
    const value = props();
    function Host() {
        const [title, setTitle] = useState('Retained lesson');
        const [text, setText] = useState(value.text);
        return (
            <LessonNavigation>
                <LessonEditor
                    {...value}
                    text={text}
                    onChange={setText}
                    properties={
                        <input
                            aria-label="Lesson title"
                            value={title}
                            onChange={(event) => setTitle(event.target.value)}
                        />
                    }
                />
            </LessonNavigation>
        );
    }
    const confirm = vi.spyOn(window, 'confirm');
    render(<Host />);
    expect(screen.queryByRole('tab', { name: 'Canvas' })).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'Lesson title' }), {
        target: { value: 'Edited lesson' },
    });
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Edit lesson slides' }));
    });
    expect(screen.queryByRole('textbox', { name: 'Lesson title' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit lesson details' })).not.toBeInTheDocument();
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Add slide' }));
    });
    expect(screen.getByRole('button', { name: 'Reorder slide 2' })).toBeInTheDocument();
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Browser back to details' }));
    });
    expect(screen.getByRole('textbox', { name: 'Lesson title' })).toHaveValue('Edited lesson');
    expect(screen.queryByRole('tab', { name: 'Canvas' })).not.toBeInTheDocument();
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Edit lesson slides' }));
    });
    expect(screen.getByRole('button', { name: 'Reorder slide 2' })).toBeInTheDocument();
    expect(confirm).not.toHaveBeenCalled();
});

it('preserves slide preview independently of lesson detail history', () => {
    const value = props();
    render(
        <LessonNavigation>
            <LessonEditor {...value} />
        </LessonNavigation>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Edit lesson slides' }));
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Browser back to details' }));
    expect(screen.getByRole('button', { name: 'Undo' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Edit lesson slides' }));
    expect(screen.getByRole('button', { name: 'Back to editing' })).toBeInTheDocument();
});

it('retains an invalid slide inspector across history navigation and reveals it when saving lesson details', async () => {
    const document = createSlideDocument();
    const slideId = requiredFixture(document.lesson.slides[0], 'first slide').id;
    const choice = createBootstrapBlock('PracticeSelect', 'retained-choice');
    choice.props.options = [
        { label: 'Blue', value: 'blue' },
        { label: 'Red', value: 'red' },
    ];
    requiredFixture(document.content[slideId], 'first content').content = [choice];
    const value = props();
    function Host() {
        const [text, setText] = useState(JSON.stringify(document));
        return (
            <LessonNavigation initialPage="slides">
                <LessonEditor
                    {...value}
                    text={text}
                    onChange={setText}
                    properties={<input aria-label="Lesson title" defaultValue="Retained" />}
                />
            </LessonNavigation>
        );
    }
    const view = render(<Host />);
    const row = view.container.querySelector('[data-outline-block="retained-choice"]');
    if (!row) throw new Error('Missing retained choice');
    fireEvent.click(row);
    fireEvent.change(screen.getByLabelText('Choice 1 value'), { target: { value: 'red' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(value.workflow.saveDraft).not.toHaveBeenCalled();
    expect(screen.getByRole('group', { name: 'Choices' })).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Browser back to details' }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit lesson slides' }));
    expect(screen.getByLabelText('Choice 1 value')).toBeVisible();
    expect(screen.getByLabelText('Choice 1 value')).toHaveValue('red');
    fireEvent.click(screen.getByRole('button', { name: 'Browser back to details' }));
    expect(screen.getByRole('textbox', { name: 'Lesson title' })).toBeVisible();
    expect(screen.queryByLabelText('Choice 1 value')).not.toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(value.workflow.saveDraft).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Choice 1 value')).toBeVisible();
    expect(screen.getByLabelText('Choice 1 value')).toHaveValue('red');
    await act(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));
    await waitFor(() => expect(screen.getByRole('group', { name: 'Choices' })).toHaveFocus());
});

it('pauses retained slide playback when the lesson details page becomes active', async () => {
    const value = props();
    render(
        <LessonNavigation>
            <LessonEditor {...value} properties={<p>Lesson details</p>} />
        </LessonNavigation>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Edit lesson slides' }));
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Browser back to details' }));
    expect(screen.getByText('Lesson details')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Pause' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Edit lesson slides' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: 'Pause' })).not.toBeInTheDocument();
});

it('shows host theme controls only when the host supplies that capability', async () => {
    const change = vi.fn();
    const value = props();
    const view = render(
        <LearningAppearanceContext.Provider value={{ colorScheme: 'light' }}>
            <LessonEditor {...value} />
        </LearningAppearanceContext.Provider>,
    );
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Edit lesson slides' }));
    });
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Layout' }));
    });
    expect(screen.queryByRole('menuitem', { name: 'Theme' })).not.toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Variant' })).not.toBeInTheDocument();
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Layout' }));
    });
    await act(async () => {
        view.rerender(
            <LearningAppearanceContext.Provider
                value={{
                    colorScheme: 'light',
                    editorTheme: {
                        themes: ['Sandstone', 'Flatly'],
                        theme: 'Sandstone',
                        mode: 'light',
                        onThemeChange: change,
                        onModeChange: vi.fn(),
                    },
                }}
            >
                <LessonEditor {...value} />
            </LearningAppearanceContext.Provider>,
        );
    });
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Layout' }));
    });
    await act(async () => {
        fireEvent.click(screen.getByRole('menuitem', { name: 'Theme' }));
    });
    await act(async () => {
        fireEvent.click(screen.getByRole('menuitemradio', { name: 'Flatly' }));
    });
    expect(change).toHaveBeenCalledWith('Flatly');
});
