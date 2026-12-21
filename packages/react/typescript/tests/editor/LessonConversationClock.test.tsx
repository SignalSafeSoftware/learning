import { requiredFixture } from './requiredFixture.js';
import {
    act,
    cleanup,
    fireEvent,
    render,
    renderHook,
    screen,
    within,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { LessonSlides } from '../../src/lessons/editor/LessonSlides.js';
import { createSlideDocument } from '../../src/lessons/editor/slideDocument.js';
import { createLessonSimulatorSnapshot } from '../../src/lessons/editor/LessonSimulatorLibrary.js';
import { useSimulatorPreviewSession } from '../../src/simulators/preview/useSimulatorPreviewSession.js';
import { SmsMode } from '@signalsafe/simulator-react/types/session';
import type { SlideTimelineEvent } from '@signalsafe/learning-core/content/lessonContracts/types';

let frameId = 0;
let frames = new Map<number, FrameRequestCallback>();
beforeEach(() => {
    frameId = 0;
    frames = new Map();
    vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((callback) => {
        const id = ++frameId;
        frames.set(id, callback);
        return id;
    });
    vi.spyOn(globalThis, 'cancelAnimationFrame').mockImplementation((id) => frames.delete(id));
});
afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
});

function snapshot(
    label: string,
    startingHome = false,
    firstDelaySeconds = 0,
    datedMessages = false,
) {
    return createLessonSimulatorSnapshot(
        {
            entry_point: startingHome
                ? { app: 'home', screen: 'home' }
                : {
                      app: 'messages',
                      screen: 'thread_detail',
                      target: { kind: 'conversation', id: 'thread-B' },
                  },
        },
        {
            source_note: label,
            simulator_conversations: ['A', 'B'].map((id) => ({
                id: `thread-${id}`,
                contact_name: `Contact ${id}`,
                contact_number: id === 'A' ? '+15550101001' : '+15550101002',
                last_at: '',
                messages: [
                    {
                        id: `${id}-0`,
                        from: 'them',
                        text: `${label} ${id} zero`,
                        delay_seconds: firstDelaySeconds,
                        ...(datedMessages ? { timestamp: '2020-01-01T00:00:00Z' } : {}),
                    },
                    {
                        id: `${id}-1`,
                        from: 'them',
                        text: `${label} ${id} half`,
                        delay_seconds: 0.5,
                        ...(datedMessages ? { timestamp: '2020-01-01T00:00:01Z' } : {}),
                    },
                    {
                        id: `${id}-2`,
                        from: 'me',
                        text: `${label} ${id} end`,
                        delay_seconds: 0.5,
                        ...(datedMessages ? { timestamp: '2020-01-01T00:00:02Z' } : {}),
                    },
                ],
            })),
        },
        {
            kind: 'staff-draft',
            draft_id: '48d1d49b-284c-4b81-bce4-8129e146c331',
            template_id: '48d1d49b-284c-4b81-bce4-8129e146c332',
            name: label,
            updated_at: '2026-11-15T12:00:00Z',
        },
    );
}
function navigate(id: string, atMs: number, threadId: string): SlideTimelineEvent {
    return {
        id,
        atMs,
        command: 'navigate',
        destination: {
            app: 'messages',
            screen: 'thread_detail',
            target: { kind: 'conversation', id: threadId },
        },
    };
}
function fixture(
    options: {
        startingHome?: boolean;
        events?: SlideTimelineEvent[];
        twoSlides?: boolean;
        firstDelaySeconds?: number;
        datedMessages?: boolean;
    } = {},
) {
    const value = createSlideDocument('', 'Source one', [
        { name: 'Source one', description: '' },
        ...(options.twoSlides ? [{ name: 'Source two', description: '' }] : []),
    ]);
    value.version = 3;
    value.lesson.format = 'deliveryplus-slides-v3';
    value.narration.enabled = false;
    value.lesson.slides.forEach((slide, index) => {
        slide.events = options.events ?? [];
        slide.transition = 'none';
        requiredFixture(value.content[slide.id], 'value.content[slide.id]').root.props.simulator = {
            visible: true,
            position: 'right',
            size: 'medium',
            snapshot: snapshot(
                index === 0 ? 'One' : 'Two',
                options.startingHome,
                options.firstDelaySeconds,
                options.datedMessages,
            ),
        };
    });
    return value;
}
function phone() {
    const node = document.querySelector('.lesson-slide-device');
    if (!(node instanceof HTMLElement)) throw new Error('Missing actual shared phone');
    return node;
}
function expectMessages(label: string, id: string, count: number) {
    const body = phone().querySelector('[data-simulator-anchor="conversation-body"]');
    expect(body).toHaveAttribute('data-simulator-record-id', `thread-${id}`);
    for (const [index, suffix] of ['zero', 'half', 'end'].entries()) {
        const message = within(phone()).queryByText(`${label} ${id} ${suffix}`);
        if (index < count) expect(message).toBeInTheDocument();
        else expect(message).not.toBeInTheDocument();
    }
}
function seek(timeMs: number) {
    fireEvent.change(screen.getByRole('slider', { name: 'Slide time' }), {
        target: { value: String(timeMs) },
    });
}
async function frame(timeMs: number) {
    await act(async () => {
        const pending = [...frames.values()];
        frames.clear();
        pending.forEach((callback) => callback(timeMs));
    });
}

