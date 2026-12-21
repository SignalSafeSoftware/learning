import { renderAuthoring as render } from './authoringRenderFixture.js';
import { toCanvasData, fromCanvasData } from '../../src/lessons/editor/PuckCanvasAdapter.js';
import { LessonPublicationForm } from '../../src/lessons/LessonPublicationForm.js';
import { StaffContentNavigationContext } from '../../src/authoring/StaffContentNavigation.js';
import { useState } from 'react';
import { act, fireEvent, renderHook, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LessonDocumentEditor } from '../../src/lessons/editor/LessonDocumentEditor.js';
import {
    createSlideDocument,
    slideDocumentSchema,
} from '../../src/lessons/editor/slideDocument.js';
import { useContentHistory } from '@signalsafe/content-editor-react/useContentHistory';
import { projectAuthoringNumbers } from '../../src/lessons/editor/authoringNumbers.js';
import {
    blockFamily,
    blockLabel,
    blockText,
    duplicateBlocks,
} from '@signalsafe/content-editor-react/authoringActions';
import { useLessonDraftSave } from '../../src/lessons/editor/useLessonDraftSave.js';
import { StaffDraftRecovery } from '../../src/authoring/authoringRecovery.js';
import { ContentFixtureClient as StaffClient } from './ContentFixtureClient.js';
import { withAuthoring } from './staffAuthoringServer.js';
import { lessonDraft } from '../../src/lessons/lessonDraft.js';
import type { StaffLessonDraftInput } from '@signalsafe/learning-core/contracts/authoring/types';

vi.mock('../../src/authoring/CategoriesSelect.js', () => ({
    CategoriesSelect: () => (
        <select aria-label="Category">
            <option>Security</option>
        </select>
    ),
}));
vi.mock('../../src/lessons/editor/SlideSimulator.js', () => ({
    SlideSimulator: () => null,
}));
vi.mock('@signalsafe/content-editor-react/MarkdownEditor', () => ({
    MarkdownEditor: ({
        label,
        markdown,
        onChange,
    }: {
        label: string;
        markdown: string;
        onChange: (text: string) => void;
    }) => (
        <textarea
            aria-label={label}
            value={markdown}
            onChange={(event) => onChange(event.target.value)}
        />
    ),
}));
afterEach(() => vi.useRealTimers());

function editor(initial = createSlideDocument()) {
    let text = JSON.stringify(initial);
    function Editor() {
        const history = useContentHistory(JSON.stringify(initial));
        text = history.value;
        return (
            <>
                <button onClick={history.undo} disabled={!history.canUndo}>
                    Undo
                </button>
                <button onClick={history.redo} disabled={!history.canRedo}>
                    Redo
                </button>
                <LessonDocumentEditor
                    text={history.value}
                    onChange={history.change}
                    properties={<p>Lesson metadata</p>}
                />
            </>
        );
    }
    const view = render(<Editor />);
    return {
        ...view,
        text: () => text,
        document: () => slideDocumentSchema.parse(JSON.parse(text)),
    };
}
function savedDocument(): StaffLessonDraftInput {
    return {
        ...lessonDraft(),
        kind: 'lesson',
        category_snapshots: [],
        source_release_id: null,
        content_json: createSlideDocument(),
        content_json_text: '{}',
    };
}

