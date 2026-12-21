import { requiredFixture } from './requiredFixture.js';
import { chooseCanvasWidth } from './canvasMenuTesting.js';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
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
        onChange: (text: string) => void;
    }) => (
        <textarea
            aria-label={label}
            value={markdown}
            onChange={(event) => onChange(event.target.value)}
        />
    ),
}));

const NativeMutationObserver = MutationObserver;
const OBSERVER_LIMIT = 60;
let overlayMutationCallbacks = 0;
let blockedObserverLoop = false;
let frameId = 0;
let frames = new Map<number, FrameRequestCallback>();

beforeEach(() => {
    overlayMutationCallbacks = 0;
    blockedObserverLoop = false;
    frameId = 0;
    frames = new Map();
    vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((callback) => {
        const id = ++frameId;
        frames.set(id, callback);
        return id;
    });
    vi.spyOn(globalThis, 'cancelAnimationFrame').mockImplementation((id) => {
        frames.delete(id);
    });
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: HTMLElement,
    ) {
        if (this.dataset.blockId === 'heading') return new DOMRect(100, 100, 300, 60);
        if (this.dataset.simulatorAnchor === 'email-body') return new DOMRect(700, 200, 350, 180);
        if (this.dataset.simulatorAnchor === 'screen') return new DOMRect(650, 50, 450, 800);
        return new DOMRect(0, 0, 1200, 900);
    });
    // A failing observer/parent feedback loop must fail this test rather than freeze the runner.
    vi.stubGlobal(
        'MutationObserver',
        class implements MutationObserver {
            private readonly observer: MutationObserver;
            private canvas = false;
            constructor(callback: MutationCallback) {
                this.observer = new NativeMutationObserver((records) => {
                    if (this.canvas && ++overlayMutationCallbacks > OBSERVER_LIMIT) {
                        blockedObserverLoop = true;
                        this.observer.disconnect();
                        return;
                    }
                    callback(records, this);
                });
            }
            observe(target: Node, options?: MutationObserverInit) {
                this.canvas =
                    target instanceof HTMLElement &&
                    target.classList.contains('slide-editor-canvas');
                this.observer.observe(target, options);
            }
            disconnect() {
                this.observer.disconnect();
            }
            takeRecords() {
                return this.observer.takeRecords();
            }
        },
    );
});
afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.stubGlobal('MutationObserver', NativeMutationObserver);
});

function documentFixture() {
    const document = createSlideDocument();
    document.version = 3;
    document.lesson.format = 'deliveryplus-slides-v3';
    document.narration.enabled = false;
    const slide = document.lesson.slides[0];
    if (!slide) throw new Error('Missing slide');
    slide.transition = 'none';
    slide.events = [
        {
            id: 'open-email',
            atMs: 500,
            command: 'navigate',
            destination: {
                app: 'email',
                screen: 'detail',
                target: { kind: 'email', id: 'selected-email' },
            },
        },
        {
            id: 'cursor',
            atMs: 2000,
            command: 'cursor',
            durationMs: 1000,
            click: true,
            from: { kind: 'component', componentId: 'heading' },
            to: { kind: 'simulator', anchor: 'email-body', recordId: 'selected-email' },
            color: '#d13b7a',
            rotationDegrees: 45,
        },
    ];
    requiredFixture(document.content[slide.id], 'document.content[slide.id]').content = [
        { type: 'Heading', props: { id: 'heading', text: 'Whole-slide cursor anchor' } },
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
                                id: 'selected-email',
                                folder_id: 'inbox',
                                subject: 'Exact selected email',
                                from: 'sender@example.test',
                                body: 'Full selected email body at this timeline destination.',
                            },
                        ],
                    },
                },
                { source_note: 'Immutable full saved metadata' },
                {
                    kind: 'staff-draft',
                    draft_id: '48d1d49b-284c-4b81-bce4-8129e146c331',
                    template_id: '48d1d49b-284c-4b81-bce4-8129e146c332',
                    name: 'Saved source',
                    updated_at: '2026-11-15T12:00:00Z',
                },
            ),
        };
    return document;
}

