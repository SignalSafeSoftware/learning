import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import {
    CanvasToolsContext,
    ColumnResizeHandle,
} from '../../src/lessons/editor/CanvasLayoutTools.js';
import { fromCanvasData } from '../../src/lessons/editor/PuckCanvasAdapter.js';
import { IMAGE_DEFAULT_PROPS } from '@signalsafe/content-editor-react/ContentImage';

import { SlideTimelineOverlay } from '../../src/lessons/editor/SlideTimelineOverlay.js';
import { visibleAnchorPoint } from '@signalsafe/slide-editor-react/CursorOverlay';
import type { PuckSlideSlotData } from '../../src/lessons/editor/slideCanvasTypes.js';
import type {
    PuckSlideContentInput,
    SlideCursorEvent,
} from '@signalsafe/learning-core/content/lessonContracts/types';

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

const root: PuckSlideContentInput['root'] = {
    props: { title: 'Boundary', simulator: { visible: false, position: 'right', size: 'medium' } },
};

it('measures a resize boundary inside an unlabelled row wrapper', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: HTMLElement,
    ) {
        return new DOMRect(0, this.dataset.blockId === 'left' ? 50 : 20, 800, 200);
    });
    render(
        <CanvasToolsContext.Provider
            value={{
                data: {
                    root,
                    content: [
                        {
                            type: 'Column',
                            props: { id: 'left', parentId: 'row', width: 6, mobileWidth: 12 },
                        },
                        {
                            type: 'Column',
                            props: { id: 'right', parentId: 'row', width: 6, mobileWidth: 12 },
                        },
                    ],
                },
                selectedId: 'left',
                change: vi.fn(),
                inspectImage: vi.fn(),
            }}
        >
            <div>
                <div data-block-id="left">
                    <ColumnResizeHandle id="left" />
                </div>
                <div data-block-id="right" />
            </div>
        </CanvasToolsContext.Provider>,
    );
    expect(screen.getByRole('slider')).toHaveStyle({ top: '-30px', height: '200px' });
});

it('accepts a root slot without legacy editing zones', () => {
    const data: PuckSlideSlotData = {
        root: {
            ...root,
            props: {
                ...root.props,
                slideBlocks: [
                    {
                        type: 'Heading',
                        props: { id: 'heading', text: 'Heading' },
                    },
                ],
            },
        },
        content: [],
    };
    expect(
        fromCanvasData(data, { root, content: data.root.props?.slideBlocks ?? [] })?.content,
    ).toEqual(data.root.props?.slideBlocks);
});

it('accepts the exact flat canvas budget and rejects a 101st authored component', () => {
    const content: PuckSlideSlotData['content'] = Array.from({ length: 101 }, (_, index) => ({
        type: 'Paragraph',
        props: { id: `paragraph-${index}`, text: 'Authored content' },
    }));
    expect(
        fromCanvasData(
            {
                root: {
                    ...root,
                    props: { ...root.props, slideBlocks: content.slice(0, 100) },
                },
                content: [],
            },
            { root, content: content.slice(0, 100) },
        )?.content,
    ).toHaveLength(100);
    expect(
        fromCanvasData(
            {
                root: { ...root, props: { ...root.props, slideBlocks: content } },
                content: [],
            },
            { root, content: content.slice(0, 100) },
        ),
    ).toBeNull();
});

it('accepts twelve nested nonempty canvas levels and rejects a thirteenth', () => {
    const chain = (count: number): PuckSlideSlotData => {
        const blocks: PuckSlideSlotData['content'] = Array.from({ length: count }, (_, index) => ({
            type: 'Container',
            props: { id: `container-${index}`, fluid: false, padding: 0 },
        }));
        for (const [index, block] of blocks.entries()) {
            block.props.childBlocks = blocks.slice(index + 1, index + 2);
        }
        return {
            root: {
                ...root,
                props: { ...root.props, slideBlocks: blocks.slice(0, 1) },
            },
            content: [],
        };
    };
    const authoritative = (count: number) => ({
        root,
        content: Array.from({ length: count }, (_, index) => ({
            type: 'Container' as const,
            props: {
                id: `container-${index}`,
                fluid: false,
                padding: 0,
                ...(index ? { parentId: `container-${index - 1}` } : {}),
            },
        })),
    });
    expect(fromCanvasData(chain(12), authoritative(12))?.content).toHaveLength(12);
    expect(fromCanvasData(chain(13), authoritative(13))).toBeNull();
});