describe('lesson editing confidence', () => {
    it('restores deleted slides and redo, while a new edit clears redo', async () => {
        const state = editor();
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Add slide' }));
        });
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Remove slide' }));
        });
        expect(state.document().lesson.slides).toHaveLength(1);
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
        });
        expect(state.document().lesson.slides).toHaveLength(2);
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Redo' }));
        });
        expect(state.document().lesson.slides).toHaveLength(1);
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
        });
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Add slide' }));
        });
        expect(screen.getByRole('button', { name: 'Redo' })).toBeDisabled();
    });
    it('duplicates whole layout families with new identities', () => {
        const document = createSlideDocument();
        const id = document.lesson.slides[0]?.id ?? '';
        const blocks = [
            { type: 'Row' as const, props: { id: 'row', gap: 3, alignment: 'start' as const } },
            {
                type: 'Column' as const,
                props: { id: 'col', parentId: 'row', width: 6, mobileWidth: 12 },
            },
            { type: 'Paragraph' as const, props: { id: 'text', parentId: 'col', text: 'Keep me' } },
            {
                type: 'Paragraph' as const,
                props: { id: 'second', parentId: 'col', text: 'Second' },
            },
        ];
        const original = {
            root: {
                props: {
                    title: 'Layout',
                    simulator: {
                        visible: false,
                        position: 'right' as const,
                        size: 'medium' as const,
                    },
                },
            },
            content: blocks,
        };
        const canvas = toCanvasData(original);
        expect(canvas.content).toEqual([]);
        expect(canvas.root.props?.slideBlocks.map((block) => block.props.id)).toEqual(['row']);
        expect(fromCanvasData(canvas, original)).toEqual(original);
        const reorderedCanvas = structuredClone(canvas);
        const column = reorderedCanvas.root.props?.slideBlocks[0]?.props.childBlocks?.[0];
        if (!column?.props.childBlocks) throw new Error('Missing projected column slot');
        column.props.childBlocks.reverse();
        const reordered = fromCanvasData(reorderedCanvas, original);
        expect(
            reordered?.content
                .filter((block) => block.type === 'Paragraph')
                .map((block) => block.props.id),
        ).toEqual(['second', 'text']);
        const copied = duplicateBlocks(blockFamily(blocks, 'row'));
        expect(copied).toHaveLength(4);
        expect(
            copied.every((block) => !blocks.some((old) => old.props.id === block.props.id)),
        ).toBe(true);
        expect(
            slideDocumentSchema.safeParse({
                ...document,
                content: { [id]: { ...document.content[id], content: copied } },
            }).success,
        ).toBe(true);
    });
    it('preserves cleared numeric input through other changes, undo, and reopen', () => {
        const state = editor();
        fireEvent.change(screen.getByRole('spinbutton', { name: 'Duration (seconds)' }), {
            target: { value: '' },
        });
        expect(screen.getByRole('spinbutton', { name: 'Duration (seconds)' })).toHaveValue(null);
        expect(screen.getByRole('button', { name: 'Preview' })).toBeDisabled();
        expect(screen.getByRole('button', { name: /^Play$/ })).toBeDisabled();
        fireEvent.click(screen.getByRole('button', { name: 'Add slide' }));
        const incomplete = state.text();
        expect(incomplete).toContain('"durationMs": ""');
        fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
        expect(state.text()).toContain('"durationMs": ""');
        state.unmount();
        function Reopen() {
            const [text, setText] = useState(incomplete);
            return <LessonDocumentEditor text={text} onChange={setText} properties={null} />;
        }
        render(<Reopen />);
        expect(screen.getByRole('spinbutton', { name: 'Duration (seconds)' })).toHaveValue(null);
        fireEvent.change(screen.getByRole('spinbutton', { name: 'Duration (seconds)' }), {
            target: { value: '20' },
        });
        expect(screen.getByRole('button', { name: 'Preview' })).toBeEnabled();
    });
    it('keeps invalid callout timing editable and selects its field from Issues', () => {
        const state = editor();
        fireEvent.click(screen.getByRole('button', { name: '3. Callout' }));
        fireEvent.change(screen.getByRole('spinbutton', { name: 'Show at (seconds)' }), {
            target: { value: '15' },
        });
        expect(state.text()).toContain('"showAfterSeconds": 15');
        const issues = screen.getByLabelText('Issues');
        fireEvent.click(within(issues).getByRole('button', { name: /Hide time must be later/ }));
        expect(screen.getByRole('spinbutton', { name: 'Hide at (seconds)' })).toHaveFocus();
        fireEvent.change(screen.getByRole('spinbutton', { name: 'Hide at (seconds)' }), {
            target: { value: '20' },
        });
        expect(state.document()).toBeDefined();
    });
    it('duplicates a slide, exposes lesson-wide warnings, and previews without authoring controls', async () => {
        const state = editor(createSlideDocument('Long narration '.repeat(50)));
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Duplicate slide' }));
        });
        expect(state.document().lesson.slides).toHaveLength(2);
        const issues = screen.getByLabelText('Issues');
        expect(within(issues).getAllByRole('button', { name: /Slide 1/ })).toHaveLength(2);
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Canvas settings' }));
        });
        const width = screen.getByRole('combobox', { name: 'Canvas width' });
        const mobile = within(width).getByRole('option', { name: 'xs (<576px)' });
        await act(async () => {
            fireEvent.change(width, { target: { value: mobile.getAttribute('value') } });
        });
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Canvas settings' }));
        });
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
        });
        expect(
            screen.queryByRole('complementary', { name: 'Slide inspector' }),
        ).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Add slide' })).not.toBeInTheDocument();
        expect(document.querySelector('.lesson-preview-mobile')).toBeInTheDocument();
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Back to editing' }));
        });
        expect(screen.getByRole('complementary', { name: 'Slide inspector' })).toBeInTheDocument();
    });
    it('remaps unfinished numeric values by identity after deleting or moving siblings', () => {
        const raw = {
            lesson: {
                slides: [
                    { id: 'a', durationMs: '' },
                    { id: 'b', durationMs: 16000 },
                ],
            },
        };
        const projected = projectAuthoringNumbers(raw);
        expect(
            projected.preserve({ lesson: { slides: [{ id: 'b', durationMs: 16000 }] } }),
        ).toEqual({ lesson: { slides: [{ id: 'b', durationMs: 16000 }] } });
        expect(
            projected.preserve({
                lesson: {
                    slides: [
                        { id: 'b', durationMs: 16000 },
                        { id: 'a', durationMs: 16000 },
                    ],
                },
            }),
        ).toEqual({
            lesson: {
                slides: [
                    { id: 'b', durationMs: 16000 },
                    { id: 'a', durationMs: '' },
                ],
            },
        });
    });
});

