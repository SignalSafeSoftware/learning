import { requiredFixture } from './requiredFixture.js';
import { describe, expect, it } from 'vitest';
import type {
    SlideCursorEvent,
    SlideTimelineEvent,
} from '@signalsafe/learning-core/content/lessonContracts/types';
import {
    createLessonSimulatorSnapshot,
    resolveSlideSimulator,
    setSlideSimulatorSnapshot,
} from '../../src/lessons/editor/LessonSimulatorLibrary.js';
import {
    createSlideDocument,
    slideDocumentSchema,
    slideDocumentStructureSchema,
} from '../../src/lessons/editor/slideDocument.js';
import { lessonTimelineIssues } from '../../src/lessons/editor/timelineIssues.js';

function snapshot(id: string, name: string) {
    return createLessonSimulatorSnapshot(
        {
            entry_point: { app: 'home', screen: 'home' },
            email: {
                messages: [
                    {
                        id,
                        folder_id: 'inbox',
                        subject: 'Same visible subject',
                        from: 'sender@example.test',
                        body: `${name} complete saved body`,
                    },
                ],
            },
        },
        { source_note: name },
        {
            kind: 'staff-draft',
            draft_id:
                name === 'Original'
                    ? '48d1d49b-284c-4b81-bce4-8129e146c331'
                    : '48d1d49b-284c-4b81-bce4-8129e146c333',
            template_id: '48d1d49b-284c-4b81-bce4-8129e146c332',
            updated_at: '2026-11-15T12:00:00Z',
            name,
        },
    );
}

function cursor(patch: Partial<SlideCursorEvent> = {}): SlideCursorEvent {
    return {
        id: 'cursor',
        atMs: 1000,
        command: 'cursor',
        durationMs: 500,
        click: true,
        from: { kind: 'component', componentId: 'heading' },
        to: { kind: 'simulator', anchor: 'email-body', recordId: 'original-email' },
        color: '#123456',
        rotationDegrees: 0,
        ...patch,
    };
}

function fixture(
    events: SlideTimelineEvent[] = [
        {
            id: 'open-original-email',
            atMs: 500,
            command: 'navigate',
            destination: {
                app: 'email',
                screen: 'detail',
                target: { kind: 'email', id: 'original-email' },
            },
        },
        cursor(),
    ],
) {
    const document = createSlideDocument();
    document.version = 3;
    document.lesson.format = 'deliveryplus-slides-v3';
    const slide = document.lesson.slides[0];
    if (!slide) throw new Error('Missing test slide');
    slide.events = events;
    const data = requiredFixture(document.content[slide.id], 'timeline slide content');
    data.content = [{ type: 'Heading', props: { id: 'heading', text: 'Same heading text' } }];
    data.root.props.simulator = {
        visible: true,
        size: 'medium',
        position: 'right',
        snapshot: snapshot('original-email', 'Original'),
    };
    // The local snapshot owns references, even if the legacy fallback retains the old record.
    document.simulator = snapshot('original-email', 'Original').simulator;
    return { document, slide, data };
}

