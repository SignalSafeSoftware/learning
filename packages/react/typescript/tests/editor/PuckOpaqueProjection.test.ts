import { expect, it } from 'vitest';
import { fromCanvasData, toCanvasData } from '../../src/lessons/editor/PuckCanvasAdapter.js';
import { opaqueCanvasFixture } from './opaqueCanvasFixture.js';
import { zPuckSlideContentInput } from '@signalsafe/learning-core/content/lessonContracts/zod';

it('keeps opaque snapshots and additive saved metadata out of editable engine fields', () => {
    const source = opaqueCanvasFixture();
    const before = structuredClone(source);
    const projected = toCanvasData(source);
    expect(projected.root.props).not.toHaveProperty('hostMetadata');
    expect(projected.root.props?.simulator).toEqual({
        visible: true,
        size: 'medium',
        position: 'right',
    });
    expect(JSON.stringify(projected)).not.toContain('savedMetadata');
    expect(fromCanvasData(projected, source)).toStrictEqual(source);
    expect(fromCanvasData(projected, source)?.root.props?.simulator?.snapshot).toBe(
        source.root.props.simulator.snapshot,
    );
    expect(source).toStrictEqual(before);
});

it('retains native root read-only controls outside the editable field projection', () => {
    const source = opaqueCanvasFixture();
    const authoritative = { ...source, root: { ...source.root, readOnly: { title: true } } };
    const projected = toCanvasData(authoritative);
    expect(projected.root.readOnly).toEqual({ title: true });
    expect(projected.root.props).not.toHaveProperty('hostMetadata');
    expect(fromCanvasData(projected, authoritative)).toStrictEqual(authoritative);
});

it('restores current authoritative values while retaining genuine editable root and block changes', () => {
    const previous = opaqueCanvasFixture();
    const current = opaqueCanvasFixture('Updated library');
    const projected = toCanvasData(previous);
    const root = projected.root.props;
    const first = root?.slideBlocks[0];
    if (!root || !first || first.type !== 'Heading') throw new Error('Missing canvas fixture');
    root.title = 'Edited title';
    root.transition = 'zoom';
    root.durationSeconds = 12;
    root.container = { fluid: false, padding: 0, background: 'dark' };
    root.simulator = { visible: false, size: 'large', position: 'left' };
    first.props.text = 'Edited heading';
    root.slideBlocks.reverse();
    const restored = fromCanvasData(projected, current);
    expect(restored?.root.props).toMatchObject({
        title: 'Edited title',
        transition: 'zoom',
        durationSeconds: 12,
        container: { fluid: false, padding: 0, background: 'dark' },
        simulator: { visible: false, size: 'large', position: 'left' },
        hostMetadata: current.root.props.hostMetadata,
    });
    expect(restored?.root.props?.simulator?.snapshot).toStrictEqual(
        current.root.props.simulator.snapshot,
    );
    expect(restored?.content.map((block) => block.props.id)).toEqual(['second', 'first']);
    expect(restored?.content[1]?.props).toMatchObject({ text: 'Edited heading' });
});

it('preserves an explicitly saved null snapshot', () => {
    const snapshot = null;
    const source = opaqueCanvasFixture();
    const authoritative = {
        ...source,
        root: {
            props: {
                ...source.root.props,
                simulator: { ...source.root.props.simulator, snapshot },
            },
        },
    };
    const restored = fromCanvasData(toCanvasData(authoritative), authoritative);
    expect(restored?.root.props?.simulator).toStrictEqual(authoritative.root.props.simulator);
});

it('cannot delete an absent snapshot by roundtripping the editable layout', () => {
    const source = opaqueCanvasFixture();
    const { snapshot: _snapshot, ...layout } = source.root.props.simulator;
    const authoritative = {
        ...source,
        root: { props: { ...source.root.props, simulator: layout } },
    };
    expect(fromCanvasData(toCanvasData(authoritative), authoritative)).toStrictEqual(authoritative);
});

it('rejects engine attempts to inject snapshots or replace saved root metadata', () => {
    const source = opaqueCanvasFixture();
    const snapshotAttempt = toCanvasData(source);
    Object.assign(snapshotAttempt.root.props?.simulator ?? {}, {
        snapshot: source.root.props.simulator.snapshot,
    });
    expect(fromCanvasData(snapshotAttempt, source)).toBeNull();
    const metadataAttempt = toCanvasData(source);
    Object.assign(metadataAttempt.root.props ?? {}, { hostMetadata: { replaced: true } });
    expect(fromCanvasData(metadataAttempt, source)).toBeNull();
    expect(source.root.props.hostMetadata).toEqual({
        'review.1': 'Original',
        '01': { retained: true },
    });
});

it.each([null, undefined])(
    'rejects an engine-created snapshot field even when empty: %s',
    (snapshot) => {
        const source = opaqueCanvasFixture();
        const projected = toCanvasData(source);
        Object.assign(projected.root.props?.simulator ?? {}, { snapshot });
        expect(fromCanvasData(projected, source)).toBeNull();
    },
);

