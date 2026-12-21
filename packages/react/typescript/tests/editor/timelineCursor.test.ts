// @vitest-environment node
import { requiredFixture } from './requiredFixture.js';
import { describe, expect, it } from 'vitest';
import type {
    LessonSlide,
    PuckSlideContentInput,
    SlideCursorEvent,
    SlideTimelineEvent,
} from '@signalsafe/learning-core/content/lessonContracts/types';
import { duplicateSlideContent } from '../../src/lessons/editor/model.js';
import {
    componentAnchorReason,
    cursorEnd,
    cursorTimingIssues,
    remapTimelineEvents,
    timelineCursorAt,
} from '../../src/lessons/editor/timelineCursor.js';

function cursor(patch: Partial<SlideCursorEvent> = {}): SlideCursorEvent {
    return {
        id: 'move-to-heading',
        command: 'cursor',
        atMs: 1000,
        durationMs: 1000,
        from: { kind: 'simulator', anchor: 'home-control' },
        to: { kind: 'component', componentId: 'heading' },
        color: '#335577',
        rotationDegrees: 90,
        click: true,
        ...patch,
    };
}

function slide(events: SlideTimelineEvent[], durationMs = 5000): LessonSlide {
    return {
        id: 'slide-one',
        title: 'Cursor timing',
        body: '',
        note: '',
        transition: 'none',
        durationMs,
        events,
    };
}

function content(): PuckSlideContentInput {
    return {
        root: {
            props: {
                title: 'Anchored slide',
                simulator: { visible: true, size: 'medium', position: 'right' },
            },
        },
        content: [
            { type: 'Heading', props: { id: 'heading', text: 'Target heading' } },
            {
                type: 'Callout',
                props: {
                    id: 'timed-callout',
                    text: 'Visible from two through four seconds',
                    showAfterSeconds: 2,
                    hideAfterSeconds: 4,
                },
            },
        ],
    };
}

describe('cursor clock evaluation', () => {
    it.each([
        [999, undefined, undefined],
        [1000, 0, undefined],
        [1250, 0.25, undefined],
        [1500, 0.5, undefined],
        [1999, 0.999, undefined],
        [2000, 1, 0],
        [2250, 1, 0.5],
        [2499, 1, 0.998],
        [2500, undefined, undefined],
    ])('uses the same clock at %i ms for motion and arrival ring', (time, progress, ring) => {
        const event = cursor();
        const state = timelineCursorAt([event], time);
        if (progress === undefined) expect(state).toBeUndefined();
        else {
            expect(state?.event).toEqual(event);
            expect(state?.progress).toBeCloseTo(progress);
            if (ring === undefined) expect(state?.ringProgress).toBeUndefined();
            else expect(state?.ringProgress).toBeCloseTo(ring);
        }
    });

    it('ends a no-click segment at arrival without displaying a ring', () => {
        const event = cursor({ click: false });
        expect(cursorEnd(event)).toBe(2000);
        expect(cursorEnd(cursor())).toBe(2500);
        expect(timelineCursorAt([event], 1500)).toMatchObject({ progress: 0.5 });
        expect(timelineCursorAt([event], 1999)?.ringProgress).toBeUndefined();
        expect(timelineCursorAt([event], 2000)).toBeUndefined();
        expect(timelineCursorAt([event], 2250)).toBeUndefined();
    });

    it('reconstructs time T after forward playback, reverse seeks, and JSON reopen', () => {
        const events: SlideTimelineEvent[] = [
            {
                id: 'open-home',
                atMs: 0,
                command: 'navigate',
                destination: { app: 'home', screen: 'home' },
            },
            cursor(),
            {
                id: 'open-page',
                atMs: 1500,
                command: 'navigate',
                destination: { app: 'internet', screen: 'AccountPage' },
            },
        ];
        const baseline = JSON.stringify(events);
        const targets = [1000, 1500, 2000, 2250, 2500];
        const expected = targets.map((time) => timelineCursorAt(events, time));
        for (const time of [0, 999, 1000, 1700, 2000, 2400, 4999, 2500, 2000, 1500, 0])
            timelineCursorAt(events, time);
        expect(targets.map((time) => timelineCursorAt(events, time))).toEqual(expected);
        const reopened: SlideTimelineEvent[] = JSON.parse(baseline);
        expect(targets.map((time) => timelineCursorAt(reopened, time))).toEqual(expected);
        expect(JSON.stringify(events)).toBe(baseline);
    });

    it('hides overlapping drafts and switches adjacent segments at their shared boundary', () => {
        const first = cursor();
        const overlap = cursor({ id: 'overlap', atMs: 1500 });
        expect(timelineCursorAt([first, overlap], 1400)?.event.id).toBe(first.id);
        expect(timelineCursorAt([first, overlap], 1750)).toBeUndefined();
        expect(timelineCursorAt([first, overlap], 2250)).toBeUndefined();
        expect(timelineCursorAt([first, overlap], 2500)?.event.id).toBe(overlap.id);
        const next = cursor({ id: 'adjacent', atMs: 2500, click: false });
        expect(timelineCursorAt([next, first], 2499)?.event.id).toBe(first.id);
        expect(timelineCursorAt([next, first], 2500)).toMatchObject({
            event: next,
            progress: 0,
            ringProgress: undefined,
        });
    });
});