it('rejects a nested Puck move that exhausts the document budget before a following sibling', () => {
    const data: PuckSlideSlotData = {
        root: {
            ...root,
            props: {
                ...root.props,
                slideBlocks: [
                    {
                        type: 'Container',
                        props: {
                            id: 'owner',
                            fluid: false,
                            padding: 0,
                            childBlocks: Array.from({ length: 99 }, (_, index) => ({
                                type: 'Paragraph' as const,
                                props: {
                                    id: `child-${index}`,
                                    text: 'Child',
                                },
                            })),
                        },
                    },
                    {
                        type: 'Heading',
                        props: { id: 'following', text: 'Following sibling' },
                    },
                ],
            },
        },
        content: [],
    };
    const before = structuredClone(data);
    const authoritative = {
        root,
        content: [
            { type: 'Container' as const, props: { id: 'owner', fluid: false, padding: 0 } },
            ...Array.from({ length: 99 }, (_, index) => ({
                type: 'Paragraph' as const,
                props: { id: `child-${index}`, text: 'Child', parentId: 'owner' },
            })),
        ],
    };
    expect(fromCanvasData(data, authoritative)).toBeNull();
    expect(data).toEqual(before);
});

function installGeometry() {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: HTMLElement,
    ) {
        const [x = 0, y = 0, width = 0, height = 0] = (this.dataset.rect ?? '0,0,0,0')
            .split(',')
            .map(Number);
        return new DOMRect(x, y, width, height);
    });
}

it.each(['0,0,0,100', '0,0,100,0'])(
    'rejects a collapsed public cursor target rectangle: %s',
    (rectangle) => {
        installGeometry();
        const canvas = document.createElement('div');
        const target = document.createElement('div');
        canvas.dataset.rect = '0,0,500,500';
        target.dataset.rect = rectangle;
        canvas.append(target);
        document.body.append(canvas);
        try {
            expect(visibleAnchorPoint(target, canvas)).toBeUndefined();
        } finally {
            canvas.remove();
        }
    },
);

function OverlayBoundary({
    hiddenCallout,
    absentImage,
    reverse,
    onIssue,
}: Readonly<{
    hiddenCallout?: boolean;
    absentImage?: boolean;
    reverse?: boolean;
    onIssue: (message: string) => void;
}>) {
    const data: PuckSlideContentInput = {
        root,
        content: [
            { type: 'Heading', props: { id: 'heading', text: 'Heading' } },
            hiddenCallout
                ? {
                      type: 'Callout',
                      props: {
                          id: 'target',
                          text: 'Future text',
                          showAfterSeconds: 5,
                          hideAfterSeconds: 10,
                      },
                  }
                : { type: 'Image', props: { id: 'target', ...IMAGE_DEFAULT_PROPS } },
        ],
    };
    const event: SlideCursorEvent = {
        id: 'cursor',
        command: 'cursor',
        atMs: 0,
        durationMs: 1000,
        click: false,
        from: { kind: 'component', componentId: reverse ? 'heading' : 'target' },
        to: { kind: 'component', componentId: reverse ? 'target' : 'heading' },
        color: '#000000',
        rotationDegrees: 0,
    };
    return (
        <div data-rect="0,0,500,500">
            <div data-block-id="heading" data-rect="100,0,100,100">
                Heading
            </div>
            {!absentImage && (
                <div data-block-id="target" data-rect="0,0,100,100">
                    Image placeholder
                </div>
            )}
            <SlideTimelineOverlay
                data={data}
                events={[event]}
                timeMs={500}
                contextKey="boundary"
                onIssue={onIssue}
            />
        </div>
    );
}

it('anchors an image placeholder to its wrapper before a loaded figure exists', () => {
    installGeometry();
    const issue = vi.fn();
    const view = render(<OverlayBoundary onIssue={issue} />);
    expect(view.container.querySelector('.lesson-demo-cursor')).toHaveStyle({
        left: '100px',
        top: '50px',
    });
    expect(issue).toHaveBeenLastCalledWith('');
});

it.each([false, true])(
    'reports the hidden callout policy for either cursor endpoint (reverse=%s)',
    (reverse) => {
        installGeometry();
        const issue = vi.fn();
        const view = render(<OverlayBoundary hiddenCallout reverse={reverse} onIssue={issue} />);
        expect(view.container.querySelector('.lesson-demo-cursor')).toBeNull();
        expect(issue).toHaveBeenLastCalledWith('The referenced callout is hidden at this time.');
    },
);

it.each([false, true])(
    'reports a missing mounted image without moving the logical cursor (reverse=%s)',
    (reverse) => {
        installGeometry();
        const issue = vi.fn();
        const view = render(<OverlayBoundary absentImage reverse={reverse} onIssue={issue} />);
        expect(view.container.querySelector('.lesson-demo-cursor')).toBeNull();
        expect(issue).toHaveBeenLastCalledWith(
            'The cursor target is not visible on the current simulator page. Choose a matching navigation event or visible target.',
        );
    },
);