it('rejects an engine projection that has lost the required simulator layout', () => {
    const source = opaqueCanvasFixture();
    const projected = toCanvasData(source);
    if (!projected.root.props) throw new Error('Missing canvas fixture');
    delete projected.root.props.simulator;
    expect(fromCanvasData(projected, source)).toBeNull();
});

it('rejects a stale engine component type even if its identity still exists', () => {
    const source = opaqueCanvasFixture();
    const projected = toCanvasData(source);
    const first = projected.root.props?.slideBlocks[0];
    if (!first) throw new Error('Missing canvas fixture');
    Object.assign(first, { type: 'Paragraph' });
    expect(fromCanvasData(projected, source)).toBeNull();
});

it('rejects missing required editable block fields instead of filling them from saved data', () => {
    const source = opaqueCanvasFixture();
    const projected = toCanvasData(source);
    const first = projected.root.props?.slideBlocks[0];
    if (!first || first.type !== 'Heading') throw new Error('Missing canvas fixture');
    const { text: _text, ...incomplete } = first.props;
    Object.assign(first, { props: incomplete });
    expect(fromCanvasData(projected, source)).toBeNull();
});

it('rejects incomplete semantic root fields before creating an engine projection', () => {
    expect(() =>
        toCanvasData({ root: { props: { title: 'Missing layout' } }, content: [] }),
    ).toThrow('invalid slide tree');
    expect(() =>
        toCanvasData({
            root: { props: { simulator: { visible: false, size: 'medium', position: 'right' } } },
            content: [],
        }),
    ).toThrow('invalid slide tree');
});

it('roundtrips a schema-validated JSON recovery document without changing its opaque saved values', () => {
    const source = opaqueCanvasFixture();
    const {
        hostMetadata: _host,
        transition: _transition,
        durationSeconds: _duration,
        ...props
    } = source.root.props;
    const recovered = zPuckSlideContentInput.parse(
        JSON.parse(JSON.stringify({ root: { props }, content: source.content })),
    );
    const before = JSON.stringify(recovered);
    expect(JSON.stringify(fromCanvasData(toCanvasData(recovered), recovered))).toBe(before);
});

it('enforces authoritative locks even if an extension changes the projected permissions', () => {
    const source = opaqueCanvasFixture();
    const locked = {
        ...source,
        root: { ...source.root, readOnly: { title: true, slideBlocks: true, transition: false } },
    };
    const next = toCanvasData(locked);
    const props = next.root.props;
    if (!props || !next.root.readOnly) throw new Error('Missing projected controls');
    next.root.readOnly.title = false;
    props.title = 'Replaced';
    expect(fromCanvasData(next, locked)).toBeNull();
    expect(locked.root.readOnly.title).toBe(true);
    props.title = source.root.props.title;
    expect(fromCanvasData(next, locked)).toBeNull();
    next.root.readOnly.title = true;
    props.title = 'Still locked';
    expect(fromCanvasData(next, locked)).toBeNull();
    props.title = source.root.props.title;
    props.transition = 'zoom';
    expect(fromCanvasData(next, locked)?.root.props?.transition).toBe('zoom');
    props.slideBlocks.reverse();
    expect(fromCanvasData(next, locked)).toBeNull();
});

it('rejects unsupported per-block locks rather than dropping them when restoring a projection', () => {
    const source = opaqueCanvasFixture();
    const projected = toCanvasData(source);
    Object.assign(source.content[0] ?? {}, { readOnly: { parentId: true } });
    expect(() => toCanvasData(source)).toThrow('invalid slide tree');
    expect(fromCanvasData(projected, source)).toBeNull();
});

it('keeps nested locked content independent from renderer mutations and accepts an unrelated title change', () => {
    const data = opaqueCanvasFixture();
    const source = {
        root: { ...data.root, readOnly: { slideBlocks: true, container: true } },
        content: [
            { type: 'Group' as const, props: { id: 'group' } },
            { type: 'Heading' as const, props: { id: 'child', parentId: 'group', text: 'Inside' } },
        ],
    };
    const next = toCanvasData(source);
    const props = next.root.props;
    if (!props?.container) throw new Error('Missing container');
    props.title = 'Allowed';
    expect(fromCanvasData(next, source)?.root.props?.title).toBe('Allowed');
    props.container.padding = 0;
    expect(source.root.props.container.padding).toBe(2);
    expect(fromCanvasData(next, source)).toBeNull();
});

it('rejects a mixed resolver patch when the new locks cannot be saved', () => {
    const source = opaqueCanvasFixture();
    const projected = toCanvasData(source);
    const first = projected.root.props?.slideBlocks[0];
    if (first?.type !== 'Heading') throw new Error('Missing projected heading.');
    first.props.text = 'Proposed text';
    first.readOnly = { text: true };
    expect(fromCanvasData(projected, source)).toBeNull();
    delete first.readOnly;
    projected.root.readOnly = { slideBlocks: true };
    expect(fromCanvasData(projected, source)).toBeNull();
});
