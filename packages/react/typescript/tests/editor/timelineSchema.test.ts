import { describe, expect, it } from 'vitest';
import type {
    LessonSlideDocumentInput,
    SlideCursorEvent,
    SlideNavigateEvent,
    SlideTimelineEvent,
} from '@signalsafe/learning-core/content/lessonContracts/types';
import {
    createSlideDocument,
    slideDocumentSchema,
    slideDocumentStructureSchema,
} from '../../src/lessons/editor/slideDocument.js';

function cursor(patch: Partial<SlideCursorEvent> = {}): SlideCursorEvent {
    return {
        id: 'cursor',
        atMs: 1000,
        command: 'cursor',
        from: { kind: 'component', componentId: 'heading' },
        to: { kind: 'simulator', anchor: 'email-row', recordId: 'authored-email' },
        durationMs: 1000,
        color: '#AbCdEf',
        rotationDegrees: 90,
        click: true,
        ...patch,
    };
}

function navigate(): SlideNavigateEvent {
    return {
        id: 'navigate',
        atMs: 2000,
        command: 'navigate',
        destination: {
            app: 'email',
            screen: 'detail',
            target: { kind: 'email', id: 'authored-email' },
        },
    };
}

function documentWithEvents(events: SlideTimelineEvent[]): LessonSlideDocumentInput {
    const document = createSlideDocument();
    const slide = document.lesson.slides[0];
    if (!slide) throw new Error('Missing slide fixture');
    slide.events = events;
    return document;
}

describe('timeline document protocol', () => {
    it('authors version 3 directly', () => {
        const document = createSlideDocument();
        expect(document.version).toBe(3);
        expect(document.lesson.format).toBe('deliveryplus-slides-v3');
    });
    it.each(['home', 'messages', 'conversation', 'email', 'browser', 'reveal', 'hide'])(
        'rejects retired action %s at the runtime boundary',
        (command) => {
            const document = documentWithEvents([]);
            const slide = document.lesson.slides[0];
            if (!slide) throw new Error('Missing slide fixture');
            expect(
                slideDocumentSchema.safeParse({
                    ...document,
                    lesson: {
                        ...document.lesson,
                        slides: [{ ...slide, events: [{ id: 'old', atMs: 0, command }] }],
                    },
                }).success,
            ).toBe(false);
        },
    );
    it.each([
        { version: 1, format: 'deliveryplus-slides-v2' },
        { version: 2, format: 'deliveryplus-slides-v1' },
    ])('rejects mismatched version and format: %j', ({ version, format }) => {
        const document = documentWithEvents([]);
        const candidate = { ...document, version, lesson: { ...document.lesson, format } };
        expect(slideDocumentStructureSchema.safeParse(candidate).success).toBe(false);
        expect(slideDocumentSchema.safeParse(candidate).success).toBe(false);
    });

    it.each([true, '3', 2.5, 1, 2, 4])('rejects an invalid version: %j', (version) => {
        expect(
            slideDocumentStructureSchema.safeParse({ ...documentWithEvents([]), version }).success,
        ).toBe(false);
    });

    it('preserves unsorted current events and same-time order', () => {
        const first = { ...navigate(), id: 'first', atMs: 0 };
        const second = { ...navigate(), id: 'second', atMs: 0 };
        const document = documentWithEvents([first, second, navigate(), cursor()]);
        expect(slideDocumentSchema.parse(document)).toStrictEqual(document);
    });
    it('preserves dangling component and phone identities for visible semantic diagnostics', () => {
        const document = documentWithEvents([navigate(), cursor()]);
        expect(slideDocumentStructureSchema.safeParse(document).success).toBe(true);
        expect(slideDocumentSchema.safeParse(document).success).toBe(true);
    });

    it('preserves case-sensitive authored browser page IDs', () => {
        const event: SlideNavigateEvent = {
            ...navigate(),
            destination: { app: 'internet', screen: 'AuthoredPageID' },
        };
        const document = documentWithEvents([event]);
        expect(slideDocumentSchema.parse(document).lesson.slides[0]?.events).toEqual([event]);
    });
});

describe('timeline publication timing', () => {
    it('keeps late events editable while rejecting publication', () => {
        const document = documentWithEvents([{ ...navigate(), id: 'late', atMs: 17000 }]);
        expect(slideDocumentStructureSchema.safeParse(document).success).toBe(true);
        expect(slideDocumentSchema.safeParse(document).success).toBe(false);
    });

    it('includes the click ring when a cursor must finish within its slide', () => {
        const document = documentWithEvents([cursor({ atMs: 14501 })]);
        expect(slideDocumentStructureSchema.safeParse(document).success).toBe(true);
        const result = slideDocumentSchema.safeParse(document);
        expect(result.success).toBe(false);
        if (!result.success)
            expect(result.error.issues).toContainEqual({
                code: 'custom',
                path: ['lesson', 'slides', 0, 'events', 0],
                message: 'Cursor motion and its click ring must finish within this slide.',
            });
    });

    it.each([cursor({ atMs: 14500 }), cursor({ atMs: 15000, click: false })])(
        'allows motion and an optional ring to finish exactly at the slide end: %j',
        (event) => {
            expect(slideDocumentSchema.safeParse(documentWithEvents([event])).success).toBe(true);
        },
    );

    it('rejects motion that extends beyond the slide without a click ring', () => {
        const document = documentWithEvents([cursor({ atMs: 15001, click: false })]);
        expect(slideDocumentSchema.safeParse(document).success).toBe(false);
    });

    it.each([2000, 2499])('rejects overlap during motion or the click ring at %i ms', (atMs) => {
        const document = documentWithEvents([
            cursor(),
            cursor({ id: 'second', atMs, click: false }),
        ]);
        expect(slideDocumentStructureSchema.safeParse(document).success).toBe(true);
        const result = slideDocumentSchema.safeParse(document);
        expect(result.success).toBe(false);
        if (!result.success)
            expect(result.error.issues.map((issue) => issue.path)).toEqual([
                ['lesson', 'slides', 0, 'events', 0],
                ['lesson', 'slides', 0, 'events', 1],
            ]);
    });

    it('allows adjacent half-open cursor intervals, even when saved in reverse order', () => {
        const document = documentWithEvents([
            cursor({ id: 'second', atMs: 2500, click: false }),
            cursor(),
        ]);
        expect(slideDocumentSchema.parse(document).lesson.slides[0]?.events).toEqual(
            document.lesson.slides[0]?.events,
        );
    });

    it('does not confuse same-time navigation with an overlapping cursor interval', () => {
        expect(
            slideDocumentSchema.safeParse(documentWithEvents([navigate(), cursor()])).success,
        ).toBe(true);
    });
});

it.each([
    { to: { kind: 'simulator', anchor: 'email-row' } },
    { to: { kind: 'simulator', anchor: 'screen', recordId: 'forbidden' } },
    { to: { kind: 'simulator', anchor: 'css-selector', recordId: 'forbidden' } },
    { from_: { kind: 'component', componentId: 'heading' } },
    { durationMs: 99 },
    { durationMs: '1000' },
    { color: 'red' },
    { rotationDegrees: 181 },
    { click: 'true' },
])('rejects malformed cursor transport fields: %j', (patch) => {
    const document = documentWithEvents([cursor()]);
    const slide = document.lesson.slides[0];
    if (!slide) throw new Error('Missing slide fixture');
    const candidate = {
        ...document,
        lesson: {
            ...document.lesson,
            slides: [{ ...slide, events: [{ ...cursor(), ...patch }] }],
        },
    };
    expect(slideDocumentStructureSchema.safeParse(candidate).success).toBe(false);
});
