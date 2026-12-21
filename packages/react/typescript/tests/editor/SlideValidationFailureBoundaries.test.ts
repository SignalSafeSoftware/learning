import { expect, it } from 'vitest';
import {
    createSlideDocument,
    slideDocumentStructureSchema,
    slideDocumentSchema,
    slideMarkdown,
    validateSlideContent,
} from '../../src/lessons/editor/slideDocument.js';
import {
    createBootstrapBlock,
    isBootstrapBlockType,
} from '@signalsafe/content-editor-react/bootstrapRegistry';
import { slideAppearance, spacingStyles } from '@signalsafe/content-editor-react/slideAppearance';
function block(type: string, id: string, props: Record<string, unknown> = {}) {
    const defaults = isBootstrapBlockType(type) ? createBootstrapBlock(type, id).props : {};
    return { type, props: { ...defaults, id, ...props } };
}
function input(content: unknown[]) {
    return {
        root: {
            props: {
                title: 'Boundary',
                simulator: { visible: false, size: 'medium', position: 'right' },
            },
        },
        content,
    };
}
function messages(...blocks: ReturnType<typeof block>[]) {
    const result = validateSlideContent(input(blocks));
    return result.success ? [] : result.error.issues.map((issue) => issue.message);
}
it.each([
    'javascript:alert(1)',
    '/relative-player',
    'https://www.youtube-nocookie.com/embed/a#fragment',
])('rejects an unsafe or noncanonical embed source %s', (src) => {
    expect(messages(block('Embed', 'embed', { src }))).toContain(
        'Embeds require an approved HTTPS YouTube privacy or Vimeo player URL.',
    );
});
it('rejects missing and inappropriate action identities and non-tab action targets', () => {
    expect(messages(block('Button', 'button', { action: 'toggle' }))).toContain(
        'This action requires a target identity.',
    );
    expect(messages(block('Button', 'button', { targetId: 'other' }))).toContain(
        'This action cannot use a target identity.',
    );
    expect(
        messages(
            block('Reveal', 'other'),
            block('Button', 'button', {
                action: 'select-tab',
                targetId: 'other',
                targetKey: 'one',
            }),
        ),
    ).toContain('Tab actions require a tabs target.');
    expect(
        messages(block('Button', 'button', { action: 'select-tab', targetId: 'missing' })),
    ).toContain('Tab actions require a tabs target.');
    expect(
        messages(block('Tabs', 'tabs'), block('Tab', 'child', { parentId: 'tabs', eventKey: '' })),
    ).toContain('Interactive child keys cannot be empty.');
});
it('requires boundary captions, unique table sections and semantically valid owners', () => {
    expect(
        messages(
            block('Figure', 'figure'),
            block('Text', 'before', { parentId: 'figure' }),
            block('Figcaption', 'caption', { parentId: 'figure' }),
            block('Text', 'after', { parentId: 'figure' }),
        ),
    ).toContain('Figures require at most one caption, before or after their images.');
    expect(
        messages(
            block('Figure', 'figure'),
            block('Figcaption', 'one', { parentId: 'figure' }),
            block('Figcaption', 'two', { parentId: 'figure' }),
        ),
    ).toContain('Figures require at most one caption, before or after their images.');
    expect(
        messages(
            block('Table', 'table'),
            block('TableHead', 'head', { parentId: 'table' }),
            block('TableHead', 'duplicate', { parentId: 'table' }),
        ),
    ).toContain('Table captions, heads and feet must be unique.');
    expect(
        messages(
            block('Table', 'outer'),
            block('TableCaption', 'caption', { parentId: 'outer' }),
            block('Group', 'group', { parentId: 'caption' }),
            block('Table', 'inner', { parentId: 'group' }),
        ),
    ).toContain('Table captions cannot contain descendant tables.');
    expect(
        messages(block('Text', 'parent'), block('Text', 'child', { parentId: 'parent' })),
    ).toContain('The selected parent cannot contain this component.');
    expect(
        messages(
            block('Cite', 'citation'),
            block('Text', 'child', { parentId: 'citation', element: 'div' }),
        ),
    ).toContain('Citations contain inline span text only.');
});
it('preserves generated literal rejection before structural refinements', () => {
    const document = createSlideDocument();
    for (const candidate of [
        { ...document, version: 2 },
        { ...document, lesson: { ...document.lesson, format: 'deliveryplus-slides-v2' } },
    ]) {
        const result = slideDocumentStructureSchema.safeParse(candidate);
        expect(result.success).toBe(false);
        if (result.success) throw new Error('Wrong literal accepted');
        expect(result.error.issues).toHaveLength(1);
        expect(result.error.issues[0]?.code).toBe('invalid_value');
    }
});
it('rejects reserved block identities, duplicate timeline events and inverted callout visibility', () => {
    const document = createSlideDocument(),
        slide = document.lesson.slides[0];
    if (!slide) throw new Error('Missing slide');
    const reserved = {
        ...document,
        content: { [slide.id]: input([block('Text', '__simulator__')]) },
    };
    const result = slideDocumentStructureSchema.safeParse(reserved);
    expect(result.success).toBe(false);
    if (!result.success)
        expect(result.error.issues.map((issue) => issue.message)).toContain(
            'Block identities must be unique.',
        );
    const event = {
        id: 'event',
        atMs: 0,
        command: 'navigate',
        destination: { app: 'home', screen: 'home' },
    };
    const duplicate = slideDocumentStructureSchema.safeParse({
        ...document,
        lesson: { ...document.lesson, slides: [{ ...slide, events: [event, event] }] },
    });
    expect(duplicate.success).toBe(false);
    if (!duplicate.success)
        expect(duplicate.error.issues.map((issue) => issue.message)).toContain(
            'Events must have unique identities and fit the slide duration.',
        );
    const timed = slideDocumentSchema.safeParse({
        ...document,
        content: {
            [slide.id]: input([
                block('Callout', 'timed', {
                    text: 'Timing',
                    showAfterSeconds: 3,
                    hideAfterSeconds: 2,
                }),
            ]),
        },
    });
    expect(timed.success).toBe(false);
    if (!timed.success)
        expect(timed.error.issues.map((issue) => issue.message)).toContain(
            'Hide time must be later than show time.',
        );
});
it('projects image descriptions and structural-only content without invented text', () => {
    const document = createSlideDocument(),
        slide = document.lesson.slides[0];
    if (!slide) throw new Error('Missing slide');
    const data = document.content[slide.id];
    if (!data) throw new Error('Missing content');
    data.content = [
        {
            type: 'Image',
            props: {
                id: 'image',
                src: 'https://example.test/a.png',
                alt: 'Alternative',
                caption: 'Caption',
                size: 'full',
                alignment: 'center',
            },
        },
        { type: 'Row', props: { id: 'row', gap: 3, alignment: 'start' } },
    ];
    expect(slideMarkdown(document)).toBe('Alternative\n\nCaption\n\n');
    delete document.content[slide.id];
    expect(slideMarkdown(document)).toBe('');
});
it('keeps every explicit border, shadow, alignment and numeric-spacing appearance distinct', () => {
    expect(slideAppearance({ border: 'all', shadow: 'normal' })).toBe('border shadow');
    expect(slideAppearance({ border: 'none', shadow: 'sm' })).toBe('border-0 shadow-sm');
    expect(slideAppearance({ border: 'top' })).toBe('border-top');
    expect(
        spacingStyles({ alignSelf: 'start', flexGrow: true, flexShrink: false, marginTop: 0 })
            .alignSelf,
    ).toBe('flex-start');
    expect(spacingStyles({ alignSelf: 'end' }).alignSelf).toBe('flex-end');
    expect(spacingStyles({ alignSelf: 'center' }).alignSelf).toBe('center');
    expect(spacingStyles({ marginSm: 'default' })).toHaveProperty(
        '--lesson-margin-top-sm',
        undefined,
    );
    expect(spacingStyles({ marginSm: 'bad spacing' })).not.toHaveProperty('--lesson-margin-top-sm');
});

