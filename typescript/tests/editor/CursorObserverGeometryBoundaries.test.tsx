import { act, cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { SlideTimelineOverlay } from '../../src/lessons/editor/SlideTimelineOverlay.js';
import { visibleAnchorPoint } from '@signalsafe/slide-editor-react/CursorOverlay';
import { IMAGE_DEFAULT_PROPS } from '@signalsafe/content-editor-react/ContentImage';

import type {
    PuckSlideContentInput,
    SlideCursorEvent,
} from '@signalsafe/learning-core/content/lessonContracts/types';
afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});
const data: PuckSlideContentInput = {
    root: {
        props: {
            title: 'Cursor',
            simulator: { visible: false, size: 'medium', position: 'right' },
        },
    },
    content: [
        { type: 'Image', props: { id: 'image', ...IMAGE_DEFAULT_PROPS, src: '/image.png' } },
        { type: 'Heading', props: { id: 'heading', text: 'Heading' } },
    ],
};
const event: SlideCursorEvent = {
    id: 'cursor',
    command: 'cursor',
    atMs: 0,
    durationMs: 1000,
    click: true,
    from: { kind: 'component', componentId: 'image' },
    to: { kind: 'component', componentId: 'heading' },
    color: '#123456',
    rotationDegrees: 0,
};
function Harness() {
    return (
        <div data-rect="0,0,1000,500">
            <div data-block-id="image">
                <figure data-rect="0,0,100,100">Image</figure>
            </div>
            <div data-block-id="heading" data-rect="800,0,100,100">
                Heading
            </div>
            <SlideTimelineOverlay
                events={[event]}
                timeMs={1250}
                data={data}
                contextKey="geometry"
            />
        </div>
    );
}
function geometry() {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: HTMLElement,
    ) {
        const [x = 0, y = 0, width = 0, height = 0] = (this.dataset.rect ?? '0,0,0,0')
            .split(',')
            .map(Number);
        return new DOMRect(x, y, width, height);
    });
}
it('responds to native media-query change events without changing paused logical cursor time', async () => {
    geometry();
    const media: MediaQueryList = Object.assign(new EventTarget(), {
        matches: false,
        media: '(prefers-reduced-motion: reduce)',
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
    });
    vi.spyOn(window, 'matchMedia').mockReturnValue(media);
    const view = render(<Harness />);
    expect(view.container.querySelector('.lesson-demo-click')).toHaveStyle({
        width: '36px',
        opacity: '0.5',
    });
    Object.defineProperty(media, 'matches', { value: true, configurable: true });
    act(() => {
        media.dispatchEvent(new Event('change'));
    });
    await waitFor(() =>
        expect(view.container.querySelector('.lesson-demo-click')).toHaveStyle({
            width: '36px',
            opacity: '1',
        }),
    );
    expect(view.container.querySelector('.lesson-demo-cursor')).toHaveAttribute(
        'data-progress',
        '1',
    );
});
it('supports unavailable media/resize APIs and rejects zero-scale or invisible geometry', () => {
    geometry();
    vi.stubGlobal('matchMedia', undefined);
    vi.stubGlobal('ResizeObserver', undefined);
    const view = render(<Harness />);
    expect(view.container.querySelector('.lesson-demo-cursor')).not.toBeNull();
    const canvas = document.createElement('div'),
        target = document.createElement('div'),
        parent = document.createElement('div');
    canvas.append(parent);
    parent.append(target);
    document.body.append(canvas);
    canvas.dataset.rect = '0,0,0,500';
    target.dataset.rect = '0,0,100,100';
    Object.defineProperty(canvas, 'offsetWidth', { value: 100 });
    expect(visibleAnchorPoint(target, canvas)).toBeUndefined();
    canvas.dataset.rect = '0,0,100,100';
    parent.style.visibility = 'hidden';
    expect(visibleAnchorPoint(target, canvas)).toBeUndefined();
    parent.style.visibility = '';
    target.style.opacity = '0';
    expect(visibleAnchorPoint(target, canvas)).toBeUndefined();
    canvas.remove();
});

it('rejects display-hidden ancestors and zero vertical canvas scale without stale cursor geometry', () => {
    geometry();
    const canvas = document.createElement('div'),
        parent = document.createElement('div'),
        target = document.createElement('div');
    canvas.append(parent);
    parent.append(target);
    document.body.append(canvas);
    target.dataset.rect = '0,0,100,100';
    canvas.dataset.rect = '0,0,100,100';
    parent.style.display = 'none';
    expect(visibleAnchorPoint(target, canvas)).toBeUndefined();
    parent.style.display = '';
    canvas.dataset.rect = '0,0,100,0';
    Object.defineProperty(canvas, 'offsetHeight', { value: 100 });
    expect(visibleAnchorPoint(target, canvas)).toBeUndefined();
    canvas.remove();
});
