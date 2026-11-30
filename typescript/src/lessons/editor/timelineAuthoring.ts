import type {
    LessonSlide,
    PuckSlideContentInput,
    SlideCursorEvent,
    SlideTimelineEvent,
} from '@signalsafe/learning-core/content/lessonContracts/types';
import { componentAnchorReason, cursorEnd } from './timelineCursor.js';

/** Replace the complete variant so switching action never leaves stale wire fields. */
export function timelineEventForCommand(
    command: SlideTimelineEvent['command'],
    current: SlideTimelineEvent,
    slide: LessonSlide,
    data: PuckSlideContentInput,
): SlideTimelineEvent | undefined {
    const base = { id: current.id, atMs: current.atMs };
    if (command === current.command) return current;
    if (command === 'navigate')
        return { ...base, command, destination: { app: 'home', screen: 'home' } };
    const occupied = slide.events
        .filter(
            (event): event is SlideCursorEvent =>
                event.command === 'cursor' && event.id !== current.id,
        )
        .sort((a, b) => a.atMs - b.atMs);
    const gaps: { start: number; end: number }[] = [];
    let start = 0;
    for (const event of occupied) {
        if (start < event.atMs) gaps.push({ start, end: event.atMs });
        start = Math.max(start, cursorEnd(event));
    }
    if (start < slide.durationMs) gaps.push({ start, end: slide.durationMs });
    const gap =
        gaps.find((item) => current.atMs >= item.start && current.atMs + 600 <= item.end) ??
        gaps.find((item) => item.end - item.start >= 600);
    if (!gap) return;
    const atMs =
        current.atMs >= gap.start && current.atMs + 600 <= gap.end ? current.atMs : gap.start;
    const durationMs = Math.min(1000, gap.end - atMs - 500);
    const component = data.content.find((block) => {
        const anchor = { kind: 'component' as const, componentId: block.props.id };
        return (
            !componentAnchorReason(anchor, data, atMs) &&
            !componentAnchorReason(anchor, data, atMs + durationMs + 499)
        );
    });
    if (!component && !data.root.props.simulator.visible) return;
    return {
        id: current.id,
        atMs,
        command,
        from: component
            ? { kind: 'component', componentId: component.props.id }
            : { kind: 'simulator', anchor: 'screen' },
        to:
            !data.root.props.simulator.visible && component
                ? { kind: 'component', componentId: component.props.id }
                : { kind: 'simulator', anchor: 'screen' },
        durationMs,
        color: '#f97316',
        rotationDegrees: 0,
        click: true,
    };
}
