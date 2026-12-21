// @vitest-environment node
import { requiredFixture } from './requiredFixture.js';
import { describe, expect, it } from 'vitest';
import type {
    LessonSlide,
    PuckSlideContentInput,
    SlideCursorEvent,
    SlideTimelineEvent,
} from '@signalsafe/learning-core/content/lessonContracts/types';
import { zSlideTimelineEvent } from '@signalsafe/learning-core/content/lessonContracts/zod';
import { duplicateSlideContent } from '../../src/lessons/editor/model.js';
import { timelineEventForCommand } from '../../src/lessons/editor/timelineAuthoring.js';
import {
    componentAnchorReason,
    cursorEnd,
    cursorTimingIssues,
    remapTimelineEvents,
} from '../../src/lessons/editor/timelineCursor.js';

function data(visible = true): PuckSlideContentInput {
    return {
        root: {
            props: {
                title: 'Whole-slide timeline',
                simulator: { visible, size: 'medium', position: 'right' },
            },
        },
        content: [
            {
                type: 'Heading',
                props: { id: 'heading', text: 'Authored heading' },
            },
        ],
    };
}

function cursor(patch: Partial<SlideCursorEvent> = {}): SlideCursorEvent {
    return {
        id: 'occupied',
        atMs: 1000,
        command: 'cursor',
        durationMs: 1000,
        click: true,
        from: { kind: 'component', componentId: 'heading' },
        to: {
            kind: 'simulator',
            anchor: 'email-body',
            recordId: 'saved-email',
        },
        color: '#123456',
        rotationDegrees: 135,
        ...patch,
    };
}

function slide(events: SlideTimelineEvent[], durationMs = 6000): LessonSlide {
    return {
        id: 'slide',
        title: 'Authored title',
        body: 'Preserve authored body',
        note: '',
        transition: 'none',
        durationMs,
        events,
    };
}

describe('complete timeline action replacement', () => {
    it.each(['home', 'messages', 'conversation', 'email', 'browser', 'reveal', 'hide'] as const)(
        'rejects the removed v1/v2 %s command',
        (command) => {
            expect(
                zSlideTimelineEvent.safeParse({ id: 'event', atMs: 1000, command }).success,
            ).toBe(false);
        },
    );

    it('replaces cursor properties with an explicit Home destination', () => {
        const current = cursor();
        const next = timelineEventForCommand('navigate', current, slide([current]), data());
        expect(next).toEqual({
            id: current.id,
            atMs: current.atMs,
            command: 'navigate',
            destination: { app: 'home', screen: 'home' },
        });
        expect(zSlideTimelineEvent.safeParse(next).success).toBe(true);
    });

    it('replaces exact destination properties with a complete valid cursor variant', () => {
        const current: SlideTimelineEvent = {
            id: 'selected',
            command: 'navigate',
            atMs: 2000,
            destination: {
                app: 'email',
                screen: 'detail',
                target: { kind: 'email', id: 'saved-email' },
            },
        };
        const before = JSON.stringify(current);
        const next = timelineEventForCommand('cursor', current, slide([current]), data());
        expect(next).toMatchObject({
            id: current.id,
            command: 'cursor',
            atMs: 2000,
            durationMs: 1000,
            click: true,
            color: '#f97316',
            rotationDegrees: 0,
        });
        expect(next).not.toHaveProperty('destination');
        expect(zSlideTimelineEvent.safeParse(next).success).toBe(true);
        expect(JSON.stringify(current)).toBe(before);
    });

    it('does not normalize or replace an unchanged action and exact saved destination', () => {
        const current: SlideTimelineEvent = {
            id: 'exact',
            atMs: 1234,
            command: 'navigate',
            destination: { app: 'internet', screen: 'CaseSensitivePage' },
        };
        expect(timelineEventForCommand('navigate', current, slide([current]), data())).toBe(
            current,
        );
        const move = cursor();
        expect(timelineEventForCommand('cursor', move, slide([move]), data())).toBe(move);
    });
});

