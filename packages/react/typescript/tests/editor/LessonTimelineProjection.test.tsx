import { requiredFixture } from './requiredFixture.js';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type {
    LessonSlideDocumentInput,
    SlideCursorEvent,
} from '@signalsafe/learning-core/content/lessonContracts/types';
import { atPath } from '@signalsafe/content-editor-react/NumericDraftField';
import { projectAuthoringNumbers } from '../../src/lessons/editor/authoringNumbers.js';
import { LessonDocumentEditor } from '../../src/lessons/editor/LessonDocumentEditor.js';
import { createLessonSimulatorSnapshot } from '../../src/lessons/editor/LessonSimulatorLibrary.js';
import { createSlideDocument } from '../../src/lessons/editor/slideDocument.js';
import { useContentHistory } from '@signalsafe/content-editor-react/useContentHistory';

vi.mock('@signalsafe/content-editor-react/MarkdownEditor', () => ({
    MarkdownEditor: ({
        label,
        markdown,
        onChange,
    }: {
        label: string;
        markdown: string;
        onChange: (value: string) => void;
    }) => (
        <textarea
            aria-label={label}
            value={markdown}
            onChange={(event) => onChange(event.target.value)}
        />
    ),
}));

afterEach(cleanup);

function cursorDocument() {
    const document = createSlideDocument();
    document.version = 3;
    document.lesson.format = 'deliveryplus-slides-v3';
    document.narration.enabled = false;
    const slide = document.lesson.slides[0];
    if (!slide) throw new Error('Missing fixture slide');
    const move: SlideCursorEvent = {
        id: 'short-cursor',
        atMs: 0,
        command: 'cursor',
        durationMs: 500,
        click: true,
        from: { kind: 'component', componentId: 'heading' },
        to: { kind: 'component', componentId: 'heading' },
        color: '#123456',
        rotationDegrees: 0,
    };
    slide.events = [move];
    requiredFixture(document.content[slide.id], 'document.content[slide.id]').content = [
        { type: 'Heading', props: { id: 'heading', text: 'Visible anchor' } },
    ];
    return document;
}

function numericDraft(
    durationMs: unknown,
    rotationDegrees: unknown,
    slideDurationMs: unknown = 16000,
) {
    const document = cursorDocument();
    const slide = document.lesson.slides[0];
    if (!slide) throw new Error('Missing fixture slide');
    return {
        ...document,
        lesson: {
            ...document.lesson,
            slides: [
                {
                    ...slide,
                    durationMs: slideDurationMs,
                    events: [{ ...slide.events[0], durationMs, rotationDegrees }],
                },
            ],
        },
    };
}

const durationPath = ['lesson', 'slides', 0, 'events', 0, 'durationMs'];
const rotationPath = ['lesson', 'slides', 0, 'events', 0, 'rotationDegrees'];

it.each([100, 500, 999])(
    'keeps a valid %ims cursor exact across safe numeric projection',
    (duration) => {
        const draft = numericDraft(duration, -90);
        const projection = projectAuthoringNumbers(draft);
        expect(atPath(projection.projected, durationPath)).toBe(duration);
        expect(projection.projected).toEqual(draft);
        expect(projection.preserve(projection.projected)).toEqual(draft);
    },
);

it.each([99, 120001, 500.5, '', null, true])(
    'projects invalid cursor duration %j safely while preserving the raw draft',
    (duration) => {
        const draft = numericDraft(duration, 0);
        const projection = projectAuthoringNumbers(draft);
        expect(atPath(projection.projected, durationPath)).toBe(1000);
        expect(projection.preserve(projection.projected)).toEqual(draft);
    },
);

it.each([-180, -90, 0, 180])('retains valid cursor rotation %i', (rotation) => {
    const draft = numericDraft(500, rotation);
    expect(atPath(projectAuthoringNumbers(draft).projected, rotationPath)).toBe(rotation);
});

it.each([-181, 181, 1.5, '', null])(
    'projects invalid cursor rotation %j to zero without discarding its raw text',
    (rotation) => {
        const draft = numericDraft(500, rotation);
        const projection = projectAuthoringNumbers(draft);
        expect(atPath(projection.projected, rotationPath)).toBe(0);
        expect(projection.preserve(projection.projected)).toEqual(draft);
    },
);

it('keeps the existing slide duration minimum and fallback distinct from short cursor motion', () => {
    const draft = numericDraft(500, 0, 500);
    const projection = projectAuthoringNumbers(draft);
    expect(atPath(projection.projected, ['lesson', 'slides', 0, 'durationMs'])).toBe(16000);
    expect(atPath(projection.projected, durationPath)).toBe(500);
    expect(projection.preserve(projection.projected)).toEqual(draft);
});