function editor() {
    const initial = documentFixture();
    let raw = JSON.stringify(initial);
    function Editor() {
        const history = useContentHistory(JSON.stringify(initial));
        raw = history.value;
        return (
            <LessonDocumentEditor
                text={history.value}
                onChange={history.change}
                properties={<p>Lesson properties</p>}
            />
        );
    }
    const view = render(<Editor />);
    const device = () => {
        const element = view.container.querySelector('.lesson-slide-device');
        if (!(element instanceof HTMLElement)) throw new Error('Missing actual shared phone');
        return element;
    };
    return { ...view, initial, device, raw: () => raw };
}

async function frame(time: number) {
    await act(async () => {
        const pending = [...frames.values()];
        frames.clear();
        pending.forEach((callback) => callback(time));
    });
}

it('enters Preview at a paused active cursor time without a readiness/observer remount loop', async () => {
    const state = editor();
    let phoneMounts = 1;
    const mounts = new NativeMutationObserver((records) => {
        for (const record of records)
            for (const node of record.addedNodes)
                if (
                    node instanceof HTMLElement &&
                    (node.matches('.lesson-slide-device') ||
                        node.querySelector('.lesson-slide-device'))
                )
                    phoneMounts++;
    });
    mounts.observe(state.container, { childList: true, subtree: true });
    try {
        fireEvent.change(screen.getByRole('slider', { name: 'Slide time' }), {
            target: { value: '2500' },
        });
        await waitFor(() =>
            expect(state.device().querySelector('.prototype-message-body')).toHaveTextContent(
                'Full selected email body',
            ),
        );
        expect(state.device().querySelector('.prototype-message-body')).toHaveAttribute(
            'data-simulator-anchor',
            'email-body',
        );
        expect(state.device().querySelector('.prototype-message-body')).toHaveAttribute(
            'data-simulator-record-id',
            'selected-email',
        );
        await frame(0);
        fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
        await waitFor(() =>
            expect(screen.getByRole('button', { name: 'Back to editing' })).toBeInTheDocument(),
        );
        await frame(0);
        expect(blockedObserverLoop).toBe(false);
        expect(overlayMutationCallbacks).toBeLessThan(OBSERVER_LIMIT);
        expect(phoneMounts).toBeLessThanOrEqual(4);
        expect(state.device()).toHaveAttribute('data-lesson-navigation-ready', 'true');
        expect(state.container.querySelector('.lesson-demo-cursor')).toHaveAttribute(
            'data-progress',
            '0.5',
        );
        expect(screen.getByRole('slider', { name: 'Slide time' })).toHaveValue('2500');
        const previewPhone = state.device();
        fireEvent.change(screen.getByRole('slider', { name: 'Slide time' }), {
            target: { value: '3250' },
        });
        await frame(0);
        await waitFor(() =>
            expect(state.container.querySelector('.lesson-demo-click')).toHaveAttribute(
                'data-ring-progress',
                '0.5',
            ),
        );
        expect(state.device()).toBe(previewPhone);
        fireEvent.change(screen.getByRole('slider', { name: 'Slide time' }), {
            target: { value: '2500' },
        });
        await frame(0);
        await waitFor(() =>
            expect(state.container.querySelector('.lesson-demo-cursor')).toHaveAttribute(
                'data-progress',
                '0.5',
            ),
        );
        expect(state.container.querySelector('.lesson-demo-click')).not.toBeInTheDocument();
        expect(state.device()).toBe(previewPhone);
        expect(state.raw()).toBe(JSON.stringify(state.initial));
    } finally {
        mounts.disconnect();
    }
});

