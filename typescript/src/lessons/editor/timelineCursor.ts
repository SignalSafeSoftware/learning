import type {
    LessonSlide,
    PuckSlideContentInput,
    SlideCursorAnchor,
    SlideCursorEvent,
    SlideTimelineEvent,
} from '@signalsafe/learning-core/content/lessonContracts/types';

export const CURSOR_CLICK_DURATION_MS = 500;

/** Canonical semantic identity is independent of JSON object key order. */
export function cursorAnchorId(anchor: SlideCursorAnchor): string {
    return JSON.stringify(
        anchor.kind === 'component'
            ? [anchor.kind, anchor.componentId]
            : [anchor.kind, anchor.anchor, 'recordId' in anchor ? anchor.recordId : null],
    );
}

export function cursorEnd(event: SlideCursorEvent): number {
    return event.atMs + event.durationMs + (event.click ? CURSOR_CLICK_DURATION_MS : 0);
}

/** Half-open segments: one clock controls movement, arrival and the visual ring. */
export function timelineCursorAt(events: readonly SlideTimelineEvent[], timeMs: number) {
    const active = events.filter(
        (event): event is SlideCursorEvent =>
            event.command === 'cursor' && timeMs >= event.atMs && timeMs < cursorEnd(event),
    );
    // Invalid overlapping drafts have no ambiguous cursor. Valid documents prohibit overlap.
    const event = active[0];
    if (active.length !== 1 || !event) return undefined;
    const elapsed = timeMs - event.atMs;
    return {
        event,
        progress: Math.min(1, Math.max(0, elapsed / event.durationMs)),
        ringProgress:
            event.click && elapsed >= event.durationMs
                ? (elapsed - event.durationMs) / CURSOR_CLICK_DURATION_MS
                : undefined,
    };
}

export function cursorTimingIssues(slide: LessonSlide): { eventId: string; message: string }[] {
    const cursors = slide.events.filter((event) => event.command === 'cursor');
    return cursors.flatMap((event, index) => {
        if (cursorEnd(event) > slide.durationMs)
            return [
                {
                    eventId: event.id,
                    message: 'Cursor motion and its click ring must finish within this slide.',
                },
            ];
        if (
            cursors.some(
                (other, otherIndex) =>
                    otherIndex !== index &&
                    event.atMs < cursorEnd(other) &&
                    other.atMs < cursorEnd(event),
            )
        )
            return [
                {
                    eventId: event.id,
                    message:
                        'Cursor segments cannot overlap. Move this event or shorten its duration.',
                },
            ];
        return [];
    });
}

export function componentAnchorReason(
    anchor: SlideCursorAnchor,
    data: PuckSlideContentInput,
    timeMs?: number,
): string | undefined {
    if (anchor.kind === 'simulator')
        return data.root.props.simulator.visible
            ? undefined
            : 'The simulator is hidden on this slide.';
    const block = data.content.find((item) => item.props.id === anchor.componentId);
    if (!block) return 'The referenced slide component no longer exists.';
    if (
        block.type === 'Callout' &&
        timeMs !== undefined &&
        (timeMs < block.props.showAfterSeconds * 1000 ||
            timeMs >= block.props.hideAfterSeconds * 1000)
    )
        return 'The referenced callout is hidden at this time.';
    return undefined;
}

/** Duplicate component identities only; phone record IDs and semantic roles are unchanged. */
export function remapTimelineEvents(
    events: readonly SlideTimelineEvent[],
    identities: ReadonlyMap<string, string>,
    newEventId: () => string,
): SlideTimelineEvent[] {
    const anchor = (value: SlideCursorAnchor): SlideCursorAnchor =>
        value.kind === 'component'
            ? { ...value, componentId: identities.get(value.componentId) ?? value.componentId }
            : structuredClone(value);
    return events.map((event) =>
        event.command === 'cursor'
            ? {
                  ...structuredClone(event),
                  id: newEventId(),
                  from: anchor(event.from),
                  to: anchor(event.to),
              }
            : { ...structuredClone(event), id: newEventId() },
    );
}