function editor(initial: LessonSlideDocumentInput) {
    let raw = JSON.stringify(initial);
    function Editor() {
        const history = useContentHistory(JSON.stringify(initial));
        raw = history.value;
        return (
            <>
                <button onClick={history.undo}>Undo timeline edit</button>
                <button onClick={history.redo}>Redo timeline edit</button>
                <LessonDocumentEditor
                    text={history.value}
                    onChange={history.change}
                    properties={<p>Lesson properties</p>}
                />
            </>
        );
    }
    const view = render(<Editor />);
    return { ...view, raw: () => raw };
}

it('renders a short whole-slide cursor in the actual document editor without false bounds errors or blocked Play', () => {
    const initial = cursorDocument();
    const state = editor(initial);
    expect(screen.getByRole('button', { name: 'Play' })).toBeEnabled();
    expect(
        screen.queryByText(/motion and its click ring must finish within this slide/i),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Select timeline event 1' })).toBeInTheDocument();
    expect(state.raw()).toBe(JSON.stringify(initial));
});

function navigationDocument() {
    const document = cursorDocument();
    const slide = document.lesson.slides[0];
    if (!slide) throw new Error('Missing fixture slide');
    slide.events = [
        {
            id: 'exact-email',
            command: 'navigate',
            atMs: 500,
            destination: {
                app: 'email',
                screen: 'detail',
                target: { kind: 'email', id: 'first-email' },
            },
        },
    ];
    requiredFixture(document.content[slide.id], 'document.content[slide.id]').root.props.simulator =
        {
            visible: true,
            size: 'medium',
            position: 'right',
            snapshot: createLessonSimulatorSnapshot(
                {
                    entry_point: { app: 'home', screen: 'home' },
                    email: {
                        messages: [
                            {
                                id: 'first-email',
                                folder_id: 'inbox',
                                subject: 'First saved mail',
                                from: 'first@example.test',
                                body: 'First complete selected body.',
                            },
                            {
                                id: 'second-email',
                                folder_id: 'inbox',
                                subject: 'Second saved mail',
                                from: 'second@example.test',
                                body: 'Second complete selected body.',
                            },
                        ],
                    },
                },
                { annotation: 'Keep this full source metadata' },
                {
                    kind: 'staff-draft',
                    draft_id: '48d1d49b-284c-4b81-bce4-8129e146c331',
                    template_id: '48d1d49b-284c-4b81-bce4-8129e146c332',
                    updated_at: '2026-11-15T12:00:00Z',
                    name: 'Immutable selected source',
                },
            ),
        };
    return document;
}

it('rebuilds an already-active exact destination after an authoring edit and undo/redo while preserving source and playhead', async () => {
    const initial = navigationDocument();
    const slide = initial.lesson.slides[0];
    if (!slide) throw new Error('Missing fixture slide');
    const originalSnapshot = JSON.stringify(
        requiredFixture(initial.content[slide.id], 'initial.content[slide.id]').root.props.simulator
            .snapshot,
    );
    const state = editor(initial);
    const device = state.container.querySelector('.lesson-slide-device');
    if (!(device instanceof HTMLElement)) throw new Error('Missing actual shared simulator');
    fireEvent.change(screen.getByRole('slider', { name: 'Slide time' }), {
        target: { value: '1000' },
    });
    await waitFor(() =>
        expect(device.querySelector('.prototype-message-body')).toHaveTextContent(
            'First complete selected body.',
        ),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Select timeline event 1' }));
    const destination = await screen.findByRole('combobox', { name: 'Event 1 destination' });
    const second = within(destination).getByRole('option', {
        name: 'Email · Second saved mail (second-email)',
    });
    fireEvent.change(destination, { target: { value: second.getAttribute('value') } });
    await waitFor(() =>
        expect(device.querySelector('.prototype-message-body')).toHaveTextContent(
            'Second complete selected body.',
        ),
    );
    expect(screen.getByRole('slider', { name: 'Slide time' })).toHaveValue('1000');
    fireEvent.click(screen.getByRole('button', { name: 'Undo timeline edit' }));
    await waitFor(() =>
        expect(device.querySelector('.prototype-message-body')).toHaveTextContent(
            'First complete selected body.',
        ),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Redo timeline edit' }));
    await waitFor(() =>
        expect(device.querySelector('.prototype-message-body')).toHaveTextContent(
            'Second complete selected body.',
        ),
    );
    expect(screen.getByRole('slider', { name: 'Slide time' })).toHaveValue('1000');
    const reopened: LessonSlideDocumentInput = JSON.parse(state.raw());
    expect(
        JSON.stringify(
            requiredFixture(reopened.content[slide.id], 'reopened.content[slide.id]').root.props
                .simulator.snapshot,
        ),
    ).toBe(originalSnapshot);
});
