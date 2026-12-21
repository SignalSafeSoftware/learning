import { useState } from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type {
    PuckSlideContentInput,
    SlideTimelineEvent,
} from '@signalsafe/learning-core/content/lessonContracts/types';
import { CalloutTimeline } from '../../src/lessons/editor/CalloutTimeline.js';
import { SlidePlaybackControls } from '@signalsafe/slide-editor-react/SlidePlaybackControls';
import { usePlayback } from '@signalsafe/slide-editor-react/usePlayback';

afterEach(cleanup);

const events: SlideTimelineEvent[] = [
    {
        id: 'open-mail',
        atMs: 2000,
        command: 'navigate',
        destination: { app: 'email', screen: 'list' },
    },
    {
        id: 'move-cursor',
        atMs: 3000,
        command: 'cursor',
        durationMs: 1000,
        click: true,
        from: { kind: 'component', componentId: 'heading' },
        to: { kind: 'simulator', anchor: 'screen' },
        color: '#665544',
        rotationDegrees: 0,
    },
];

function slideData(callout = false): PuckSlideContentInput {
    return {
        root: {
            props: {
                title: 'Unified timeline',
                simulator: { visible: true, size: 'medium', position: 'right' },
            },
        },
        content: [
            { type: 'Heading', props: { id: 'heading', text: 'Anchor heading' } },
            ...(callout
                ? [
                      {
                          type: 'Callout' as const,
                          props: {
                              id: 'callout',
                              text: 'Timed callout',
                              showAfterSeconds: 1,
                              hideAfterSeconds: 4,
                          },
                      },
                  ]
                : []),
        ],
    };
}

function controls(
    initial: PuckSlideContentInput,
    timelineEvents: readonly SlideTimelineEvent[] = events,
) {
    const onSeek = vi.fn();
    const onSelect = vi.fn();
    const onSelectEvent = vi.fn();
    const onChange = vi.fn();
    let authored = initial;
    function Controls() {
        const playback = usePlayback(6000, 'slide');
        const [data, setData] = useState(initial);
        const [selectedEventId, selectEvent] = useState('');
        authored = data;
        return (
            <SlidePlaybackControls
                playback={playback}
                durationMs={6000}
                volume={1}
                onVolume={vi.fn()}
                timeline={
                    <CalloutTimeline
                        data={data}
                        timeMs={playback.timeMs}
                        durationMs={6000}
                        events={timelineEvents}
                        selectedEventId={selectedEventId}
                        onSeek={(time) => {
                            onSeek(time);
                            playback.seek(time);
                        }}
                        onSelect={onSelect}
                        onSelectEvent={(id) => {
                            onSelectEvent(id);
                            selectEvent(id);
                        }}
                        onChange={(next) => {
                            onChange(next);
                            setData(next);
                        }}
                    />
                }
            />
        );
    }
    const view = render(<Controls />);
    return { ...view, onSeek, onSelect, onSelectEvent, onChange, authored: () => authored };
}

it('uses one Slide time range with events and no callouts, and selects markers without seeking', () => {
    const initial = slideData();
    const before = JSON.stringify(initial);
    const state = controls(initial);
    const playhead = screen.getByRole('slider', { name: 'Slide time' });
    expect(screen.getAllByRole('slider', { name: 'Slide time' })).toHaveLength(1);
    expect(screen.queryByRole('slider', { name: /Callout.*time/i })).not.toBeInTheDocument();
    fireEvent.change(playhead, { target: { value: '1000' } });
    expect(state.onSeek).toHaveBeenCalledExactlyOnceWith(1000);
    state.onSeek.mockClear();
    const marker = screen.getByRole('button', { name: 'Select timeline event 2' });
    fireEvent.pointerDown(marker, { clientX: 400 });
    fireEvent.click(marker);
    expect(state.onSelectEvent).toHaveBeenCalledExactlyOnceWith('move-cursor');
    expect(marker).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Select timeline event 1' })).toHaveAttribute(
        'aria-pressed',
        'false',
    );
    expect(playhead).toHaveValue('1000');
    expect(state.onSeek).not.toHaveBeenCalled();
    expect(state.onSelect).not.toHaveBeenCalled();
    expect(state.onChange).not.toHaveBeenCalled();
    expect(JSON.stringify(initial)).toBe(before);
});