it('materializes generated interaction defaults before authoring refinements', () => {
    const result = validateSlideContent(
        input([
            { type: 'Button', props: { id: 'button' } },
            { type: 'Progress', props: { id: 'progress' } },
            { type: 'PracticeRange', props: { id: 'range' } },
        ]),
    );
    expect(result.success).toBe(true);
    if (!result.success) throw result.error;
    expect(result.data.content['validation-slide']?.content[0]?.props).toMatchObject({
        action: 'none',
    });
    expect(result.data.content['validation-slide']?.content[1]?.props).toMatchObject({
        min: 0,
        max: 100,
        value: 0,
    });
    expect(result.data.content['validation-slide']?.content[2]?.props).toMatchObject({
        min: 0,
        max: 100,
        defaultValue: 50,
    });
    const invalid = validateSlideContent(
        input([
            { type: 'Button', props: { id: 'button', targetId: 'unexpected' } },
            { type: 'Progress', props: { id: 'progress', min: 1 } },
            { type: 'PracticeRange', props: { id: 'range', max: 40 } },
        ]),
    );
    expect(invalid.success).toBe(false);
    if (invalid.success) throw new Error('Invalid default-relative bounds accepted');
    expect(invalid.error.issues.map(({ path, message }) => ({ path, message }))).toEqual([
        {
            path: ['content', 'validation-slide', 'content', 0, 'props', 'targetId'],
            message: 'This action cannot use a target identity.',
        },
        {
            path: ['content', 'validation-slide', 'content', 1, 'props', 'value'],
            message: 'Value must fall between increasing minimum and maximum bounds.',
        },
        {
            path: ['content', 'validation-slide', 'content', 2, 'props', 'defaultValue'],
            message: 'Value must fall between increasing minimum and maximum bounds.',
        },
    ]);
});

it('preserves blank public creation fallbacks, safe links and invalid table-child ordering errors', () => {
    expect(createSlideDocument('', '').lesson.slides[0]?.title).toBe('Slide 1');
    expect(
        createSlideDocument('', 'Lesson', [{ name: '', description: '' }]).lesson.slides[0]?.title,
    ).toBe('Slide');
    expect(messages(block('Button', 'safe', { action: 'link', href: '/local/path' }))).toEqual([]);
    for (const children of [
        [
            block('TableBody', 'body', { parentId: 'table' }),
            block('Text', 'invalid', { parentId: 'table' }),
        ],
        [
            block('Text', 'invalid', { parentId: 'table' }),
            block('TableBody', 'body', { parentId: 'table' }),
        ],
    ])
        expect(messages(block('Table', 'table'), ...children)).toContain(
            'The selected parent cannot contain this component.',
        );
});