describe('lesson autosave', () => {
    it('acknowledges the sent snapshot and saves newer typing afterward without overlap', async () => {
        vi.useFakeTimers();
        let release: (() => void) | undefined;
        const wire = withAuthoring(vi.fn<typeof fetch>());
        const fetcher = vi.fn<typeof fetch>().mockImplementation(async (path, options) => {
            if (fetcher.mock.calls.length === 1)
                await new Promise<void>((resolve) => {
                    release = resolve;
                });
            return wire(path, options);
        });
        const retained = new StaffDraftRecovery(new StaffClient(fetcher));
        const initial = savedDocument();
        const { result, rerender, unmount } = renderHook(
            ({ document }) => useLessonDraftSave(retained, document, true),
            { initialProps: { document: initial } },
        );
        rerender({ document: { ...initial, title: 'First' } });
        await act(async () => {
            await vi.advanceTimersByTimeAsync(2000);
        });
        expect(fetcher).toHaveBeenCalledOnce();
        rerender({ document: { ...initial, title: 'Second' } });
        await act(async () => {
            release?.();
            await vi.advanceTimersByTimeAsync(0);
        });
        expect(result.current.dirty).toBe(true);
        await act(async () => {
            await vi.advanceTimersByTimeAsync(2000);
        });
        expect(fetcher).toHaveBeenCalledTimes(2);
        expect(result.current.dirty).toBe(false);
        expect(JSON.parse(String(fetcher.mock.calls[1]?.[1]?.body)).document.title).toBe('Second');
        unmount();
    });
    it('stops after an uncertain save and retries that exact snapshot before newer text', async () => {
        vi.useFakeTimers();
        const wire = withAuthoring(vi.fn<typeof fetch>());
        const fetcher = vi
            .fn<typeof fetch>()
            .mockRejectedValueOnce(new TypeError('offline'))
            .mockImplementation(wire);
        const retained = new StaffDraftRecovery(new StaffClient(fetcher));
        const initial = savedDocument();
        const { result, rerender } = renderHook(
            ({ document }) => useLessonDraftSave(retained, document, true),
            { initialProps: { document: initial } },
        );
        rerender({ document: { ...initial, title: 'First' } });
        await act(async () => {
            await vi.advanceTimersByTimeAsync(2000);
        });
        expect(result.current.failed).toBe(true);
        rerender({ document: { ...initial, title: 'Second' } });
        await act(async () => {
            await vi.advanceTimersByTimeAsync(10000);
        });
        expect(fetcher).toHaveBeenCalledOnce();
        await act(async () => {
            await result.current.save({ ...initial, title: 'Second' });
        });
        expect(fetcher.mock.calls[1]?.[1]?.body).toBe(fetcher.mock.calls[0]?.[1]?.body);
        expect(result.current.dirty).toBe(true);
        await act(async () => {
            await vi.advanceTimersByTimeAsync(2000);
        });
        expect(result.current.dirty).toBe(false);
    });
});

