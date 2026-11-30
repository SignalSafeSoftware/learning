import { fireEvent, render, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Config } from '@puckeditor/core';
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

const state = vi.hoisted(
    (): { dispatch: ReturnType<typeof vi.fn>; invalid?: PuckSlideSlotData } => ({
        dispatch: vi.fn(),
    }),
);
vi.mock('@puckeditor/core', () => {
    const api = {
        dispatch: state.dispatch,
        selectedItem: null,
        getSelectorForId: () => null,
        appState: { ui: { itemSelector: null }, data: {} },
    };
    function Puck({
        children,
        onChange,
    }: {
        children: React.ReactNode;
        onChange: (data: unknown) => void;
    }) {
        return (
            <>
                <button onClick={() => onChange(state.invalid)}>Invalid movement</button>
                {children}
            </>
        );
    }
    Puck.Preview = () => null;
    return {
        Puck,
        createUsePuck: () => (selector: (value: typeof api) => unknown) => selector(api),
    };
});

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
        // The mocked engine does not render component configuration.
        const config = { components: {} } as Config<
            SlideCanvasSlotComponents,
            SlideCanvasSlotRootProps
        >;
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
        await waitFor(() =>
            expect(state.dispatch).toHaveBeenCalledWith({
                type: 'setData',
                data: projected,
                recordHistory: false,
            }),
        );
        expect(onChange).not.toHaveBeenCalled();
    });
});
