import { useRef, useState } from 'react';
import { createUsePuck, type Config } from '@puckeditor/core';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { BOOTSTRAP_BLOCK_TYPES } from '@signalsafe/content-editor-react/bootstrapRegistry';
import {
    fromCanvasData,
    InteractiveSlideCanvas,
    toCanvasData,
} from '../../src/lessons/editor/PuckCanvasAdapter.js';
import type {
    PuckSlideData,
    PuckSlideSlotData,
    SlideCanvasSlotComponents,
    SlideCanvasSlotRootProps,
} from '../../src/lessons/editor/slideCanvasTypes.js';
import { opaqueCanvasFixture } from './opaqueCanvasFixture.js';

type CanvasConfig = Config<SlideCanvasSlotComponents, SlideCanvasSlotRootProps>;
const useCanvas = createUsePuck<CanvasConfig>();

/** Real host controls use Puck's supported UI command API, never mocked hook state. */
function SelectionControls() {
    const api = useCanvas((value) => value);
    const initialProjection = useRef(api.appState.data);
    return (
        <>
            <button
                onClick={(event) => {
                    event.stopPropagation();
                    api.dispatch({
                        type: 'setUi',
                        ui: { itemSelector: api.getSelectorForId('heading') ?? null },
                        recordHistory: false,
                    });
                }}
            >
                Select engine heading
            </button>
            <button
                onClick={(event) => {
                    event.stopPropagation();
                    api.dispatch({
                        type: 'setUi',
                        ui: { itemSelector: null },
                        recordHistory: false,
                    });
                }}
            >
                Clear engine selection
            </button>
            <button
                onClick={(event) => {
                    event.stopPropagation();
                    api.dispatch({
                        type: 'reorder',
                        sourceIndex: 1,
                        destinationIndex: 0,
                        destinationZone: 'root:slideBlocks',
                    });
                }}
            >
                Move second engine block first
            </button>
            <button
                onClick={(event) => {
                    event.stopPropagation();
                    api.dispatch({
                        type: 'reorder',
                        sourceIndex: 0,
                        destinationIndex: 0,
                        destinationZone: 'root:slideBlocks',
                    });
                }}
            >
                Keep engine order
            </button>
            <button
                onClick={(event) => {
                    event.stopPropagation();
                    const roots = api.appState.data.root.props?.slideBlocks;
                    if (!roots) throw new Error('Missing engine fixture root slot');
                    const next: PuckSlideSlotData = {
                        ...api.appState.data,
                        root: {
                            ...api.appState.data.root,
                            props: {
                                ...api.appState.data.root.props,
                                slideBlocks: roots.map((block) =>
                                    block.type === 'Heading'
                                        ? {
                                              ...block,
                                              props: {
                                                  ...block.props,
                                                  parentId: 'stale-parent-hint',
                                              },
                                          }
                                        : block,
                                ),
                            },
                        },
                    };
                    api.dispatch({ type: 'setData', data: () => next });
                }}
            >
                Refresh engine parent hints
            </button>
            <output aria-label="Engine heading parent hint">
                {api.appState.data.root.props?.slideBlocks?.find(
                    (block) => block.type === 'Heading',
                )?.props.parentId ?? 'none'}
            </output>
            <button
                onClick={(event) => {
                    event.stopPropagation();
                    const roots = api.appState.data.root.props?.slideBlocks;
                    if (!roots) throw new Error('Missing engine fixture root slot');
                    const next: PuckSlideSlotData = {
                        ...api.appState.data,
                        root: {
                            ...api.appState.data.root,
                            props: {
                                ...api.appState.data.root.props,
                                slideBlocks: roots.map((block, index) =>
                                    index === 0
                                        ? {
                                              type: 'Heading',
                                              props: { id: 'foreign', text: 'Foreign' },
                                          }
                                        : block,
                                ),
                            },
                        },
                    };
                    api.dispatch({ type: 'setData', data: () => next });
                }}
            >
                Replace engine identity
            </button>
            <button
                onClick={(event) => {
                    event.stopPropagation();
                    api.dispatch({ type: 'remove', index: 0, zone: 'root:slideBlocks' });
                }}
            >
                Remove engine block
            </button>
            <button
                onClick={(event) => {
                    event.stopPropagation();
                    api.dispatch({ type: 'setData', data: () => initialProjection.current });
                }}
            >
                Restore old engine snapshot
            </button>
            <output aria-label="Engine order">
                {api.appState.data.root.props?.slideBlocks
                    ?.map((block) => block.props.id)
                    .join(',')}
            </output>
            <output aria-label="Engine selection">{api.selectedItem?.props.id ?? 'none'}</output>
            <output aria-label="Engine projection">{JSON.stringify(api.appState.data)}</output>
            <button disabled={!api.history.hasPast} onClick={() => api.history.back()}>
                Undo engine change
            </button>
            <button disabled={!api.history.hasFuture} onClick={() => api.history.forward()}>
                Redo engine change
            </button>
        </>
    );
}