it('uses the authored starting conversation at zero and inclusive half-second boundaries on direct and backward seeks', () => {
    const value = fixture();
    const before = JSON.stringify(value);
    render(<LessonSlides document={value} readOnly />);
    expectMessages('One', 'B', 1);
    seek(499);
    expectMessages('One', 'B', 1);
    seek(500);
    expectMessages('One', 'B', 2);
    seek(999);
    expectMessages('One', 'B', 2);
    seek(1000);
    expectMessages('One', 'B', 3);
    seek(499);
    expectMessages('One', 'B', 1);
    expect(within(phone()).queryByText('One A zero')).not.toBeInTheDocument();
    expect(JSON.stringify(value)).toBe(before);
});

it('starts exact timed entries at their own event time and restarts repeated and A-to-B-to-A navigation', () => {
    const value = fixture({
        startingHome: true,
        events: [
            navigate('first-B', 1000, 'thread-B'),
            navigate('open-A', 2500, 'thread-A'),
            navigate('return-B', 3000, 'thread-B'),
            navigate('repeat-B', 4000, 'thread-B'),
        ],
    });
    const before = JSON.stringify(value);
    render(<LessonSlides document={value} readOnly />);
    expect(within(phone()).getByRole('heading', { name: 'Home' })).toBeInTheDocument();
    seek(1499);
    expectMessages('One', 'B', 1);
    seek(1500);
    expectMessages('One', 'B', 2);
    seek(2500);
    expectMessages('One', 'A', 1);
    seek(3500);
    expectMessages('One', 'B', 2);
    seek(4000);
    expectMessages('One', 'B', 1);
    seek(4500);
    expectMessages('One', 'B', 2);
    seek(1500);
    expectMessages('One', 'B', 2);
    expect(JSON.stringify(value)).toBe(before);
});

it('ignores an unavailable exact target without resetting another conversation clock or revealing a first-record fallback', () => {
    const value = fixture({
        startingHome: true,
        events: [navigate('open-B', 1000, 'thread-B'), navigate('missing', 1400, 'absent')],
    });
    render(<LessonSlides document={value} readOnly />);
    seek(1500);
    expectMessages('One', 'B', 2);
    expect(within(phone()).queryByText('One A zero')).not.toBeInTheDocument();
});

it.each([0.5, 1, 2])(
    'uses logical slide time once at %sx and reveals nothing during paused wall time',
    async (speed) => {
        const value = fixture({
            startingHome: true,
            events: [navigate('open-B', 1000, 'thread-B')],
        });
        const before = JSON.stringify(value);
        render(<LessonSlides document={value} readOnly />);
        fireEvent.click(screen.getByRole('button', { name: 'Play' }));
        await frame(0);
        await frame(1000);
        fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
        expectMessages('One', 'B', 1);
        const conversationBody = phone().querySelector(
            '[data-simulator-anchor="conversation-body"]',
        );
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        act(() => vi.advanceTimersByTime(5000));
        expectMessages('One', 'B', 1);
        expect(screen.getByRole('slider', { name: 'Slide time' })).toHaveValue('1000');
        fireEvent.change(screen.getByRole('combobox', { name: 'Playback speed' }), {
            target: { value: String(speed) },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Play' }));
        await frame(0);
        await frame(500 / speed);
        expect(screen.getByRole('slider', { name: 'Slide time' })).toHaveValue('1500');
        expectMessages('One', 'B', 2);
        expect(phone().querySelector('[data-simulator-anchor="conversation-body"]')).toBe(
            conversationBody,
        );
        fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
        act(() => vi.advanceTimersByTime(5000));
        expectMessages('One', 'B', 2);
        expect(JSON.stringify(value)).toBe(before);
    },
);

it('keeps identical conversation IDs isolated by slide and source snapshots without changing provenance or authored bodies', () => {
    const value = fixture({ twoSlides: true });
    const before = JSON.stringify(value);
    const { rerender } = render(<LessonSlides document={value} readOnly />);
    seek(500);
    expectMessages('One', 'B', 2);
    fireEvent.click(screen.getByRole('button', { name: '02 Source two' }));
    expectMessages('Two', 'B', 1);
    seek(500);
    expectMessages('Two', 'B', 2);
    expect(within(phone()).queryByText('One B half')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '01 Source one' }));
    expectMessages('One', 'B', 1);
    seek(500);
    const replacement = structuredClone(value);
    const slide = replacement.lesson.slides[0];
    if (!slide) throw new Error('Missing source slide');
    requiredFixture(
        replacement.content[slide.id],
        'replacement.content[slide.id]',
    ).root.props.simulator.snapshot = snapshot('Replacement');
    const replacementBefore = JSON.stringify(replacement);
    rerender(<LessonSlides document={replacement} readOnly />);
    expectMessages('Replacement', 'B', 2);
    expect(within(phone()).queryByText('One B half')).not.toBeInTheDocument();
    expect(JSON.stringify(value)).toBe(before);
    expect(JSON.stringify(replacement)).toBe(replacementBefore);
});