describe('valid cursor defaults', () => {
    it('keeps the requested time when its free interval includes movement and the click ring', () => {
        const current: SlideTimelineEvent = {
            id: 'selected',
            atMs: 2500,
            command: 'navigate',
            destination: { app: 'home', screen: 'home' },
        };
        const occupied = [
            cursor({ atMs: 4000 }),
            cursor({ id: 'early', atMs: 0, durationMs: 1500 }),
        ];
        const original = slide([...occupied, current], 7000);
        const before = JSON.stringify(original);
        const next = timelineEventForCommand('cursor', current, original, data());
        if (next?.command !== 'cursor') throw new Error('Expected an available cursor segment');
        expect(next.atMs).toBe(2500);
        expect(cursorEnd(next)).toBe(4000);
        expect(cursorTimingIssues({ ...original, events: [...occupied, next] })).toEqual([]);
        expect(JSON.stringify(original)).toBe(before);
    });

    it('finds an earlier free gap when the requested time is occupied', () => {
        const occupied = cursor({ atMs: 1000, durationMs: 1500 });
        const current: SlideTimelineEvent = {
            id: 'selected',
            atMs: 2500,
            command: 'navigate',
            destination: { app: 'home', screen: 'home' },
        };
        const original = slide([occupied, current], 4000);
        const next = timelineEventForCommand('cursor', current, original, data());
        if (next?.command !== 'cursor') throw new Error('Expected a free cursor gap');
        expect(next.atMs).toBe(0);
        expect(next.durationMs).toBe(500);
        expect(cursorEnd(next)).toBe(1000);
        expect(cursorTimingIssues({ ...original, events: [occupied, next] })).toEqual([]);
    });

    it('uses the 600ms minimum gap for 100ms motion plus the arrival ring', () => {
        const occupied = cursor({ atMs: 600, durationMs: 900 });
        const current: SlideTimelineEvent = {
            id: 'selected',
            atMs: 0,
            command: 'navigate',
            destination: { app: 'home', screen: 'home' },
        };
        const original = slide([occupied, current], 2000);
        const next = timelineEventForCommand('cursor', current, original, data());
        if (next?.command !== 'cursor') throw new Error('Expected minimum cursor gap');
        expect(next.atMs).toBe(0);
        expect(next.durationMs).toBe(100);
        expect(cursorEnd(next)).toBe(600);
        expect(cursorTimingIssues({ ...original, events: [next, occupied] })).toEqual([]);
        expect(zSlideTimelineEvent.safeParse(next).success).toBe(true);
    });

    it('declines a new segment when every remaining gap is shorter than movement plus ring', () => {
        const current: SlideTimelineEvent = {
            id: 'selected',
            atMs: 500,
            command: 'navigate',
            destination: { app: 'home', screen: 'home' },
        };
        const full = slide([cursor({ atMs: 0, durationMs: 1500 }), current], 2000);
        expect(timelineEventForCommand('cursor', current, full, data())).toBeUndefined();
    });

    it('defaults both anchors to visible canvas content on a slide without a simulator', () => {
        const current: SlideTimelineEvent = {
            id: 'selected',
            atMs: 0,
            command: 'navigate',
            destination: { app: 'home', screen: 'home' },
        };
        const canvas = data(false);
        const next = timelineEventForCommand('cursor', current, slide([current]), canvas);
        if (next?.command !== 'cursor') throw new Error('Expected whole-slide cursor');
        expect(next.from).toEqual({
            kind: 'component',
            componentId: 'heading',
        });
        expect(next.to).toEqual({ kind: 'component', componentId: 'heading' });
        expect(componentAnchorReason(next.from, canvas, next.atMs)).toBeUndefined();
        expect(componentAnchorReason(next.to, canvas, cursorEnd(next) - 1)).toBeUndefined();
    });

    it('uses the visible simulator screen when no canvas components exist and declines an empty hidden slide', () => {
        const current: SlideTimelineEvent = {
            id: 'selected',
            atMs: 0,
            command: 'navigate',
            destination: { app: 'home', screen: 'home' },
        };
        const canvas = data();
        canvas.content = [];
        expect(timelineEventForCommand('cursor', current, slide([current]), canvas)).toMatchObject({
            from: { kind: 'simulator', anchor: 'screen' },
            to: { kind: 'simulator', anchor: 'screen' },
        });
        canvas.root.props.simulator.visible = false;
        expect(
            timelineEventForCommand('cursor', current, slide([current]), canvas),
        ).toBeUndefined();
    });

    it('skips a default anchor that disappears before arrival or the click ring finishes', () => {
        const current: SlideTimelineEvent = {
            id: 'selected',
            atMs: 0,
            command: 'navigate',
            destination: { app: 'home', screen: 'home' },
        };
        const canvas = data(false);
        canvas.content.unshift({
            type: 'Callout',
            props: {
                id: 'disappears',
                text: 'Only briefly visible',
                showAfterSeconds: 0,
                hideAfterSeconds: 1.2,
            },
        });
        const next = timelineEventForCommand('cursor', current, slide([current]), canvas);
        expect(next).toMatchObject({
            from: { kind: 'component', componentId: 'heading' },
            to: { kind: 'component', componentId: 'heading' },
        });
    });

    it('declines a component-only segment whose only anchor disappears during its click ring', () => {
        const current: SlideTimelineEvent = {
            id: 'selected',
            atMs: 0,
            command: 'navigate',
            destination: { app: 'home', screen: 'home' },
        };
        const canvas = data(false);
        canvas.content = [
            {
                type: 'Callout',
                props: {
                    id: 'disappears',
                    text: 'Gone during the ring',
                    showAfterSeconds: 0,
                    hideAfterSeconds: 1.2,
                },
            },
        ];
        expect(
            timelineEventForCommand('cursor', current, slide([current]), canvas),
        ).toBeUndefined();
    });

    it('accepts an anchor visible until the exact half-open segment end', () => {
        const current: SlideTimelineEvent = {
            id: 'selected',
            atMs: 0,
            command: 'navigate',
            destination: { app: 'home', screen: 'home' },
        };
        const canvas = data(false);
        canvas.content = [
            {
                type: 'Callout',
                props: {
                    id: 'ends-together',
                    text: 'Visible through the final ring frame',
                    showAfterSeconds: 0,
                    hideAfterSeconds: 1.5,
                },
            },
        ];
        const next = timelineEventForCommand('cursor', current, slide([current]), canvas);
        if (next?.command !== 'cursor')
            throw new Error('Expected an anchor through the final frame');
        expect(cursorEnd(next)).toBe(1500);
        expect(next.to).toEqual({
            kind: 'component',
            componentId: 'ends-together',
        });
        expect(componentAnchorReason(next.to, canvas, 1499)).toBeUndefined();
        expect(componentAnchorReason(next.to, canvas, 1500)).toMatch(/hidden/i);
    });

    it('skips timed callouts hidden at the insertion time', () => {
        const current: SlideTimelineEvent = {
            id: 'selected',
            atMs: 0,
            command: 'navigate',
            destination: { app: 'home', screen: 'home' },
        };
        const canvas = data(false);
        canvas.content.unshift({
            type: 'Callout',
            props: {
                id: 'future',
                text: 'Not visible yet',
                showAfterSeconds: 3,
                hideAfterSeconds: 5,
            },
        });
        expect(timelineEventForCommand('cursor', current, slide([current]), canvas)).toMatchObject({
            from: { kind: 'component', componentId: 'heading' },
            to: { kind: 'component', componentId: 'heading' },
        });
    });
});

