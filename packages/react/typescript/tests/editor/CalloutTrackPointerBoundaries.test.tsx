import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { CalloutTimeline } from '../../src/lessons/editor/CalloutTimeline.js';
import type {
    PuckSlideContentInput,
    SlideTimelineEvent,
} from '@signalsafe/learning-core/content/lessonContracts/types';
afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});
const data: PuckSlideContentInput = {
    root: {
        props: {
            title: 'Timeline',
            simulator: { visible: false, size: 'medium', position: 'right' },
        },
    },
    content: [],
};
it('omits an empty ruler and seeks within the visible track while ignoring its controls', () => {
    const props = {
        data,
        timeMs: 0,
        onSeek: vi.fn(),
        durationMs: 5000,
        onChange: vi.fn(),
        onSelect: vi.fn(),
    };
    const view = render(<CalloutTimeline {...props} />);
    expect(screen.queryByLabelText('Callout timeline')).not.toBeInTheDocument();
    view.rerender(
        <CalloutTimeline
            {...props}
            events={[
                {
                    id: 'home',
                    atMs: 0,
                    command: 'navigate',
                    destination: { app: 'home', screen: 'home' },
                },
            ]}
        />,
    );
    const slider = screen.getByRole('slider', { name: 'Slide time' }),
        track = slider.parentElement;
    if (!track) throw new Error('Missing track');
    vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 0, 400, 20));
    Object.defineProperties(track, {
        clientWidth: { configurable: true, value: 400 },
        clientLeft: { configurable: true, value: 2 },
    });
    const pointer = (target: HTMLElement, x: number) =>
        fireEvent(target, new MouseEvent('pointerdown', { bubbles: true, clientX: x }));
    pointer(track, 302);
    expect(props.onSeek).toHaveBeenLastCalledWith(2500);
    pointer(track, -100);
    expect(props.onSeek).toHaveBeenLastCalledWith(0);
    pointer(track, 900);
    expect(props.onSeek).toHaveBeenLastCalledWith(5000);
    props.onSeek.mockClear();
    pointer(slider, 302);
    expect(props.onSeek).not.toHaveBeenCalled();
    Object.defineProperty(track, 'clientWidth', { value: 0 });
    pointer(track, 302);
    expect(props.onSeek).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Select timeline event 1' }));
    expect(props.onSeek).not.toHaveBeenCalled();
});

it('retimes the selected callout within its available window and leaves unrelated blocks untouched', () => {
    const first = {
        type: 'Callout',
        props: { id: 'one', text: 'First', showAfterSeconds: 1, hideAfterSeconds: 3 },
    } as const;
    const second = {
        type: 'Callout',
        props: { id: 'two', text: '', showAfterSeconds: 4, hideAfterSeconds: 5 },
    } as const;
    let saved: PuckSlideContentInput = { ...data, content: [first, second] };
    const select = vi.fn();
    function Host() {
        const [current, setCurrent] = useState(saved);
        return (
            <CalloutTimeline
                data={current}
                timeMs={0}
                durationMs={6000}
                onSeek={vi.fn()}
                onSelect={select}
                onChange={(next) => {
                    saved = next;
                    setCurrent(next);
                }}
            />
        );
    }
    render(<Host />);
    fireEvent.change(screen.getByRole('combobox', { name: 'Callout timing selection' }), {
        target: { value: 'two' },
    });
    expect(select).toHaveBeenCalledWith('two');
    expect(screen.getByRole('option', { name: 'Callout 2: Untitled' })).toBeInTheDocument();
    fireEvent.change(screen.getByRole('slider', { name: 'Callout 2 show time' }), {
        target: { value: '6' },
    });
    expect(saved.content[1]?.props).toMatchObject({ showAfterSeconds: 4.9, hideAfterSeconds: 5 });
    fireEvent.change(screen.getByRole('slider', { name: 'Callout 2 hide time' }), {
        target: { value: '0' },
    });
    expect(saved.content[1]?.props).toMatchObject({ hideAfterSeconds: 5 });
    fireEvent.change(screen.getByRole('slider', { name: 'Callout 2 hide time' }), {
        target: { value: '6' },
    });
    expect(saved.content[1]?.props).toMatchObject({ hideAfterSeconds: 6 });
    expect(saved.content[0]).toBe(first);
});
it('shows invalid-draft timing correction and safely ignores a group placeholder without an event-selection handler', () => {
    const events = [
        {
            id: 'one',
            command: 'navigate',
            atMs: 1000,
            destination: { app: 'home', screen: 'home' },
        },
        {
            id: 'two',
            command: 'navigate',
            atMs: 1000,
            destination: { app: 'home', screen: 'home' },
        },
    ] satisfies SlideTimelineEvent[];
    render(
        <CalloutTimeline
            data={{
                ...data,
                content: [
                    {
                        type: 'Callout',
                        props: {
                            id: 'bad',
                            text: 'Draft',
                            showAfterSeconds: 5,
                            hideAfterSeconds: 4,
                        },
                    },
                ],
            }}
            timeMs={0}
            durationMs={6000}
            events={events}
            onSeek={vi.fn()}
            onChange={vi.fn()}
            onSelect={vi.fn()}
        />,
    );
    expect(
        screen.getByText('Timing extends outside this slide or needs correction in the inspector.'),
    ).toBeInTheDocument();
    const group = screen.getByRole('combobox', { name: 'Timeline events at 1 seconds' });
    fireEvent.change(group, { target: { value: '' } });
    fireEvent.change(group, { target: { value: 'two' } });
    expect(group).toHaveAttribute('title', '2 events at 1s');
});
