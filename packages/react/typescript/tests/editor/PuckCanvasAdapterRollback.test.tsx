import { fireEvent, render, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useContentEditor } from '@signalsafe/content-editor-react/ContentEditor';
import { bootstrapCanvasConfig } from '@signalsafe/content-editor-react/bootstrapCanvasConfig';
import {
    InteractiveSlideCanvas,
    toCanvasData,
} from '../../src/lessons/editor/PuckCanvasAdapter.js';
import type {
    PuckSlideData,
    SlideCanvasConfig,
    PuckSlideSlotData,
} from '../../src/lessons/editor/slideCanvasTypes.js';

type CanvasConfig = SlideCanvasConfig;
function TableControls() {
    const { data, change, move } = useContentEditor<PuckSlideSlotData>();
    return (
        <>
            <button onClick={() => move('body', JSON.stringify(['table', 'childBlocks']), 0)}>
                Move body before head
            </button>
            <output aria-label="Engine projection">{JSON.stringify(data)}</output>
            <button
                onClick={() => {
                    const next = structuredClone(data);
                    const children = next.root.props?.slideBlocks[0]?.props.childBlocks;
                    if (!Array.isArray(children)) throw new Error('Missing table sections');
                    children.reverse();
                    change(next);
                }}
            >
                Invalid movement
            </button>
            <button
                onClick={() => {
                    const next = structuredClone(data);
                    delete next.root.props?.title;
                    change(next);
                }}
            >
                Remove required title
            </button>
            <button
                onClick={() => {
                    const next = structuredClone(data);
                    if (!next.root.props) throw new Error('Missing root');
                    next.root.props.title = 'Valid edit';
                    change(next);
                }}
            >
                Edit title
            </button>
        </>
    );
}
const config: CanvasConfig = {
    root: { fields: { slideBlocks: { type: 'slot' } }, render: TableControls },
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
        await waitFor(() =>
            expect(view.getByLabelText('Engine projection').textContent).toBe(
                JSON.stringify(projected),
            ),
        );
        expect(onChange).not.toHaveBeenCalled();
        fireEvent.click(view.getByRole('button', { name: 'Move body before head' }));
        expect(view.getByLabelText('Engine projection').textContent).toBe(
            JSON.stringify(projected),
        );
        expect(onChange).not.toHaveBeenCalled();
        fireEvent.click(view.getByRole('button', { name: 'Remove required title' }));
        expect(view.getByLabelText('Engine projection').textContent).toBe(
            JSON.stringify(projected),
        );
        expect(onChange).not.toHaveBeenCalled();
        fireEvent.click(view.getByRole('button', { name: 'Edit title' }));
        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange.mock.calls[0]?.[0]).toMatchObject({
            root: { props: { title: 'Valid edit' } },
            content: data.content,
        });
    });
});