const kinds = [
    ...BOOTSTRAP_BLOCK_TYPES,
    'Row',
    'Column',
    'Heading',
    'Paragraph',
    'Callout',
    'Image',
] as const;
// The registry plus the six closed core kinds cover every SlideCanvasComponents key.
const components: Partial<CanvasConfig['components']> = Object.fromEntries(
    kinds.map((kind) => [
        kind,
        {
            render: ({ id }: Readonly<{ id: string }>) => <div data-block-id={id}>{id}</div>,
        },
    ]),
);
const config: CanvasConfig = {
    components: components as CanvasConfig['components'],
    root: {
        fields: { slideBlocks: { type: 'slot' } },
        render: ({ slideBlocks: renderBlocks }) => (
            <div>
                <SelectionControls />
                {renderBlocks()}
            </div>
        ),
    },
};

afterEach(cleanup);

it('preserves opaque saved values through real engine moves, undo, redo and source refresh', async () => {
    const saved = opaqueCanvasFixture();
    const original = { ...saved, root: { ...saved.root, readOnly: { title: true } } };
    const updated = opaqueCanvasFixture('Updated library');
    const changed = vi.fn();
    function Host() {
        const [data, setData] = useState<PuckSlideData>(original);
        return (
            <>
                <button
                    onClick={() =>
                        setData((current) => ({
                            ...current,
                            root: {
                                ...current.root,
                                props: {
                                    ...current.root.props,
                                    hostMetadata: updated.root.props.hostMetadata,
                                    simulator: {
                                        ...updated.root.props.simulator,
                                        ...current.root.props?.simulator,
                                        snapshot: updated.root.props.simulator.snapshot,
                                    },
                                },
                            },
                        }))
                    }
                >
                    Refresh authoritative library
                </button>
                <button onClick={() => setData((current) => structuredClone(current))}>
                    Reload saved source
                </button>
                <InteractiveSlideCanvas
                    data={data}
                    config={config}
                    selectedId=""
                    onSelect={() => undefined}
                    onChange={(next) => {
                        changed(next);
                        setData(next);
                    }}
                />
                <output aria-label="Saved snapshot">
                    {JSON.stringify(data.root.props?.simulator?.snapshot)}
                </output>
                <output aria-label="Saved root">{JSON.stringify(data.root)}</output>
                <output aria-label="Saved order">
                    {data.content.map((block) => block.props.id).join(',')}
                </output>
            </>
        );
    }
    render(<Host />);
    const expectOpaque = (snapshot: typeof original.root.props.simulator.snapshot) => {
        expect(screen.getByRole('status', { name: 'Saved snapshot' }).textContent).toBe(
            JSON.stringify(snapshot),
        );
        expect(screen.getByRole('status', { name: 'Engine projection' }).textContent).not.toContain(
            'savedMetadata',
        );
        expect(screen.getByRole('status', { name: 'Engine projection' }).textContent).not.toContain(
            'hostMetadata',
        );
        expect(screen.getByRole('status', { name: 'Engine projection' }).textContent).toContain(
            '"readOnly":{"title":true}',
        );
    };
    expectOpaque(original.root.props.simulator.snapshot);
    expect(changed).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Move second engine block first' }));
    await waitFor(() =>
        expect(screen.getByRole('status', { name: 'Saved order' })).toHaveTextContent(
            'second,first',
        ),
    );
    expectOpaque(original.root.props.simulator.snapshot);
    expect(changed).toHaveBeenCalledTimes(1);
    await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Undo engine change' })).toBeEnabled(),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Undo engine change' }));
    await waitFor(() =>
        expect(screen.getByRole('status', { name: 'Saved order' })).toHaveTextContent(
            'first,second',
        ),
    );
    expectOpaque(original.root.props.simulator.snapshot);
    await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Redo engine change' })).toBeEnabled(),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Redo engine change' }));
    await waitFor(() =>
        expect(screen.getByRole('status', { name: 'Saved order' })).toHaveTextContent(
            'second,first',
        ),
    );
    expectOpaque(original.root.props.simulator.snapshot);
    fireEvent.click(screen.getByRole('button', { name: 'Refresh authoritative library' }));
    expectOpaque(updated.root.props.simulator.snapshot);
    fireEvent.click(screen.getByRole('button', { name: 'Restore old engine snapshot' }));
    await waitFor(() =>
        expect(screen.getByRole('status', { name: 'Saved order' })).toHaveTextContent(
            'first,second',
        ),
    );
    expectOpaque(updated.root.props.simulator.snapshot);
    fireEvent.click(screen.getByRole('button', { name: 'Reload saved source' }));
    expectOpaque(updated.root.props.simulator.snapshot);
    expect(screen.getByRole('status', { name: 'Saved root' }).textContent).toContain(
        JSON.stringify(updated.root.props.hostMetadata),
    );
});

