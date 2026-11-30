import { visibleAnchorPoint } from '@signalsafe/slide-editor-react/CursorOverlay';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
    PuckSlideContentInput,
    SlideCursorEvent,
} from '@signalsafe/learning-core/content/lessonContracts/types';
import { SlideTimelineOverlay } from '../../src/lessons/editor/SlideTimelineOverlay.js';

const data: PuckSlideContentInput = {
    root: {
        props: { title: 'Demo', simulator: { visible: true, size: 'medium', position: 'right' } },
    },
    content: [{ type: 'Heading', props: { id: 'heading', text: 'Start' } }],
};
const event: SlideCursorEvent = {
    id: 'cursor',
    command: 'cursor',
    atMs: 1000,
    durationMs: 1000,
    from: { kind: 'component', componentId: 'heading' },
    to: { kind: 'simulator', anchor: 'email-body', recordId: 'email-b' },
    color: '#123456',
    rotationDegrees: 90,
    click: true,
};
function Harness({
    time = 1500,
    ready = true,
    body = true,
    context = 'slide-a',
    x = 600,
}: {
    time?: number;
    ready?: boolean;
    body?: boolean;
    context?: string;
    x?: number;
}) {
    return (
        <div data-rect="0,0,1000,700" data-canvas="true">
            <div data-block-id="heading" data-rect="0,0,200,100">
                Start
            </div>
            <div data-block-id="__simulator__">
                <div data-lesson-navigation-ready={ready}>
                    {body && (
                        <div
                            data-simulator-anchor="email-body"
                            data-simulator-record-id="email-b"
                            data-rect={`${x},200,300,120`}
                        >
                            Exact body
                        </div>
                    )}
                </div>
            </div>
            <SlideTimelineOverlay events={[event]} timeMs={time} data={data} contextKey={context} />
        </div>
    );
}
beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: HTMLElement,
    ) {
        const [x = 0, y = 0, width = 0, height = 0] = (this.dataset.rect ?? '0,0,0,0')
            .split(',')
            .map(Number);
        return {
            x,
            y,
            left: x,
            top: y,
            width,
            height,
            right: x + width,
            bottom: y + height,
            toJSON: () => ({}),
        };
    });
});
afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.useRealTimers();
});