it('plays the whole preview once and stops after the final slide', async () => {
    vi.useFakeTimers();
    const initial = createSlideDocument();
    initial.narration.enabled = false;
    initial.lesson.slides = initial.lesson.slides.map((slide) => ({ ...slide, durationMs: 1000 }));
    editor(initial);
    fireEvent.click(screen.getByRole('button', { name: 'Duplicate slide' }));
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    fireEvent.click(screen.getByRole('button', { name: /^Play$/ }));
    expect(
        document.querySelector('.editor-collection-select[aria-current="step"]'),
    ).not.toHaveTextContent('(copy)');
    expect(screen.queryByRole('button', { name: 'Play from beginning' })).not.toBeInTheDocument();
    expect(
        screen.queryByRole('button', { name: 'Play from current slide' }),
    ).not.toBeInTheDocument();
    for (let frame = 0; frame < 160; frame++)
        await act(async () => {
            await vi.advanceTimersByTimeAsync(20);
        });
    expect(
        document.querySelector('.editor-collection-select[aria-current="step"]'),
    ).toHaveTextContent('(copy)');
    expect(screen.getByRole('button', { name: /^Play$/ })).toBeInTheDocument();
});

it('supports arrow-key tab navigation and keeps unsafe JSON recoverable', () => {
    editor();
    const canvas = screen.getByRole('tab', { name: 'Canvas' });
    fireEvent.keyDown(canvas, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Settings' })).toHaveFocus();
    expect(screen.getByText('Lesson metadata')).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Settings' }), { key: 'End' });
    expect(screen.queryByRole('button', { name: 'Advanced JSON' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Lesson content JSON')).toBeInTheDocument();
});

it('lets a corrected draft save after a definite input rejection', async () => {
    vi.useFakeTimers();
    const fetcher = vi.fn<typeof fetch>().mockImplementation(withAuthoring(vi.fn<typeof fetch>()));
    const retained = new StaffDraftRecovery(new StaffClient(fetcher));
    const initial = savedDocument();
    const { result, rerender } = renderHook(
        ({ document }) => useLessonDraftSave(retained, document, true),
        { initialProps: { document: initial } },
    );
    rerender({ document: { ...initial, minutes: '123456' } });
    await act(async () => {
        await vi.advanceTimersByTimeAsync(2000);
    });
    expect(result.current.failed).toBe(true);
    expect(fetcher).not.toHaveBeenCalled();
    rerender({ document: { ...initial, minutes: '12' } });
    await act(async () => {
        await result.current.save({ ...initial, minutes: '12' });
    });
    expect(result.current.failed).toBe(false);
    expect(result.current.dirty).toBe(false);
});

it('preserves malformed or unsafe hierarchy JSON without rendering a recursive tree', () => {
    const initial = createSlideDocument();
    const id = initial.lesson.slides[0]?.id ?? '';
    const content = initial.content[id];
    if (!content) throw new Error('Missing fixture content');
    content.content = [
        { type: 'Row', props: { id: 'same', gap: 3, alignment: 'start' } },
        { type: 'Column', props: { id: 'same', parentId: 'same', width: 6, mobileWidth: 12 } },
    ];
    render(
        <LessonDocumentEditor
            text={JSON.stringify(initial)}
            onChange={vi.fn()}
            properties={null}
        />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Block identities must be unique');
    expect(screen.getByLabelText('Lesson content JSON')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Slide canvas' })).not.toBeInTheDocument();
});

it('keeps the editor, focused field, and undo history through autosave', async () => {
    const savedDraft = vi.fn();
    const api = new StaffClient(withAuthoring(vi.fn<typeof fetch>()));
    render(
        <StaffContentNavigationContext.Provider
            value={{
                route: { type: 'new', kind: 'lesson', page: 'properties' },
                setTitle: vi.fn(),
                changePage: vi.fn(),
                editRelease: vi.fn(),
                previewRelease: vi.fn(),
                savedDraft,
                allowDeparture: vi.fn(),
                departureAllowed: () => false,
            }}
        >
            <LessonPublicationForm
                api={api}
                onBack={vi.fn()}
                onFailure={vi.fn()}
                onPublished={vi.fn()}
            />
        </StaffContentNavigationContext.Provider>,
    );
    expect(screen.queryByRole('region', { name: 'Lesson slides' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('toolbar', { name: 'Lesson actions' })).toHaveLength(1);
    const title = screen.getByRole('textbox', { name: 'Lesson title' });
    fireEvent.change(title, { target: { value: 'Walkthrough' } });
    expect(fireEvent.keyDown(title, { key: 'z', ctrlKey: true })).toBe(true);
    expect(title).toHaveValue('Walkthrough');
    fireEvent.keyDown(screen.getByRole('button', { name: 'Undo' }), { key: 'z', ctrlKey: true });
    expect(title).toHaveValue('');
    fireEvent.keyDown(screen.getByRole('button', { name: 'Redo' }), {
        key: 'z',
        ctrlKey: true,
        shiftKey: true,
    });
    expect(title).toHaveValue('Walkthrough');
    title.focus();
    await waitFor(() => expect(savedDraft).toHaveBeenCalledWith(expect.any(String)), {
        timeout: 5000,
    });
    expect(screen.queryByText(/^Saved at /)).not.toBeInTheDocument();
    expect(title).toHaveFocus();
    expect(screen.queryByRole('button', { name: 'Open saved draft' })).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Lesson title' })).toBe(title);
    expect(
        within(screen.getByRole('toolbar', { name: 'Lesson actions' })).getByRole('button', {
            name: 'Edit lesson slides',
        }),
    ).toBeInTheDocument();
    expect(savedDraft).toHaveBeenCalledWith(expect.any(String));
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(title).toHaveValue('');
    fireEvent.click(screen.getByRole('button', { name: 'Redo' }));
    expect(savedDraft).toHaveBeenCalledWith(expect.any(String));
});

it('restores an explicitly saved empty JSON buffer without replacing it with generated content', () => {
    const draft = { ...savedDocument(), content_json_text: '' };
    render(
        <LessonPublicationForm
            api={new StaffClient(vi.fn<typeof fetch>())}
            recovery={{
                draft_id: '00000000-0000-4000-8000-000000000001',
                actor_id: '43001',
                state: 'editing',
                document: draft,
                command: null,
                receipt: null,
                created_at: '2026-11-13T00:00:00Z',
                updated_at: '2026-11-13T00:00:00Z',
            }}
            onBack={vi.fn()}
            onFailure={vi.fn()}
            onPublished={vi.fn()}
        />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Edit lesson slides' }));
    expect(screen.getByLabelText('Lesson content JSON')).toHaveValue('');
});

it('reopens template layouts after duplicate, delete, undo and redo and previews without selection chrome', async () => {
    const state = editor();
    fireEvent.click(screen.getByRole('button', { name: 'Templates' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Comparison' }));
    expect(state.document().lesson.slides).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: '2. Row' }));
    fireEvent.click(screen.getByRole('button', { name: 'Duplicate component' }));
    const slideId = state.document().lesson.slides[1]?.id;
    if (!slideId) throw new Error('Missing template slide');
    expect(
        state.document().content[slideId]?.content.filter((block) => block.type === 'Row'),
    ).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Delete block' }));
    expect(
        state.document().content[slideId]?.content.filter((block) => block.type === 'Row'),
    ).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(
        state.document().content[slideId]?.content.filter((block) => block.type === 'Row'),
    ).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Redo' }));
    expect(
        state.document().content[slideId]?.content.filter((block) => block.type === 'Row'),
    ).toHaveLength(1);
    const saved = state.document();
    state.unmount();
    const reopened = editor(saved);
    fireEvent.click(screen.getByRole('button', { name: '02 Compare your options' }));
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    const status = screen.getByRole('navigation', { name: 'Component selection' });
    for (const button of status.querySelectorAll('.editor-path-link'))
        expect(button).toBeDisabled();
    expect(within(status).queryByRole('button', { name: 'Keyboard shortcuts' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Keyboard shortcuts' })).toBeEnabled();
    expect(document.querySelector('[data-selected="true"]')).not.toBeInTheDocument();
    expect(screen.getByText('Option A', { selector: 'h2' })).toBeInTheDocument();
    expect(screen.getByText('Option B', { selector: 'h2' })).toBeInTheDocument();
    expect(reopened.document()).toEqual(saved);
});

it('enters Preview on Play, applies callout timing, and returns to editable content', () => {
    const state = editor();
    const original = state.text();
    fireEvent.click(screen.getByRole('button', { name: '3. Callout' }));
    fireEvent.click(screen.getByRole('button', { name: /^Play$/ }));
    expect(screen.getByRole('button', { name: 'Back to editing' })).toBeInTheDocument();
    expect(
        screen.queryByRole('complementary', { name: 'Slide inspector' }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Pause$/ }));
    const callout = () => document.querySelector('aside[data-narration-segment="timed"]');
    expect(callout()).toHaveAttribute('hidden');
    fireEvent.change(screen.getByRole('slider', { name: 'Slide time' }), {
        target: { value: '6000' },
    });
    expect(callout()).not.toHaveAttribute('hidden');
    fireEvent.change(screen.getByRole('slider', { name: 'Slide time' }), {
        target: { value: '13000' },
    });
    expect(callout()).toHaveAttribute('hidden');
    fireEvent.click(screen.getByRole('button', { name: 'Back to editing' }));
    expect(screen.getByRole('complementary', { name: 'Slide inspector' })).toBeInTheDocument();
    expect(document.querySelector('aside[data-narration-segment="timed"]')).not.toHaveAttribute(
        'hidden',
    );
    expect(screen.getByRole('button', { name: /^Play$/ })).toBeInTheDocument();
    expect(state.text()).toBe(original);
});

it('resumes paused lesson playback from the same slide and playhead', async () => {
    vi.useFakeTimers();
    const initial = createSlideDocument();
    initial.narration.enabled = false;
    initial.lesson.slides = initial.lesson.slides.map((slide) => ({ ...slide, durationMs: 1000 }));
    editor(initial);
    fireEvent.click(screen.getByRole('button', { name: 'Duplicate slide' }));
    fireEvent.click(screen.getByRole('button', { name: /^Play$/ }));
    for (let frame = 0; frame < 65; frame++)
        await act(async () => {
            await vi.advanceTimersByTimeAsync(20);
        });
    expect(
        document.querySelector('.editor-collection-select[aria-current="step"]'),
    ).toHaveTextContent('(copy)');
    fireEvent.click(screen.getByRole('button', { name: /^Pause$/ }));
    const time = screen.getByRole('slider', { name: 'Slide time' }).getAttribute('value');
    await act(async () => {
        await vi.advanceTimersByTimeAsync(500);
    });
    expect(screen.getByRole('slider', { name: 'Slide time' })).toHaveValue(time);
    fireEvent.click(screen.getByRole('button', { name: /^Play$/ }));
    expect(
        document.querySelector('.editor-collection-select[aria-current="step"]'),
    ).toHaveTextContent('(copy)');
    expect(screen.getByRole('slider', { name: 'Slide time' })).toHaveValue(time);
    for (let frame = 0; frame < 5; frame++)
        await act(async () => {
            await vi.advanceTimersByTimeAsync(20);
        });
    expect(
        Number(screen.getByRole('slider', { name: 'Slide time' }).getAttribute('value')),
    ).toBeGreaterThan(Number(time));
});

it('uses readable prose in rich-text outline summaries', () => {
    expect(blockText('<u>Underlined</u> **text** [link](https://example.com)')).toBe(
        'Underlined   text   link',
    );
    expect(blockLabel({ type: 'Heading', props: { id: 'heading', text: '<u>Heading</u>' } })).toBe(
        'Heading · Heading',
    );
});
