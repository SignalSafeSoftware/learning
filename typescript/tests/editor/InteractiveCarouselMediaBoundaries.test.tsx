import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { LessonSlidePreview } from '../../src/lessons/editor/PuckSlideEditor.js';
import { createBootstrapBlock } from '@signalsafe/content-editor-react/bootstrapRegistry';
import type { PuckSlideData } from '../../src/lessons/editor/slideCanvasTypes.js';
afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});
function data(content: PuckSlideData['content']): PuckSlideData {
    return {
        root: {
            props: {
                title: 'Interactions',
                simulator: { visible: false, size: 'medium', position: 'right' },
            },
        },
        content,
    };
}
function carousel() {
    const parent = createBootstrapBlock('Carousel', 'carousel');
    parent.props.interval = 1000;
    parent.props.controls = true;
    parent.props.indicators = true;
    parent.props.fade = true;
    const first = createBootstrapBlock('CarouselItem', 'first', 'carousel'),
        second = createBootstrapBlock('CarouselItem', 'second', 'carousel');
    first.props.eventKey = 'first';
    second.props.eventKey = 'second';
    first.props.title = 'First';
    second.props.title = 'Second';
    const one = createBootstrapBlock('Text', 'one', 'first'),
        two = createBootstrapBlock('Text', 'two', 'second');
    one.props.text = 'First slide';
    two.props.text = 'Second slide';
    return data([parent, first, one, second, two]);
}
it('advances a live carousel, honors pause and reduced-motion changes, supports both controls and cleans up intervals', () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    let reduced = false;
    const listeners = new Set<() => void>();
    const add = vi.fn((_: string, callback: () => void) => listeners.add(callback)),
        remove = vi.fn((_: string, callback: () => void) => listeners.delete(callback));
    vi.stubGlobal('matchMedia', () => ({
        get matches() {
            return reduced;
        },
        addEventListener: add,
        removeEventListener: remove,
    }));
    const initial = carousel(),
        view = render(<LessonSlidePreview data={initial} playbackActive simulator={null} />);
    const first = screen.getByText('First slide').closest('.carousel-item'),
        second = screen.getByText('Second slide').closest('.carousel-item');
    expect(first).toHaveClass('active');
    act(() => vi.advanceTimersByTime(1000));
    expect(second).toHaveClass('active');
    fireEvent.click(screen.getByRole('button', { name: 'Pause slideshow' }));
    act(() => vi.advanceTimersByTime(3000));
    expect(second).toHaveClass('active');
    fireEvent.click(screen.getByRole('button', { name: 'Resume slideshow' }));
    act(() => vi.advanceTimersByTime(1000));
    expect(first).toHaveClass('active');
    fireEvent.click(screen.getByRole('button', { name: 'Next slide' }));
    expect(second).toHaveClass('active');
    fireEvent.click(screen.getByRole('button', { name: 'Previous slide' }));
    expect(first).toHaveClass('active');
    fireEvent.click(screen.getByRole('button', { name: 'Show slide 2' }));
    expect(second).toHaveClass('active');
    act(() => {
        reduced = true;
        for (const listener of listeners) listener();
    });
    act(() => vi.advanceTimersByTime(3000));
    expect(second).toHaveClass('active');
    view.rerender(<LessonSlidePreview data={initial} playbackActive={false} simulator={null} />);
    view.unmount();
    expect(remove).toHaveBeenCalled();
    expect(listeners.size).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
});
it('renders practice choices and resumes autoplay media only during active playback, safely handling play rejection', async () => {
    const video = createBootstrapBlock('Video', 'video');
    video.props.src = 'https://example.test/video.mp4';
    video.props.autoPlay = true;
    const audio = createBootstrapBlock('Audio', 'audio');
    audio.props.src = 'https://example.test/audio.mp3';
    audio.props.autoPlay = false;
    const select = createBootstrapBlock('PracticeSelect', 'practice');
    select.props.options = [
        { value: 'first', label: 'First option' },
        { value: 'disabled', label: 'Unavailable', disabled: true },
    ];
    select.props.defaultValue = 'first';
    const play = vi
            .spyOn(HTMLMediaElement.prototype, 'play')
            .mockRejectedValue(new Error('Playback denied')),
        pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
    const initial = data([video, audio, select]);
    const view = render(
        <LessonSlidePreview data={initial} playbackActive={false} simulator={null} />,
    );
    expect(pause).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('option', { name: 'Unavailable' })).toBeDisabled();
    expect(screen.getByRole('combobox')).toHaveValue('first');
    view.rerender(<LessonSlidePreview data={initial} playbackActive simulator={null} />);
    await act(async () => {
        await Promise.resolve();
    });
    expect(play).toHaveBeenCalledOnce();
    view.rerender(<LessonSlidePreview data={initial} playbackActive={false} simulator={null} />);
    expect(pause).toHaveBeenCalledTimes(4);
});