describe('cursor timing diagnostics', () => {
    it('includes the ring in slide bounds while permitting exact arrival at the end', () => {
        const event = cursor();
        expect(cursorTimingIssues(slide([event], 2500))).toEqual([]);
        expect(cursorTimingIssues(slide([event], 2499))).toEqual([
            { eventId: event.id, message: expect.stringMatching(/finish within this slide/i) },
        ]);
        expect(cursorTimingIssues(slide([cursor({ click: false })], 2000))).toEqual([]);
    });

    it('reports each overlapping cursor while allowing navigation and touching endpoints', () => {
        const first = cursor();
        const overlap = cursor({ id: 'overlap', atMs: 2250, click: false });
        const issues = cursorTimingIssues(slide([overlap, first]));
        expect(issues.map((issue) => issue.eventId).sort()).toEqual([first.id, overlap.id].sort());
        expect(issues.every((issue) => /cannot overlap/i.test(issue.message))).toBe(true);
        expect(
            cursorTimingIssues(
                slide([
                    first,
                    {
                        id: 'open-home',
                        command: 'navigate',
                        destination: { app: 'home', screen: 'home' },
                        atMs: 1000,
                    },
                    cursor({ id: 'adjacent', atMs: 2500, click: false }),
                ]),
            ),
        ).toEqual([]);
    });
});

describe('cursor component anchors', () => {
    it.each([
        [1999, true],
        [2000, false],
        [3999, false],
        [4000, true],
    ])('resolves a timed callout only while visible at %i ms', (time, hidden) => {
        const reason = componentAnchorReason(
            { kind: 'component', componentId: 'timed-callout' },
            content(),
            time,
        );
        if (hidden) expect(reason).toMatch(/callout is hidden/i);
        else expect(reason).toBeUndefined();
    });

    it('retains missing component and hidden simulator diagnostics without a fallback', () => {
        const data = content();
        expect(
            componentAnchorReason({ kind: 'component', componentId: 'deleted' }, data, 3000),
        ).toMatch(/no longer exists/i);
        expect(
            componentAnchorReason({ kind: 'component', componentId: 'heading' }, data, 0),
        ).toBeUndefined();
        expect(
            componentAnchorReason({ kind: 'component', componentId: 'timed-callout' }, data),
        ).toBeUndefined();
        data.root.props.simulator.visible = false;
        expect(componentAnchorReason({ kind: 'simulator', anchor: 'screen' }, data, 3000)).toMatch(
            /simulator is hidden/i,
        );
        expect(
            componentAnchorReason(
                { kind: 'simulator', anchor: 'email-body', recordId: 'heading' },
                data,
                3000,
            ),
        ).toMatch(/simulator is hidden/i);
    });
});

describe('duplicate timeline identities', () => {
    it('remaps canvas anchors while preserving colliding phone record and provenance IDs', () => {
        const original = content();
        const sharedId = '48d1d49b-284c-4b81-bce4-8129e146c331';
        requiredFixture(original.content[0], 'original.content[0]').props.id = sharedId;
        original.root.props.simulator.snapshot = {
            simulator: {
                entry_point: {
                    app: 'phone',
                    screen: 'contacts',
                    target: { kind: 'contact', id: sharedId },
                },
                contacts: [{ id: sharedId, display_name: 'Preserve phone record' }],
            },
            simulator_content: { source_record_id: sharedId },
            simulator_source: {
                kind: 'staff-draft',
                draft_id: sharedId,
                template_id: '48d1d49b-284c-4b81-bce4-8129e146c332',
                updated_at: '2026-11-15T12:00:00Z',
                name: 'Preserve saved source',
            },
        };
        const events: SlideTimelineEvent[] = [
            cursor({
                from: { kind: 'component', componentId: sharedId },
                to: { kind: 'simulator', anchor: 'contact-row', recordId: sharedId },
            }),
            cursor({
                id: 'move-back',
                atMs: 3000,
                from: { kind: 'simulator', anchor: 'home-control' },
                to: { kind: 'component', componentId: 'missing-component' },
            }),
            {
                id: 'open-contact',
                atMs: 500,
                command: 'navigate',
                destination: {
                    app: 'phone',
                    screen: 'contacts',
                    target: { kind: 'contact', id: sharedId },
                },
            },
            {
                id: 'legacy-home',
                atMs: 0,
                command: 'navigate',
                destination: { app: 'home', screen: 'home' },
            },
        ];
        const before = JSON.stringify({ original, events });
        const duplicate = duplicateSlideContent(original, 'Independent duplicate');
        const copiedHeading = duplicate.content[0];
        if (!copiedHeading) throw new Error('Missing copied heading');
        expect(copiedHeading.props.id).not.toBe(sharedId);
        let nextId = 0;
        const remapped = remapTimelineEvents(
            events,
            new Map([[sharedId, copiedHeading.props.id]]),
            () => `copied-event-${++nextId}`,
        );
        expect(remapped.map((event) => event.id)).toEqual([
            'copied-event-1',
            'copied-event-2',
            'copied-event-3',
            'copied-event-4',
        ]);
        expect(remapped[0]).toMatchObject({
            from: { kind: 'component', componentId: copiedHeading.props.id },
            to: { kind: 'simulator', anchor: 'contact-row', recordId: sharedId },
            color: '#335577',
            rotationDegrees: 90,
        });
        expect(remapped[1]).toMatchObject({
            from: { kind: 'simulator', anchor: 'home-control' },
            to: { kind: 'component', componentId: 'missing-component' },
        });
        expect(remapped[2]).toMatchObject({
            destination: {
                app: 'phone',
                screen: 'contacts',
                target: { kind: 'contact', id: sharedId },
            },
        });
        expect(duplicate.root.props.simulator.snapshot).toEqual(
            original.root.props.simulator.snapshot,
        );
        expect(duplicate.root.props.simulator.snapshot).not.toBe(
            original.root.props.simulator.snapshot,
        );
        const first = remapped[0];
        if (first?.command !== 'cursor' || first.from.kind !== 'component')
            throw new Error('Missing copied cursor component anchor');
        first.from.componentId = 'edit-only-copy';
        expect(JSON.stringify({ original, events })).toBe(before);
    });
});