it('keeps the ordinary simulator editor session in History mode while lesson timing remains opt-in', () => {
    const saved = snapshot('Editor');
    const document = { simulator_json: saved.simulator, content_json: saved.simulator_content };
    const before = JSON.stringify(document);
    const { result } = renderHook(() => useSimulatorPreviewSession(document));
    expect(result.current.state.payload.sms?.mode).toBe(SmsMode.History);
    expect(result.current.state.payload.sms?.thread.messages).toHaveLength(3);
    expect(JSON.stringify(document)).toBe(before);
});

it('starts a manually opened thread at paused slide time until a later authored entry or seek replaces it', async () => {
    const value = fixture({
        startingHome: true,
        events: [navigate('open-B', 1000, 'thread-B'), navigate('later-B', 2500, 'thread-B')],
    });
    const before = JSON.stringify(value);
    render(<LessonSlides document={value} readOnly />);
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    await frame(0);
    await frame(1500);
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expectMessages('One', 'B', 2);
    fireEvent.click(within(phone()).getByRole('button', { name: 'Back' }));
    const thread = phone().querySelector(
        '[data-simulator-anchor="conversation-row"][data-simulator-record-id="thread-A"]',
    );
    if (!(thread instanceof HTMLButtonElement)) throw new Error('Missing actual thread A row');
    fireEvent.click(thread);
    expectMessages('One', 'A', 1);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    act(() => vi.advanceTimersByTime(5000));
    expectMessages('One', 'A', 1);
    expect(screen.getByRole('slider', { name: 'Slide time' })).toHaveValue('1500');
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    await frame(0);
    await frame(500);
    expectMessages('One', 'A', 2);
    await frame(1000);
    expect(screen.getByRole('slider', { name: 'Slide time' })).toHaveValue('2500');
    expectMessages('One', 'B', 1);
    seek(2000);
    expectMessages('One', 'B', 3);
    expect(within(phone()).queryByText('One A zero')).not.toBeInTheDocument();
    expect(JSON.stringify(value)).toBe(before);
});

it('resolves simultaneous exact entries by authored array order and reconstructs when that order changes', () => {
    const value = fixture({
        startingHome: true,
        events: [
            navigate('same-time-B', 1000, 'thread-B'),
            navigate('same-time-A', 1000, 'thread-A'),
        ],
    });
    const before = JSON.stringify(value);
    const { rerender } = render(<LessonSlides document={value} readOnly />);
    seek(1500);
    expectMessages('One', 'A', 2);
    const reversed = structuredClone(value);
    const slide = reversed.lesson.slides[0];
    if (!slide) throw new Error('Missing simultaneous-entry slide');
    slide.events.reverse();
    rerender(<LessonSlides document={reversed} readOnly />);
    expectMessages('One', 'B', 2);
    expect(JSON.stringify(value)).toBe(before);
});

it('exposes the semantic conversation body only once its delayed first message reaches the logical boundary', () => {
    const value = fixture({
        startingHome: true,
        firstDelaySeconds: 0.5,
        events: [navigate('delayed-B', 1000, 'thread-B')],
    });
    render(<LessonSlides document={value} readOnly />);
    seek(1499);
    expect(phone().querySelector('[data-simulator-anchor="conversation-body"]')).toBeNull();
    expect(within(phone()).queryByText('One B zero')).not.toBeInTheDocument();
    seek(1500);
    expectMessages('One', 'B', 1);
    seek(1499);
    expect(phone().querySelector('[data-simulator-anchor="conversation-body"]')).toBeNull();
    expect(within(phone()).queryByText('One B zero')).not.toBeInTheDocument();
});