describe('slide duplication and event remapping integration', () => {
    it('uses one identity map for nested canvas parents and event anchors while preserving saved phone source/body/provenance', () => {
        const original = data();
        const sharedId = '48d1d49b-284c-4b81-bce4-8129e146c331';
        original.content = [
            { type: 'Row', props: { id: 'row', gap: 2, alignment: 'start' } },
            {
                type: 'Column',
                props: {
                    id: 'column',
                    parentId: 'row',
                    width: 6,
                    mobileWidth: 12,
                },
            },
            {
                type: 'Heading',
                props: {
                    id: sharedId,
                    parentId: 'column',
                    text: 'Keep this canvas body',
                },
            },
        ];
        original.root.props.simulator.snapshot = {
            simulator: {
                entry_point: { app: 'home', screen: 'home' },
                email: {
                    messages: [
                        {
                            id: sharedId,
                            folder_id: 'inbox',
                            subject: 'Full saved mail',
                            from: 'sender@example.test',
                            body: 'Keep this complete saved email body.',
                        },
                    ],
                },
            },
            simulator_content: {
                record_id: sharedId,
                nested: { preserve: true },
            },
            simulator_source: {
                kind: 'staff-draft',
                draft_id: sharedId,
                template_id: '48d1d49b-284c-4b81-bce4-8129e146c332',
                name: 'Saved phone source',
                updated_at: '2026-11-15T12:00:00Z',
            },
        };
        const events: SlideTimelineEvent[] = [
            cursor({
                from: { kind: 'component', componentId: sharedId },
                to: {
                    kind: 'simulator',
                    anchor: 'email-body',
                    recordId: sharedId,
                },
            }),
            {
                id: 'open-mail',
                atMs: 500,
                command: 'navigate',
                destination: {
                    app: 'email',
                    screen: 'detail',
                    target: { kind: 'email', id: sharedId },
                },
            },
        ];
        const before = JSON.stringify({ original, events });
        const identities = new Map([
            ['row', 'copy-row'],
            ['column', 'copy-column'],
            [sharedId, 'copy-heading'],
        ]);
        const copied = duplicateSlideContent(original, 'Copied slide', identities);
        let nextId = 0;
        const copiedEvents = remapTimelineEvents(
            events,
            identities,
            () => `copy-event-${++nextId}`,
        );
        expect(copied.content.map((block) => block.props.id)).toEqual([
            'copy-row',
            'copy-column',
            'copy-heading',
        ]);
        expect(requiredFixture(copied.content[1], 'copied.content[1]').props).toMatchObject({
            parentId: 'copy-row',
        });
        expect(requiredFixture(copied.content[2], 'copied.content[2]').props).toMatchObject({
            parentId: 'copy-column',
            text: 'Keep this canvas body',
        });
        expect(copiedEvents[0]).toMatchObject({
            id: 'copy-event-1',
            from: { kind: 'component', componentId: 'copy-heading' },
            to: { kind: 'simulator', anchor: 'email-body', recordId: sharedId },
        });
        expect(copiedEvents[1]).toMatchObject({
            id: 'copy-event-2',
            destination: {
                app: 'email',
                screen: 'detail',
                target: { kind: 'email', id: sharedId },
            },
        });
        expect(copied.root.props.simulator.snapshot).toEqual(
            original.root.props.simulator.snapshot,
        );
        expect(copied.root.props.simulator.snapshot).not.toBe(
            original.root.props.simulator.snapshot,
        );
        expect(JSON.stringify({ original, events })).toBe(before);
    });
});
