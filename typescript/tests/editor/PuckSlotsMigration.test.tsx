import { migrate } from '@puckeditor/core';
import { describe, expect, it } from 'vitest';
import { fromCanvasData, toCanvasData } from '../../src/lessons/editor/PuckCanvasAdapter.js';
import type {
    PuckSlideData,
    PuckSlideSlotData,
} from '../../src/lessons/editor/slideCanvasTypes.js';

const root = {
    props: {
        title: 'Slots',
        simulator: {
            visible: false,
            size: 'medium' as const,
            position: 'right' as const,
        },
    },
};
function example(): PuckSlideData {
    return {
        root,
        content: [
            {
                type: 'Container',
                props: { id: 'outer', fluid: true, padding: 2 },
            },
            {
                type: 'Row',
                props: {
                    id: 'row',
                    parentId: 'outer',
                    gap: 1,
                    alignment: 'start',
                },
            },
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
                props: { id: 'first', parentId: 'column', text: 'First' },
            },
            {
                type: 'Paragraph',
                props: { id: 'second', parentId: 'column', text: 'Second' },
            },
        ],
    };
}
function onlyRoot(data: PuckSlideSlotData) {
    const block = data.root.props?.slideBlocks?.[0];
    if (!block) throw new Error('Missing fixture root');
    return block;
}

describe('supported Puck Slots projection', () => {
    it('rejects an invalid persisted document with missing root props before projection', () => {
        expect(() => toCanvasData({ root: {}, content: [] })).toThrow('invalid slide tree');
    });

    it('matches Puck own zone-to-slot migration while retaining the flat document and input identities', () => {
        const data = example();
        const before = structuredClone(data);
        const empty = () => <></>;
        const migrated = migrate(
            {
                root: data.root,
                content: data.content.slice(0, 1),
                zones: {
                    'outer:childBlocks': data.content.slice(1, 2),
                    'row:childBlocks': data.content.slice(2, 3),
                    'column:childBlocks': data.content.slice(3),
                },
            },
            {
                components: {
                    Container: {
                        fields: { childBlocks: { type: 'slot' } },
                        render: empty,
                    },
                    Row: {
                        fields: { childBlocks: { type: 'slot' } },
                        render: empty,
                    },
                    Column: {
                        fields: { childBlocks: { type: 'slot' } },
                        render: empty,
                    },
                    Heading: { render: empty },
                    Paragraph: { render: empty },
                },
            },
        );
        const projected = toCanvasData(data);
        expect(projected.root.props?.slideBlocks).toEqual(migrated.content);
        expect(fromCanvasData(projected, data)).toEqual(data);
        expect(data).toEqual(before);
        expect(onlyRoot(projected)).not.toBe(data.content[0]);
        expect(onlyRoot(projected).props).not.toBe(data.content[0]?.props);
    });

    it('restores sibling moves and overwrites stale parent identities from the actual slot owner', () => {
        const projected = toCanvasData(example());
        const column = onlyRoot(projected).props.childBlocks?.[0]?.props.childBlocks?.[0];
        if (!column?.props.childBlocks) throw new Error('Missing column');
        column.props.childBlocks.reverse();
        const moved = fromCanvasData(projected, example());
        expect(moved?.content.map((block) => block.props.id)).toEqual([
            'outer',
            'row',
            'column',
            'second',
            'first',
        ]);
        expect(
            moved?.content
                .slice(3)
                .map((block) => ('parentId' in block.props ? block.props.parentId : undefined)),
        ).toEqual(['column', 'column']);
    });

    it('preserves additive root metadata but rejects a reserved root-slot collision before overwriting it', () => {
        const data = {
            ...example(),
            root: {
                props: {
                    ...root.props,
                    hostMetadata: { items: ['untouched'] },
                },
            },
        };
        expect(fromCanvasData(toCanvasData(data), data)?.root).toEqual(data.root);
        expect(() =>
            toCanvasData({
                ...data,
                // @ts-expect-error Reserved editor-slot metadata is invalid on persisted data.
                root: { props: { ...data.root.props, slideBlocks: [] } },
            }),
        ).toThrow('reserved slideBlocks');
    });

    it('rejects legacy zones, implicit content and unknown block props without losing authored nodes', () => {
        const projected = toCanvasData(example());
        expect(
            fromCanvasData({ ...projected, zones: { 'unknown:children': [] } }, example()),
        ).toBeNull();
        expect(
            fromCanvasData({ ...projected, content: [onlyRoot(projected)] }, example()),
        ).toBeNull();
        const malformed = structuredClone(projected);
        Object.assign(onlyRoot(malformed).props, { unrecognizedChildren: [] });
        expect(fromCanvasData(malformed, example())).toBeNull();
    });

    it('rejects missing, null and non-array declared root slots', () => {
        expect(fromCanvasData({ root: {}, content: [] }, example())).toBeNull();
        for (const props of [
            root.props,
            { ...root.props, slideBlocks: null },
            { ...root.props, slideBlocks: {} },
        ]) {
            // Deliberately exercise the JavaScript boundary with malformed slot data.
            // @ts-expect-error The public projection type requires array slot data.
            expect(fromCanvasData({ root: { props }, content: [] }, example())).toBeNull();
        }
    });

    it('rejects malformed structural slots and any slot prop on a leaf, including explicit undefined', () => {
        for (const value of [null, {}, undefined, []]) {
            const original = {
                root,
                content: [{ type: 'Heading' as const, props: { id: 'leaf', text: 'Leaf' } }],
            };
            const projected = toCanvasData(original);
            Object.assign(onlyRoot(projected).props, { childBlocks: value });
            expect(fromCanvasData(projected, original)).toBeNull();
        }
        for (const value of [null, {}]) {
            const projected = toCanvasData(example());
            Object.assign(onlyRoot(projected).props, { childBlocks: value });
            expect(fromCanvasData(projected, example())).toBeNull();
        }
    });

    it('projects empty structural slots and omits slot props on leaves', () => {
        const original: PuckSlideData = {
            root,
            content: [
                { type: 'Container', props: { id: 'empty', fluid: true, padding: 0 } },
                { type: 'Heading', props: { id: 'leaf', text: 'Leaf' } },
            ],
        };
        const projected = toCanvasData(original);
        expect(projected.root.props?.slideBlocks?.[0]?.props.childBlocks).toEqual([]);
        expect(projected.root.props?.slideBlocks?.[1]?.props).not.toHaveProperty('childBlocks');
        expect(fromCanvasData(projected, original)?.content).toHaveLength(2);
    });
});