describe('slide demonstration geometry', () => {
    it('interpolates the semantic anchor and reconstructs backward seeks without clicking the phone', () => {
        const view = render(<Harness />);
        const cursor = () => view.container.querySelector<HTMLElement>('.lesson-demo-cursor');
        expect(cursor()).toHaveStyle({ left: '425px', top: '155px', color: '#123456' });
        expect(cursor()?.style.transform).toContain('rotate(90deg)');
        view.rerender(<Harness time={2250} />);
        expect(cursor()).toHaveStyle({ left: '750px', top: '260px' });
        expect(view.container.querySelector('.lesson-demo-click')).toHaveAttribute(
            'data-ring-progress',
            '0.5',
        );
        view.rerender(<Harness time={1500} />);
        expect(cursor()).toHaveStyle({ left: '425px', top: '155px' });
        expect(view.container.querySelector('.lesson-demo-click')).toBeNull();
        expect(view.container.querySelector('.lesson-demo-overlay')).toHaveAttribute(
            'aria-hidden',
            'true',
        );
    });
    it('holds the cursor and click ring at the paused slide time', () => {
        vi.useFakeTimers();
        const view = render(<Harness time={2250} />);
        const before = view.container.querySelector('.lesson-demo-overlay')?.innerHTML;
        act(() => vi.advanceTimersByTime(10000));
        expect(view.container.querySelector('.lesson-demo-overlay')?.innerHTML).toBe(before);
    });
    it('clears old geometry during page reconstruction and when the target disappears', async () => {
        const view = render(<Harness />);
        expect(view.container.querySelector('.lesson-demo-cursor')).not.toBeNull();
        view.rerender(<Harness ready={false} time={1600} context="slide-b" />);
        expect(view.container.querySelector('.lesson-demo-cursor')).toBeNull();
        view.rerender(<Harness ready time={1600} context="slide-b" />);
        await waitFor(() =>
            expect(view.container.querySelector('.lesson-demo-cursor')).not.toBeNull(),
        );
        view.rerender(<Harness body={false} time={1600} context="slide-b" />);
        await waitFor(() => expect(view.container.querySelector('.lesson-demo-cursor')).toBeNull());
    });
    it('re-measures resize while preserving logical progress', async () => {
        const view = render(<Harness />);
        view.rerender(<Harness x={800} />);
        act(() => window.dispatchEvent(new Event('resize')));
        await waitFor(() =>
            expect(view.container.querySelector('.lesson-demo-cursor')).toHaveStyle({
                left: '525px',
            }),
        );
        expect(view.container.querySelector('.lesson-demo-cursor')).toHaveAttribute(
            'data-progress',
            '0.5',
        );
    });
    it('observes intrinsic anchor changes even when the canvas does not resize', async () => {
        const callbacks: (() => void)[] = [];
        const observe = vi.fn();
        const disconnect = vi.fn();
        const OriginalObserver = ResizeObserver;
        vi.stubGlobal(
            'ResizeObserver',
            class {
                constructor(callback: () => void) {
                    callbacks.push(callback);
                }
                observe = observe;
                unobserve = vi.fn();
                disconnect = disconnect;
            },
        );
        const view = render(<Harness />);
        expect(observe).toHaveBeenCalledWith(
            view.container.querySelector('[data-block-id="heading"]'),
        );
        expect(observe).toHaveBeenCalledWith(
            view.container.querySelector('[data-simulator-anchor="email-body"]'),
        );
        view.rerender(<Harness x={800} />);
        act(() => callbacks[0]?.());
        await waitFor(() =>
            expect(view.container.querySelector('.lesson-demo-cursor')).toHaveStyle({
                left: '525px',
            }),
        );
        view.unmount();
        expect(disconnect).toHaveBeenCalled();
        vi.stubGlobal('ResizeObserver', OriginalObserver);
    });
    it('suppresses visual travel for reduced motion without changing logical progress or click timing', () => {
        const original = window.matchMedia;
        vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
            ...original(query),
            matches: true,
        }));
        const view = render(<Harness />);
        expect(view.container.querySelector('.lesson-demo-cursor')).toHaveStyle({
            left: '750px',
            top: '260px',
        });
        expect(view.container.querySelector('.lesson-demo-cursor')).toHaveAttribute(
            'data-progress',
            '0.5',
        );
        expect(view.container.querySelector('.lesson-demo-click')).toBeNull();
    });
    it('removes listeners when the slide unmounts', () => {
        const remove = vi.spyOn(window, 'removeEventListener');
        const view = render(<Harness />);
        view.unmount();
        expect(remove).toHaveBeenCalledWith('resize', expect.any(Function));
    });
    it('accounts for canvas scaling and clips only to inner scroll viewports', () => {
        const canvas = document.createElement('div');
        canvas.dataset.rect = '100,50,500,350';
        Object.defineProperty(canvas, 'offsetWidth', { value: 1000 });
        Object.defineProperty(canvas, 'offsetHeight', { value: 700 });
        const clip = document.createElement('div');
        clip.dataset.rect = '200,100,100,100';
        clip.style.overflowX = 'hidden';
        clip.style.overflowY = 'auto';
        const target = document.createElement('div');
        target.dataset.rect = '250,150,100,100';
        canvas.append(clip);
        clip.append(target);
        document.body.append(canvas);
        expect(visibleAnchorPoint(target, canvas)).toEqual({ x: 350, y: 250 });
        target.hidden = true;
        expect(visibleAnchorPoint(target, canvas)).toBeUndefined();
        canvas.remove();
    });
});
