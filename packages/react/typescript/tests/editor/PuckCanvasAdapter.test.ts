import { describe, expect, it } from 'vitest';
import { fromCanvasData, toCanvasData } from '../../src/lessons/editor/PuckCanvasAdapter.js';
import type { PuckSlideData } from '../../src/lessons/editor/slideCanvasTypes.js';

function data(content: PuckSlideData['content']): PuckSlideData {
    return {
        root: {
            props: {
                title: 'One',
                simulator: {
                    visible: false,
                    size: 'medium',
                    position: 'right',
                },
                container: { fluid: true, padding: 2, background: 'light' },
                transition: 'fade',
                durationSeconds: 10,
            },
        },
        content,
    };
}
function nested(): PuckSlideData {
    return data([
        {
            type: 'Container',
            props: { id: 'container', fluid: false, padding: 3 },
        },
        {
            type: 'Row',
            props: {
                id: 'row',
                parentId: 'container',
                gap: 1,
                alignment: 'start',
            },
        },
        {
            type: 'Column',
            props: { id: 'column', parentId: 'row', width: 6, mobileWidth: 12 },
        },
        { type: 'Card', props: { id: 'card', parentId: 'column' } },
        { type: 'CardBody', props: { id: 'body', parentId: 'card' } },
        {
            type: 'CardText',
            props: {
                id: 'text',
                parentId: 'body',
                text: 'Body',
                format: 'plain',
            },
        },
    ]);
}

describe('Puck canvas projection', () => {
    it.each([
        { transition: { 'part.name': 'fade' } },
        { durationSeconds: { '1': 10 } },
        { durationSeconds: Number.NaN },
    ])('rejects invalid editor timing in either direction: %j', (timing) => {
        const original = data([]);
        const projected = toCanvasData(original);
        Object.assign(projected.root.props!, timing);
        expect(fromCanvasData(projected, original)).toBeNull();
        Object.assign(original.root.props!, timing);
        expect(() => toCanvasData(original)).toThrow('Cannot project an invalid slide tree.');
    });

    it('retains a finite unfinished draft duration through projection', () => {
        const original = data([]);
        original.root.props!.durationSeconds = 0;
        expect(fromCanvasData(toCanvasData(original), original)?.root.props?.durationSeconds).toBe(
            0,
        );
    });

    it('roundtrips all structural zones and preserves root settings and host metadata', () => {
        const original = nested();
        const projected = toCanvasData(original);
        expect(projected.content).toEqual([]);
        expect(projected.zones).toBeUndefined();
        expect(projected.root.props?.slideBlocks?.map((block) => block.props.id)).toEqual([
            'container',
        ]);
        let children = projected.root.props?.slideBlocks ?? [];
        const owners: string[] = [];
        while (children[0]?.props.childBlocks) {
            owners.push(children[0].props.id);
            children = children[0].props.childBlocks;
        }
        expect(owners).toEqual(['container', 'row', 'column', 'card', 'body']);
        expect(fromCanvasData(projected, original)).toEqual(original);
    });
    it('rejects duplicate identities rather than revisiting a zone recursively', () => {
        const projected = toCanvasData(nested());
        const owner = projected.root.props?.slideBlocks?.[0];
        if (!owner) throw new Error('Missing test root');
        owner.props.childBlocks = [owner];
        expect(fromCanvasData(projected, nested())).toBeNull();
    });
    it('rejects unknown zones even when they are empty', () => {
        const projected = toCanvasData(nested());
        expect(
            fromCanvasData(
                {
                    ...projected,
                    zones: { ...projected.zones, 'missing:children': [] },
                },
                nested(),
            ),
        ).toBeNull();
    });
    it('rejects zones owned by leaf blocks', () => {
        const projected = toCanvasData(nested());
        expect(
            fromCanvasData(
                {
                    ...projected,
                    zones: { ...projected.zones, 'text:children': [] },
                },
                nested(),
            ),
        ).toBeNull();
    });
    it('rejects moving a column outside its row', () => {
        const original = nested();
        const projected = toCanvasData(original);
        const column = original.content.find((block) => block.type === 'Column');
        if (!column) throw new Error('Missing test column');
        const owner = projected.root.props?.slideBlocks?.[0];
        if (!owner) throw new Error('Missing container');
        owner.props.childBlocks = [{ ...column, props: { ...column.props, childBlocks: [] } }];
        expect(fromCanvasData(projected, nested())).toBeNull();
    });
    it('rejects semantically invalid table section order', () => {
        const original = data([
            { type: 'Table', props: { id: 'table' } },
            { type: 'TableHead', props: { id: 'head', parentId: 'table' } },
            { type: 'TableBody', props: { id: 'body', parentId: 'table' } },
        ]);
        const projected = toCanvasData(original);
        const table = projected.root.props?.slideBlocks?.[0];
        if (!table?.props.childBlocks) throw new Error('Missing table sections');
        table.props.childBlocks.reverse();
        expect(fromCanvasData(projected, original)).toBeNull();
    });
    it('supports exactly twelve levels without descending into empty leaf zones', () => {
        const original = data(
            Array.from({ length: 12 }, (_, index) => ({
                type: 'Container' as const,
                props: {
                    id: String(index),
                    fluid: false,
                    padding: 3,
                    ...(index ? { parentId: String(index - 1) } : {}),
                },
            })),
        );
        expect(fromCanvasData(toCanvasData(original), original)).toEqual(original);
    });
    it('refuses cyclic flat documents before projection', () => {
        expect(() =>
            toCanvasData(
                data([
                    { type: 'Container', props: { id: 'a', parentId: 'b' } },
                    { type: 'Container', props: { id: 'b', parentId: 'a' } },
                ]),
            ),
        ).toThrow('invalid slide tree');
    });
});
