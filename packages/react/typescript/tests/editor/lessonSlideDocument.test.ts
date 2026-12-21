import { describe, expect, it, vi } from 'vitest';
import type { PuckSlideContentInput } from '@signalsafe/learning-core/content/lessonContracts/types';
function fixtureText(block: PuckSlideContentInput['content'][number]): string {
    if (!('text' in block.props) || typeof block.props.text !== 'string')
        throw new Error('Expected a text component in the legacy lesson fixture');
    return block.props.text;
}
import {
    createSlideDocument,
    slideDocumentSchema,
    slideMarkdown,
} from '../../src/lessons/editor/slideDocument.js';
describe('lesson slide JSON', () => {
    it('creates a fresh document and preserves exact legacy topic and Markdown text', () => {
        const markdown = '# Old body\n\nExact text.  \n';
        const document = createSlideDocument(markdown, 'Lesson', [
            { name: 'First topic', description: 'Exact topic.  \n' },
        ]);
        expect(document.lesson.slides).toHaveLength(1);
        expect(
            Object.values(document.content)
                .flatMap((slide) => slide.content)
                .map(fixtureText),
        ).toEqual(['First topic', 'Exact topic.  \n', markdown]);
        expect(slideMarkdown(document)).toContain(markdown);
        expect(Object.values(document.content)[0]?.content.map((block) => block.type)).toEqual([
            'Heading',
            'Paragraph',
            'Callout',
        ]);
        const callout = Object.values(document.content)[0]?.content[2];
        expect(callout?.type).toBe('Callout');
        if (callout?.type === 'Callout') {
            expect(callout.props.showAfterSeconds).toBe(6);
            expect(callout.props.hideAfterSeconds).toBe(13);
        }
    });
    it('creates slide and block identities on local HTTP without randomUUID', () => {
        const getRandomValues = crypto.getRandomValues.bind(crypto);
        vi.stubGlobal('crypto', { getRandomValues });
        try {
            const document = createSlideDocument('Existing body', 'HTTP lesson');
            const ids = [
                ...document.lesson.slides.map((slide) => slide.id),
                ...Object.values(document.content).flatMap((slide) =>
                    slide.content.map((block) => block.props.id),
                ),
            ];
            expect(new Set(ids).size).toBe(ids.length);
            for (const id of ids)
                expect(id).toMatch(
                    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
                );
        } finally {
            vi.unstubAllGlobals();
        }
    });
    it('supports all 100 legacy category_snapshots alongside the full legacy Markdown bound', () => {
        const document = createSlideDocument(
            'x'.repeat(1000000),
            'Lesson',
            Array.from({ length: 100 }, (_, i) => ({ name: `Topic ${i}`, description: 'Body' })),
        );
        expect(document.lesson.slides).toHaveLength(100);
        expect(
            Object.values(document.content)
                .flatMap((slide) => slide.content)
                .map(fixtureText)
                .filter((text) => text.startsWith('x'))
                .join(''),
        ).toHaveLength(1000000);
    });
    it('rejects malformed versions and mismatched content identities', () => {
        const document = createSlideDocument();
        expect(slideDocumentSchema.safeParse({ ...document, version: true }).success).toBe(false);
        expect(slideDocumentSchema.safeParse({ ...document, content: {} }).success).toBe(false);
    });
    it('rejects duplicate slide identities and out-of-range timeline events', () => {
        const document = createSlideDocument();
        const slide = document.lesson.slides[0];
        if (!slide) throw new Error('Missing slide');
        expect(
            slideDocumentSchema.safeParse({
                ...document,
                lesson: { ...document.lesson, slides: [slide, slide] },
            }).success,
        ).toBe(false);
        expect(
            slideDocumentSchema.safeParse({
                ...document,
                lesson: {
                    ...document.lesson,
                    slides: [
                        {
                            ...slide,
                            events: [
                                {
                                    id: 'late',
                                    command: 'navigate',
                                    destination: { app: 'home', screen: 'home' },
                                    atMs: 17000,
                                },
                            ],
                        },
                    ],
                },
            }).success,
        ).toBe(false);
    });
});

it.each([
    { width: 0 },
    { width: 13 },
    { width: '6' },
    { width: true },
    { parentId: 'missing' },
    { parentId: 'column' },
    { extra: 'forbidden' },
])('rejects malformed column settings: %j', (patch) => {
    const document = createSlideDocument();
    const first = Object.values(document.content)[0];
    const candidate = {
        ...document,
        content: Object.fromEntries(
            Object.entries(document.content).map(([id, content]) => [
                id,
                {
                    ...content,
                    content: [
                        ...(first?.content ?? []),
                        { type: 'Row', props: { id: 'row', gap: 3, alignment: 'stretch' } },
                        {
                            type: 'Column',
                            props: {
                                id: 'column',
                                parentId: 'row',
                                width: 6,
                                mobileWidth: 12,
                                ...patch,
                            },
                        },
                    ],
                },
            ]),
        ),
    };
    expect(slideDocumentSchema.safeParse(candidate).success).toBe(false);
});