function phoneAction(device: HTMLElement, label: string) {
    // Puck marks its editing subtree hidden in jsdom; use the actual shared nav label/button.
    const button = within(device)
        .getByText(label, { selector: '.simulator-device-nav__label' })
        .closest('button');
    if (!(button instanceof HTMLButtonElement)) throw new Error(`Missing phone ${label} button`);
    return button;
}

it('preserves the actual phone and user navigation across Preview clock and viewport rerenders', async () => {
    const state = editor();
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    await frame(0);
    await frame(500);
    await waitFor(() =>
        expect(state.device().querySelector('.prototype-message-body')).toHaveTextContent(
            'Full selected email body',
        ),
    );
    const phone = state.device();
    await frame(1000);
    await frame(1500);
    expect(state.device()).toBe(phone);
    expect(state.device().querySelector('.prototype-message-body')).toHaveTextContent(
        'Full selected email body',
    );
    expect(screen.getByRole('slider', { name: 'Slide time' })).toHaveValue('1500');
    const back = phoneAction(state.device(), 'Back');
    fireEvent.pointerDown(back);
    fireEvent.click(back);
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
    await waitFor(() =>
        expect(state.device().querySelector('.prototype-mail-folders')).toBeInTheDocument(),
    );
    fireEvent.click(phoneAction(state.device(), 'Back'));
    await waitFor(() => expect(phoneAction(state.device(), 'Home')).toBeInTheDocument());
    fireEvent.click(phoneAction(state.device(), 'Home'));
    await waitFor(() =>
        expect(within(state.device()).getByRole('heading', { name: 'Home' })).toBeInTheDocument(),
    );
    expect(state.device()).toBe(phone);
    expect(screen.getByRole('slider', { name: 'Slide time' })).toHaveValue('1500');
    await chooseCanvasWidth('md (768px)');
    expect(state.device()).toBe(phone);
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    await frame(2000);
    await frame(2500);
    await frame(3000);
    expect(screen.getByRole('slider', { name: 'Slide time' })).toHaveValue('2500');
    expect(state.device()).toBe(phone);
    expect(within(state.device()).getByRole('heading', { name: 'Home' })).toBeInTheDocument();
    expect(blockedObserverLoop).toBe(false);
    expect(state.raw()).toBe(JSON.stringify(state.initial));
});

it('selects the editing phone inspector without navigating and preserves its DOM across other selections', async () => {
    const state = editor();
    fireEvent.change(screen.getByRole('slider', { name: 'Slide time' }), {
        target: { value: '2500' },
    });
    await waitFor(() =>
        expect(state.device().querySelector('.prototype-message-body')).toHaveTextContent(
            'Full selected email body',
        ),
    );
    const phone = state.device();
    fireEvent.click(phoneAction(state.device(), 'Back'));
    expect(
        within(screen.getByRole('navigation', { name: 'Component selection' })).getByRole(
            'button',
            {
                name: 'Simulator',
                current: 'location',
            },
        ),
    ).toBeInTheDocument();
    expect(state.device()).toBe(phone);
    expect(state.device().querySelector('.prototype-message-body')).toHaveTextContent(
        'Full selected email body',
    );
    fireEvent.click(screen.getByRole('button', { name: '1. Heading' }));
    await frame(0);
    expect(state.device()).toBe(phone);
    expect(state.device().querySelector('.prototype-message-body')).toHaveTextContent(
        'Full selected email body',
    );
    expect(screen.getByRole('slider', { name: 'Slide time' })).toHaveValue('2500');
    fireEvent.click(screen.getByRole('button', { name: 'Select timeline event 2' }));
    await frame(0);
    expect(state.device()).toBe(phone);
    expect(state.device().querySelector('.prototype-message-body')).toHaveTextContent(
        'Full selected email body',
    );
    expect(screen.getByRole('slider', { name: 'Slide time' })).toHaveValue('2500');
    expect(blockedObserverLoop).toBe(false);
    expect(state.raw()).toBe(JSON.stringify(state.initial));
});