it('combines callout brackets and event markers on the same playhead while keeping timing edits independent', () => {
    const initial = slideData(true);
    const before = JSON.stringify(initial);
    const state = controls(initial);
    expect(screen.getAllByRole('slider', { name: 'Slide time' })).toHaveLength(1);
    expect(screen.getByRole('slider', { name: 'Callout 1 show time' })).toHaveValue('1');
    expect(screen.getByRole('slider', { name: 'Callout 1 hide time' })).toHaveValue('4');
    fireEvent.change(screen.getByRole('slider', { name: 'Callout 1 show time' }), {
        target: { value: '2' },
    });
    expect(state.authored().content.find((block) => block.type === 'Callout')?.props).toMatchObject(
        {
            showAfterSeconds: 2,
            hideAfterSeconds: 4,
        },
    );
    expect(state.onChange).toHaveBeenCalledTimes(1);
    expect(state.onSeek).not.toHaveBeenCalled();
    const marker = screen.getByRole('button', { name: 'Select timeline event 1' });
    fireEvent.pointerDown(marker, { clientX: 250 });
    fireEvent.click(marker);
    expect(state.onSelectEvent).toHaveBeenCalledExactlyOnceWith('open-mail');
    expect(screen.getByRole('slider', { name: 'Slide time' })).toHaveValue('0');
    expect(state.onSeek).not.toHaveBeenCalled();
    expect(JSON.stringify(initial)).toBe(before);
});

it('groups same-time events at their exact clock position while preserving every original event label and selection', () => {
    const first = events[0];
    const second = events[1];
    if (!first || !second) throw new Error('Missing fixture events');
    const sameTime: SlideTimelineEvent[] = [
        {
            id: 'single-home',
            command: 'navigate',
            destination: { app: 'home', screen: 'home' },
            atMs: 4000,
        },
        { ...first, atMs: 1000 },
        { ...second, atMs: 1000 },
    ];
    const before = JSON.stringify(sameTime);
    const state = controls(slideData(), sameTime);
    const playhead = screen.getByRole('slider', { name: 'Slide time' });
    fireEvent.change(playhead, { target: { value: '500' } });
    state.onSeek.mockClear();
    const chooser = screen.getByRole('combobox', { name: 'Timeline events at 1 seconds' });
    expect(Number.parseFloat(chooser.style.left)).toBeCloseTo(100 / 6);
    expect(chooser).toHaveValue('');
    expect(within(chooser).getByRole('option', { name: '2 events' })).toBeDisabled();
    expect(
        within(chooser)
            .getAllByRole('option')
            .map((option) => option.textContent),
    ).toEqual(['2 events', 'Event 2 · email · list · 1s', 'Event 3 · cursor · 1s']);
    expect(
        screen.queryByRole('button', { name: 'Select timeline event 2' }),
    ).not.toBeInTheDocument();
    expect(
        screen.queryByRole('button', { name: 'Select timeline event 3' }),
    ).not.toBeInTheDocument();
    const track = chooser.closest('.lesson-time-track');
    if (!(track instanceof HTMLElement)) throw new Error('Missing ruler track');
    Object.defineProperty(track, 'clientWidth', { configurable: true, value: 200 });
    vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 200, 32));
    fireEvent(chooser, new MouseEvent('pointerdown', { bubbles: true, clientX: 100 }));
    fireEvent.change(chooser, { target: { value: 'open-mail' } });
    expect(state.onSelectEvent).toHaveBeenLastCalledWith('open-mail');
    expect(chooser).toHaveValue('open-mail');
    fireEvent.change(chooser, { target: { value: 'move-cursor' } });
    expect(state.onSelectEvent).toHaveBeenLastCalledWith('move-cursor');
    expect(chooser).toHaveValue('move-cursor');
    expect(state.onSelectEvent).toHaveBeenCalledTimes(2);
    expect(state.onSeek).not.toHaveBeenCalled();
    expect(state.onChange).not.toHaveBeenCalled();
    expect(playhead).toHaveValue('500');
    fireEvent.click(screen.getByRole('button', { name: 'Select timeline event 1' }));
    expect(state.onSelectEvent).toHaveBeenLastCalledWith('single-home');
    expect(chooser).toHaveValue('');
    expect(state.onSeek).not.toHaveBeenCalled();
    expect(screen.getAllByRole('slider', { name: 'Slide time' })).toHaveLength(1);
    expect(JSON.stringify(sameTime)).toBe(before);
});
