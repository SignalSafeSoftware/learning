import { fireEvent, render, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Config, PuckAction } from '@puckeditor/core';
import { bootstrapCanvasConfig } from '@signalsafe/content-editor-react/bootstrapCanvasConfig';
import {
    InteractiveSlideCanvas,
    toCanvasData,
} from '../../src/lessons/editor/PuckCanvasAdapter.js';
import type {
    PuckSlideData,
    PuckSlideSlotData,
    SlideCanvasSlotComponents,
    SlideCanvasSlotRootProps,
} from '../../src/lessons/editor/slideCanvasTypes.js';

type CanvasConfig = Config<SlideCanvasSlotComponents, SlideCanvasSlotRootProps>;
const state = vi.hoisted(
    (): {
        dispatch: ReturnType<typeof vi.fn<(action: PuckAction) => void>>;
        invalid?: PuckSlideSlotData;
        engine?: { data: PuckSlideSlotData; config: CanvasConfig };
    } => ({ dispatch: vi.fn<(action: PuckAction) => void>() }),
);
vi.mock('@puckeditor/core', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@puckeditor/core')>();
    function engine() {
        if (!state.engine) throw new Error('The mock engine is not mounted');
        return state.engine;
    }
    const api = {
        dispatch: state.dispatch,
        selectedItem: null,
        getSelectorForId: () => null,
        get config() {
            return engine().config;
        },
        get appState() {
            return { ui: { itemSelector: null }, data: engine().data };
        },
    };
    function Puck({
        children,
        onChange,
        data,
        config,
    }: {
        children: React.ReactNode;
        onChange: (data: PuckSlideSlotData) => void;
        data: PuckSlideSlotData;
        config: CanvasConfig;
    }) {
        state.engine ??= { data, config };
        return (
            <>
                <button
                    onClick={() => {
                        if (!state.invalid) throw new Error('Missing rejected movement fixture');
                        engine().data = state.invalid;
                        onChange(state.invalid);
                    }}
                >
                    Invalid movement
                </button>
                {children}
            </>
        );
    }
    Puck.Preview = () => null;
    return {
        ...actual,
        Puck,
        createUsePuck: () => (selector: (value: typeof api) => unknown) => selector(api),
    };
});

const config: CanvasConfig = {
    root: { fields: { slideBlocks: { type: 'slot' } }, render: () => <></> },
    components: {
        ...bootstrapCanvasConfig(() => <></>),
        Row: { render: () => <></> },
        Column: { render: () => <></> },
        Heading: { render: () => <></> },
        Paragraph: { render: () => <></> },
        Callout: { render: () => <></> },
        Image: { render: () => <></> },
        Table: { fields: { childBlocks: { type: 'slot' } }, render: () => <></> },
    },
};

describe('Puck invalid movement rollback', () => {
    it('restores the persisted projection when a table section move is rejected', async () => {
        const data: PuckSlideData = {
            root: {
                props: {
                    title: 'Table',
                    simulator: {
                        visible: false,
                        size: 'medium',
                        position: 'right',
                    },
                },
            },
            content: [
                { type: 'Table', props: { id: 'table' } },
                { type: 'TableHead', props: { id: 'head', parentId: 'table' } },
                { type: 'TableBody', props: { id: 'body', parentId: 'table' } },
            ],
        };
        const projected = toCanvasData(data);
        state.invalid = structuredClone(projected);
        const table = state.invalid.root.props?.slideBlocks?.[0];
        if (!table?.props.childBlocks) throw new Error('Missing table sections');
        table.props.childBlocks.reverse();
        const onChange = vi.fn();
        const view = render(
            <InteractiveSlideCanvas
                data={data}
                config={config}
                selectedId=""
                onSelect={vi.fn()}
                onChange={onChange}
            />,
        );
        fireEvent.click(view.getByRole('button', { name: 'Invalid movement' }));
        await waitFor(() => expect(state.dispatch).toHaveBeenCalledTimes(1));
        const action = state.dispatch.mock.calls[0]?.[0];
        if (action?.type !== 'setData' || typeof action.data !== 'function')
            throw new Error('Expected a functional rollback transaction');
        expect(action.recordHistory).toBe(false);
        const rejected = state.engine?.data;
        if (!rejected) throw new Error('Missing current engine projection');
        expect(rejected).toEqual(state.invalid);
        expect({ ...rejected, ...action.data(rejected) }).toEqual({
            ...projected,
            zones: {},
        });
        expect(onChange).not.toHaveBeenCalled();
    });
});
