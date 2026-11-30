import { useCallback } from 'react';
import { CursorOverlay } from '@signalsafe/slide-editor-react/CursorOverlay';
import type {
    PuckSlideContentInput,
    SlideCursorAnchor,
    SlideTimelineEvent,
} from '@signalsafe/learning-core/content/lessonContracts/types';
import { resolveLessonSimulatorAnchor } from './LessonSimulatorAnchors.js';
import { componentAnchorReason, timelineCursorAt } from './timelineCursor.js';
const ANCHOR_ATTRIBUTES = [
    'hidden',
    'style',
    'class',
    'data-simulator-anchor',
    'data-simulator-record-id',
    'data-lesson-navigation-ready',
];
/** Resolve lesson component/phone records; the portable slide owner measures and animates. */
export function SlideTimelineOverlay({
    events,
    timeMs,
    data,
    contextKey,
    onIssue,
}: Readonly<{
    events: readonly SlideTimelineEvent[];
    timeMs: number;
    data: PuckSlideContentInput;
    contextKey: string;
    onIssue?: (message: string) => void;
}>) {
    const resolve = useCallback(
        (canvas: HTMLElement, anchor: SlideCursorAnchor): HTMLElement | undefined => {
            if (componentAnchorReason(anchor, data, timeMs)) return;
            if (anchor.kind === 'component') {
                const node = Array.from(
                    canvas.querySelectorAll<HTMLElement>('[data-block-id]'),
                ).find((node) => node.dataset.blockId === anchor.componentId);
                const block = data.content.find((item) => item.props.id === anchor.componentId);
                return block?.type === 'Image'
                    ? (node?.querySelector<HTMLElement>('figure, img') ?? node)
                    : node;
            }
            const phone = Array.from(canvas.querySelectorAll<HTMLElement>('[data-block-id]')).find(
                (node) => node.dataset.blockId === '__simulator__',
            );
            return phone?.querySelector('[data-lesson-navigation-ready="true"]')
                ? resolveLessonSimulatorAnchor(phone, anchor)
                : undefined;
        },
        [data, timeMs],
    );

    const reason = useCallback(
        (anchor: SlideCursorAnchor) =>
            componentAnchorReason(anchor, data, timeMs) ??
            'The cursor target is not visible on the current simulator page. Choose a matching navigation event or visible target.',
        [data, timeMs],
    );
    const current = timelineCursorAt(events, timeMs);
    const cursor = current && {
        event: current.event,
        progress: current.progress,
        ...(current.ringProgress === undefined ? {} : { ringProgress: current.ringProgress }),
    };
    return (
        <CursorOverlay
            {...(cursor === undefined ? {} : { cursor: cursor })}
            contextKey={contextKey}
            resolve={resolve}
            reason={reason}
            {...(onIssue === undefined ? {} : { onIssue: onIssue })}
            mutationAttributes={ANCHOR_ATTRIBUTES}
        />
    );
}