describe('timeline source and component reference diagnostics', () => {
    it('retains authored references after source replacement and diagnoses missing exact records without using the legacy fallback', () => {
        const { document, slide } = fixture();
        const before = JSON.stringify(document);
        expect(lessonTimelineIssues(document)).toEqual([]);
        const replacement = snapshot('replacement-email', 'Replacement');
        const replacementBefore = JSON.stringify(replacement);
        const next = setSlideSimulatorSnapshot(document, slide.id, replacement);
        if (!next) throw new Error('Source replacement was not applied');
        const issues = lessonTimelineIssues(next);
        expect(issues).toHaveLength(2);
        expect(issues).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    slideId: slide.id,
                    blockId: '__simulator__',
                    field: 'Event 1 destination',
                    title: 'Timeline event',
                    message: expect.stringMatching(/unavailable/i),
                }),
                expect.objectContaining({
                    slideId: slide.id,
                    field: 'Event 2 cursor to',
                    message: expect.stringMatching(/record is unavailable/i),
                }),
            ]),
        );
        expect(next.lesson.slides[0]?.events).toEqual(slide.events);
        expect(resolveSlideSimulator(next, slide.id)).toEqual(replacement);
        expect(JSON.stringify(document)).toBe(before);
        expect(JSON.stringify(replacement)).toBe(replacementBefore);
        expect(slideDocumentStructureSchema.safeParse(next).success).toBe(true);
    });

    it('diagnoses a deleted component instead of retargeting another component with identical text', () => {
        const { document, slide, data } = fixture([cursor()]);
        data.content = [
            { type: 'Heading', props: { id: 'replacement-heading', text: 'Same heading text' } },
        ];
        const before = JSON.stringify(document);
        const issues = lessonTimelineIssues(document);
        expect(issues).toEqual([
            expect.objectContaining({
                slideId: slide.id,
                field: 'Event 1 cursor from',
                message: expect.stringMatching(/no longer exists/i),
            }),
        ]);
        expect(slide.events[0]).toMatchObject({
            from: { kind: 'component', componentId: 'heading' },
        });
        expect(JSON.stringify(document)).toBe(before);
    });

    it('diagnoses hidden simulator anchors while retaining their exact semantic role and record ID', () => {
        const { document, data } = fixture([cursor()]);
        data.root.props.simulator.visible = false;
        const before = JSON.stringify(document);
        expect(lessonTimelineIssues(document)).toEqual([
            expect.objectContaining({
                field: 'Event 1 cursor to',
                message: expect.stringMatching(/simulator is hidden/i),
            }),
        ]);
        expect(JSON.stringify(document)).toBe(before);
    });

    it('advises an exact navigation when the simulator is hidden without changing its destination', () => {
        const { document, slide, data } = fixture();
        slide.events = [requiredFixture(slide.events[0], 'first timeline event')];
        data.root.props.simulator.visible = false;
        const before = JSON.stringify(document);
        expect(lessonTimelineIssues(document)).toEqual([
            expect.objectContaining({
                field: 'Event 1 destination',
                message: expect.stringMatching(/simulator is hidden/i),
            }),
        ]);
        expect(JSON.stringify(document)).toBe(before);
    });

    it('retains both hidden-simulator and missing-destination explanations for the same event', () => {
        const destination = {
            app: 'email' as const,
            screen: 'detail',
            target: { kind: 'email' as const, id: 'missing-email' },
        };
        const { document, data } = fixture([
            { id: 'missing', atMs: 500, command: 'navigate', destination },
        ]);
        data.root.props.simulator.visible = false;
        const before = JSON.stringify(document);
        expect(lessonTimelineIssues(document)).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    field: 'Event 1 destination',
                    message: expect.stringMatching(/simulator is hidden/i),
                }),
                expect.objectContaining({
                    field: 'Event 1 destination',
                    message: expect.stringMatching(/unavailable/i),
                }),
            ]),
        );
        expect(JSON.stringify(document)).toBe(before);
    });

    it.each([
        {
            app: 'email' as const,
            screen: 'detail',
            target: { kind: 'email' as const, id: 'missing-email' },
        },
        {
            app: 'email' as const,
            screen: 'detail',
            target: { kind: 'contact' as const, id: 'original-email' },
        },
    ])(
        'reports an unavailable or incompatible exact destination without selecting a first record: %j',
        (destination) => {
            const { document, slide } = fixture([
                { id: 'missing', atMs: 500, command: 'navigate', destination },
            ]);
            const before = JSON.stringify(document);
            expect(lessonTimelineIssues(document)).toEqual([
                expect.objectContaining({
                    slideId: slide.id,
                    field: 'Event 1 destination',
                    message: expect.stringMatching(/unavailable/i),
                }),
            ]);
            expect(slide.events[0]).toMatchObject({ destination });
            expect(JSON.stringify(document)).toBe(before);
            expect(slideDocumentStructureSchema.safeParse(document).success).toBe(true);
        },
    );

    it('keeps simultaneous cursor segments in the draft and advises both events about overlap', () => {
        const { document, slide } = fixture([
            cursor({ id: 'first', atMs: 1000, durationMs: 1000 }),
            cursor({ id: 'second', atMs: 2250 }),
        ]);
        const before = JSON.stringify(document);
        const issues = lessonTimelineIssues(document);
        expect(issues).toHaveLength(2);
        expect(issues).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    field: 'Event 1 time',
                    message: expect.stringMatching(/cannot overlap/i),
                }),
                expect.objectContaining({
                    field: 'Event 2 time',
                    message: expect.stringMatching(/cannot overlap/i),
                }),
            ]),
        );
        expect(slide.events.map((event) => event.id)).toEqual(['first', 'second']);
        expect(slideDocumentStructureSchema.safeParse(document).success).toBe(true);
        expect(slideDocumentSchema.safeParse(document).success).toBe(false);
        expect(JSON.stringify(document)).toBe(before);
    });
});
