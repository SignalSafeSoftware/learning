import { canContainContentBlock } from '@signalsafe/content-editor-react/contentContainment';
import { describe, expect, it } from 'vitest';
import {
    blockFamily,
    duplicateBlocks,
    reorderBlocks,
} from '@signalsafe/content-editor-react/authoringActions';
import { orderedSlideBlocks } from '@signalsafe/content-editor-react/layout';
import { copyComponent } from '../../src/lessons/editor/reusableContent.js';
import {
    createSlideDocument,
    slideDocumentSchema,
    slideDocumentStructureSchema,
    validateSlideContent,
} from '../../src/lessons/editor/slideDocument.js';
function reparent<Block extends { props: { id: string } }>(block: Block, parentId: string): Block {
    return { ...block, props: { ...block.props, parentId } };
}
function treeDocument() {
    const legacy = createSlideDocument();
    const id = legacy.lesson.slides[0]!.id;
    return slideDocumentStructureSchema.parse({
        ...legacy,
        version: 3,
        lesson: { ...legacy.lesson, format: 'deliveryplus-slides-v3' },
        content: {
            [id]: {
                ...legacy.content[id],
                content: [
                    { type: 'Container', props: { id: 'a' } },
                    { type: 'Container', props: { id: 'b', parentId: 'a' } },
                    { type: 'Container', props: { id: 'c', parentId: 'b' } },
                    { type: 'Container', props: { id: 'd', parentId: 'c' } },
                    {
                        type: 'Paragraph',
                        props: { id: 'text', parentId: 'd', text: 'Deep content' },
                    },
                    { type: 'Container', props: { id: 'other' } },
                ],
            },
        },
    });
}
describe('generalized slide document trees', () => {
    it('copies and deletes every descendant beyond the former three-level limit', () => {
        const content = Object.values(treeDocument().content)[0]!;
        const family = blockFamily(content.content, 'a');
        expect(family.map((block) => block.props.id)).toEqual(['a', 'b', 'c', 'd', 'text']);
        const identities = new Map(
            family.map((block) => [block.props.id, `copy-${block.props.id}`]),
        );
        expect(duplicateBlocks(family, identities).at(-1)?.props).toMatchObject({
            id: 'copy-text',
            parentId: 'copy-d',
            text: 'Deep content',
        });
        const partial = duplicateBlocks(family, new Map([['a', 'partial-a']]));
        expect(partial[1]?.props).toMatchObject({ parentId: 'partial-a' });
        expect(partial.at(-1)?.props).toMatchObject({ parentId: partial[3]?.props.id });
        expect(content.content.at(4)?.props.id).toBe('text');
        const deleted = new Set(family.map((block) => block.props.id));
        expect(
            content.content
                .filter((block) => !deleted.has(block.props.id))
                .map((block) => block.props.id),
        ).toEqual(['other']);
        const copied = copyComponent(content, { ...content, content: [] }, 'b');
        expect(copied?.content).toHaveLength(4);
        expect(copied?.content[0]?.props).not.toHaveProperty('parentId');
    });
    it('moves whole sibling subtrees and preserves parent identities', () => {
        const content = Object.values(treeDocument().content)[0]!;
        const moved = reorderBlocks(content.content, 'a', 'other', true);
        expect(orderedSlideBlocks(moved).map((block) => block.props.id)).toEqual([
            'other',
            'a',
            'b',
            'c',
            'd',
            'text',
        ]);
        expect(moved.find((block) => block.props.id === 'text')?.props).toMatchObject({
            parentId: 'd',
        });
        expect(reorderBlocks(content.content, 'a', 'text')).toEqual(content.content);
    });
    it('terminates cyclic input and rejects it for storage', () => {
        expect(
            orderedSlideBlocks([
                { props: { id: 'a', parentId: 'b' } },
                { props: { id: 'b', parentId: 'a' } },
            ]).map((block) => block.props.id),
        ).toEqual(['a', 'b']);
        const document = treeDocument(),
            id = document.lesson.slides[0]!.id,
            content = document.content[id]!;
        const cyclic = content.content.map((block) =>
            block.props.id === 'a' ? reparent(block, 'd') : block,
        );
        expect(blockFamily(cyclic, 'a')).toHaveLength(5);
        expect(
            slideDocumentStructureSchema.safeParse({
                ...document,
                content: { [id]: { ...content, content: cyclic } },
            }).success,
        ).toBe(false);
    });
    it.each([1, 2])('rejects retired version %i in the runtime', (version) => {
        const document = createSlideDocument('Preserved body');
        expect(document.version).toBe(3);
        expect(
            slideDocumentStructureSchema.safeParse({
                ...document,
                version,
                lesson: { ...document.lesson, format: `deliveryplus-slides-v${version}` },
            }).success,
        ).toBe(false);
    });
    it('validates missing parents and the twelve-level nesting boundary', () => {
        const document = treeDocument(),
            id = document.lesson.slides[0]!.id;
        const parse = (count: number, firstParent?: string) =>
            slideDocumentStructureSchema.safeParse({
                ...document,
                content: {
                    [id]: {
                        ...document.content[id],
                        content: Array.from({ length: count }, (_, index) => ({
                            type: 'Container',
                            props: {
                                id: `level-${index}`,
                                ...(index
                                    ? { parentId: `level-${index - 1}` }
                                    : firstParent
                                      ? { parentId: firstParent }
                                      : {}),
                            },
                        })),
                    },
                },
            });
        expect(parse(12).success).toBe(true);
        expect(parse(13).success).toBe(false);
        expect(parse(1, 'missing').success).toBe(false);
    });
    it('rebuilds valid semantic owners when a table cell is copied alone', () => {
        const document = treeDocument(),
            id = document.lesson.slides[0]!.id;
        const source = slideDocumentStructureSchema.parse({
            ...document,
            content: {
                [id]: {
                    ...document.content[id],
                    content: [
                        { type: 'Table', props: { id: 'table' } },
                        { type: 'TableBody', props: { id: 'section', parentId: 'table' } },
                        { type: 'TableRow', props: { id: 'row', parentId: 'section' } },
                        { type: 'TableCell', props: { id: 'cell', parentId: 'row', colSpan: 2 } },
                        {
                            type: 'Paragraph',
                            props: { id: 'body', parentId: 'cell', text: 'Cell content' },
                        },
                    ],
                },
            },
        }).content[id]!;
        const copied = copyComponent(source, { ...source, content: [] }, 'cell');
        expect(copied?.content.map((block) => block.type)).toEqual([
            'Table',
            'TableBody',
            'TableRow',
            'TableCell',
            'Paragraph',
        ]);
        expect(copied?.content[3]?.props).toMatchObject({ colSpan: 2 });
        expect(
            slideDocumentStructureSchema.safeParse({ ...document, content: { [id]: copied } })
                .success,
        ).toBe(true);
    });
    it('uses the same containment and validation rules for canvas edits and imported data', () => {
        expect(canContainContentBlock(undefined, 'Card')).toBe(true);
        expect(canContainContentBlock(undefined, 'TableCell')).toBe(false);
        expect(canContainContentBlock('TableRow', 'TableCell')).toBe(true);
        expect(canContainContentBlock('Row', 'Text')).toBe(false);
        expect(canContainContentBlock('CardBody', 'CardTitle')).toBe(true);
        const content = Object.values(treeDocument().content)[0]!;
        expect(validateSlideContent(content).success).toBe(true);
        expect(
            validateSlideContent({
                ...content,
                content: [
                    {
                        type: 'Text',
                        props: {
                            id: 'bad',
                            element: 'p',
                            format: 'html',
                            text: '<strong>Unclosed',
                        },
                    },
                ],
            }).success,
        ).toBe(false);
        expect(
            validateSlideContent({
                ...content,
                content: [{ type: 'TableCell', props: { id: 'orphan', parentId: 'missing' } }],
            }).success,
        ).toBe(false);
    });
    it('retains unfinished image URLs for correction while rejecting publication', () => {
        const document = createSlideDocument(),
            id = document.lesson.slides[0]!.id;
        const content = {
            ...document.content[id]!,
            content: [
                {
                    type: 'Image',
                    props: {
                        id: 'legacy-image',
                        src: 'relative/image.png',
                        alt: 'Legacy',
                        caption: '',
                        size: 'medium',
                        alignment: 'center',
                    },
                },
            ],
        };
        expect(validateSlideContent(content).success).toBe(true);
        expect(
            slideDocumentSchema.safeParse({ ...document, content: { [id]: content } }).success,
        ).toBe(false);
    });
});