it('shows a local reply immediately without exposing later dated scripted messages or persisting runtime changes', async () => {
    const value = fixture({ datedMessages: true });
    const before = JSON.stringify(value);
    render(<LessonSlides document={value} readOnly />);
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    await frame(0);
    await frame(250);
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expectMessages('One', 'B', 1);
    fireEvent.change(within(phone()).getByRole('textbox', { name: 'Reply to message' }), {
        target: { value: 'Local reply before the future authored message' },
    });
    fireEvent.click(within(phone()).getByRole('button', { name: 'Send' }));
    expect(
        within(phone()).getByText('Local reply before the future authored message'),
    ).toBeVisible();
    expectMessages('One', 'B', 1);
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    await frame(0);
    await frame(250);
    expectMessages('One', 'B', 2);
    expect(
        within(phone()).getByText('Local reply before the future authored message'),
    ).toBeVisible();
    await frame(750);
    expectMessages('One', 'B', 3);
    seek(250);
    expectMessages('One', 'B', 1);
    expect(
        within(phone()).queryByText('Local reply before the future authored message'),
    ).not.toBeInTheDocument();
    expect(JSON.stringify(value)).toBe(before);
});

it('keeps the undated authored prefix when a timestamped local reply is sent at a timed entry, and resets only runtime replies on seek', async () => {
    const value = fixture({
        startingHome: true,
        events: [navigate('open-thread-A', 1000, 'thread-A')],
    });
    const slide = value.lesson.slides[0];
    if (!slide) throw new Error('Missing undated reply slide');
    const content = value.content[slide.id];
    if (!content) throw new Error('Missing undated reply content');
    // Saved workspace lessons may retain the complete conversation metadata
    // without also projecting those records into the portable device payload.
    content.root.props.simulator = {
        visible: true,
        position: 'right',
        size: 'medium',
        snapshot: {
            simulator: { entry_point: { app: 'home', screen: 'home' } },
            simulator_content: {
                simulator_conversations: ['A', 'B'].map((id) => ({
                    id: `thread-${id}`,
                    contact_name: `Contact ${id}`,
                    contact_number: id === 'A' ? '+15550101001' : '+15550101002',
                    last_at: '',
                    messages: ['zero', 'half', 'end'].map((suffix, index) => ({
                        id: `msg-${id}-${suffix}`,
                        from: 'them',
                        text: `One ${id} ${suffix}`,
                        delay_seconds: index === 0 ? 0 : 0.5,
                    })),
                })),
            },
        },
    };
    const before = JSON.stringify(value);
    render(<LessonSlides document={value} readOnly />);
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    await frame(0);
    await frame(1000);
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expectMessages('One', 'A', 1);
    vi.useFakeTimers({
        toFake: ['Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'],
    });
    fireEvent.change(within(phone()).getByRole('textbox', { name: 'Reply to message' }), {
        target: { value: 'Reply alongside the undated authored prefix' },
    });
    fireEvent.click(within(phone()).getByRole('button', { name: 'Send' }));
    expect(within(phone()).getByText('Reply alongside the undated authored prefix')).toBeVisible();
    expectMessages('One', 'A', 1);
    act(() => vi.advanceTimersByTime(30_000));
    expect(screen.getByRole('slider', { name: 'Slide time' })).toHaveValue('1000');
    expect(within(phone()).getByText('Reply alongside the undated authored prefix')).toBeVisible();
    expectMessages('One', 'A', 1);
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    await frame(0);
    await frame(499);
    expectMessages('One', 'A', 1);
    await frame(500);
    expectMessages('One', 'A', 2);
    expect(within(phone()).getByText('Reply alongside the undated authored prefix')).toBeVisible();
    await frame(1000);
    expectMessages('One', 'A', 3);
    seek(1000);
    expectMessages('One', 'A', 1);
    expect(
        within(phone()).queryByText('Reply alongside the undated authored prefix'),
    ).not.toBeInTheDocument();
    seek(0);
    expect(within(phone()).getByRole('heading', { name: 'Home' })).toBeInTheDocument();
    seek(1000);
    expectMessages('One', 'A', 1);
    expect(JSON.stringify(value)).toBe(before);
});