it('keeps the host simulator selection when real Puck item selection is cleared', async () => {
    const selected = vi.fn();
    const data: PuckSlideData = {
        root: {
            props: {
                title: 'Selection',
                simulator: { visible: true, position: 'right', size: 'medium' },
            },
        },
        content: [{ type: 'Heading', props: { id: 'heading', text: 'Heading' } }],
    };
    render(
        <InteractiveSlideCanvas
            data={data}
            config={config}
            selectedId="__simulator__"
            onSelect={selected}
            onChange={vi.fn()}
        />,
    );
    expect(screen.getByRole('status', { name: 'Engine selection' })).toHaveTextContent('none');
    fireEvent.click(screen.getByRole('button', { name: 'Select engine heading' }));
    await waitFor(() => expect(selected).toHaveBeenLastCalledWith('heading'));
    expect(screen.getByRole('status', { name: 'Engine selection' })).toHaveTextContent('heading');
    selected.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Clear engine selection' }));
    await waitFor(() =>
        expect(screen.getByRole('status', { name: 'Engine selection' })).toHaveTextContent('none'),
    );
    expect(selected).not.toHaveBeenCalled();
});

it('accepts actual Puck slot reorders once while ignoring an equal engine update', async () => {
    const changed = vi.fn();
    const supplied: PuckSlideData = {
        root: {
            props: {
                title: 'Move',
                simulator: { visible: false, size: 'medium', position: 'right' },
            },
        },
        content: [
            { type: 'Heading', props: { id: 'first', text: 'First' } },
            { type: 'Paragraph', props: { id: 'second', text: 'Second' } },
        ],
    };
    const restored = fromCanvasData(toCanvasData(supplied), supplied);
    if (!restored) throw new Error('Missing canonical engine fixture');
    const initial: PuckSlideData = restored;
    function Host() {
        const [data, setData] = useState(initial);
        return (
            <InteractiveSlideCanvas
                data={data}
                config={config}
                selectedId=""
                onSelect={() => undefined}
                onChange={(next, label) => {
                    changed(next, label);
                    setData(next);
                }}
            />
        );
    }
    render(<Host />);
    expect(screen.getByRole('status', { name: 'Engine heading parent hint' })).toHaveTextContent(
        /^none$/,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Refresh engine parent hints' }));
    await waitFor(() =>
        expect(
            screen.getByRole('status', { name: 'Engine heading parent hint' }),
        ).toHaveTextContent(/^stale-parent-hint$/),
    );
    expect(changed).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Keep engine order' }));
    expect(changed).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Move second engine block first' }));
    await waitFor(() => expect(changed).toHaveBeenCalledTimes(1));
    expect(changed).toHaveBeenLastCalledWith(
        { ...initial, content: [...initial.content].reverse() },
        'Component moved',
    );
    expect(screen.getByRole('status', { name: 'Engine order' })).toHaveTextContent('second,first');
    fireEvent.click(screen.getByRole('button', { name: 'Keep engine order' }));
    expect(changed).toHaveBeenCalledTimes(1);
});

it('rolls back actual Puck foreign identities, engine deletion and stale resurrection after host deletion', async () => {
    const changed = vi.fn();
    const initial: PuckSlideData = {
        root: {
            props: {
                title: 'Rollback',
                simulator: { visible: false, size: 'medium', position: 'right' },
            },
        },
        content: [
            { type: 'Heading', props: { id: 'first', text: 'First' } },
            { type: 'Paragraph', props: { id: 'second', text: 'Second' } },
        ],
    };
    const view = render(
        <InteractiveSlideCanvas
            data={initial}
            config={config}
            selectedId=""
            onSelect={() => undefined}
            onChange={changed}
        />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Replace engine identity' }));
    await waitFor(() =>
        expect(screen.getByRole('status', { name: 'Engine order' })).toHaveTextContent(
            /^first,second$/,
        ),
    );
    expect(changed).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Remove engine block' }));
    await waitFor(() =>
        expect(screen.getByRole('status', { name: 'Engine order' })).toHaveTextContent(
            /^first,second$/,
        ),
    );
    expect(changed).not.toHaveBeenCalled();
    view.rerender(
        <InteractiveSlideCanvas
            data={{ ...initial, content: initial.content.slice(0, 1) }}
            config={config}
            selectedId=""
            onSelect={() => undefined}
            onChange={changed}
        />,
    );
    await waitFor(() =>
        expect(screen.getByRole('status', { name: 'Engine order' })).toHaveTextContent(/^first$/),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Restore old engine snapshot' }));
    await waitFor(() =>
        expect(screen.getByRole('status', { name: 'Engine order' })).toHaveTextContent(/^first$/),
    );
    expect(changed).not.toHaveBeenCalled();
});
