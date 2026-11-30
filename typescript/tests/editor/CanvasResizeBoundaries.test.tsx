import { resizeColumns } from '@signalsafe/content-editor-react/ColumnResizeHandle';
import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import {
    CanvasToolsContext,
    ColumnResizeHandle,
} from '../../src/lessons/editor/CanvasLayoutTools.js';
import type { PuckSlideData } from '../../src/lessons/editor/slideCanvasTypes.js';
afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});
function data(): PuckSlideData {
    return {
        root: { props: { title: 'Resize' } },
        content: [
            { type: 'Row', props: { id: 'row', gap: 3, alignment: 'stretch' } },
            { type: 'Column', props: { id: 'left', parentId: 'row', width: 6, mobileWidth: 12 } },
            { type: 'Column', props: { id: 'right', parentId: 'row', width: 6, mobileWidth: 12 } },
        ],
    };
}
function columnWidth(data: PuckSlideData, index: number): number {
    const column = data.content[index];
    if (column?.type !== 'Column') throw new Error('Missing resized column');
    return column.props.width;
}
function pointer(target: HTMLElement, type: string, clientX: number) {
    const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX });
    Object.defineProperty(event, 'pointerId', { value: 7 });
    fireEvent(target, event);
}
it('resizes the owning boundary by pointer and keyboard, measures both columns and releases capture on completion', () => {
    const callbacks: (() => void)[] = [],
        disconnect = vi.fn();
    vi.stubGlobal(
        'ResizeObserver',
        class {
            constructor(callback: () => void) {
                callbacks.push(callback);
            }
            observe = vi.fn();
            disconnect = disconnect;
        },
    );
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: HTMLElement,
    ) {
        return new DOMRect(0, this.dataset.blockId === 'left' ? 50 : 20, 800, 200);
    });
    let latest = data();
    const change = vi.fn();
    function Host() {
        const [current, setCurrent] = useState(latest);
        return (
            <CanvasToolsContext.Provider
                value={{
                    data: current,
                    selectedId: 'left',
                    change: (next, label) => {
                        latest = next;
                        change(next, label);
                        setCurrent(next);
                    },
                    inspectImage: () => {},
                }}
            >
                <div data-block-id="row">
                    <div>
                        <div data-block-id="left">
                            <ColumnResizeHandle id="left" />
                        </div>
                        <div data-block-id="right" />
                        <svg data-block-id="decorative" />
                    </div>
                </div>
            </CanvasToolsContext.Provider>
        );
    }
    const view = render(<Host />),
        handle = screen.getByRole('slider'),
        capture = vi.fn(),
        release = vi.fn();
    Object.defineProperties(handle, {
        setPointerCapture: { value: capture },
        releasePointerCapture: { value: release },
    });
    expect(handle).toHaveStyle({ top: '-30px', height: '200px', bottom: 'auto' });
    const selectAncestor = vi.fn();
    handle.parentElement?.addEventListener('click', selectAncestor);
    fireEvent.click(handle);
    expect(selectAncestor).not.toHaveBeenCalled();
    act(() => {
        for (const callback of callbacks) callback();
    });
    pointer(handle, 'pointerup', 0);
    expect(release).not.toHaveBeenCalled();
    pointer(handle, 'pointermove', 100);
    expect(change).not.toHaveBeenCalled();
    pointer(handle, 'pointerdown', 100);
    expect(capture).toHaveBeenCalledWith(7);
    expect(handle).toHaveFocus();
    pointer(handle, 'pointermove', 200);
    expect(columnWidth(latest, 1)).toBe(8);
    expect(columnWidth(latest, 2)).toBe(4);
    pointer(handle, 'pointerup', 200);
    expect(release).toHaveBeenCalledWith(7);
    fireEvent.keyDown(handle, { key: 'Home' });
    expect(columnWidth(latest, 1)).toBe(1);
    fireEvent.keyDown(handle, { key: 'End' });
    expect(columnWidth(latest, 1)).toBe(11);
    fireEvent.keyDown(handle, { key: 'ArrowLeft' });
    expect(columnWidth(latest, 1)).toBe(10);
    fireEvent.keyDown(handle, { key: 'ArrowRight' });
    expect(columnWidth(latest, 1)).toBe(11);
    const count = change.mock.calls.length;
    fireEvent.keyDown(handle, { key: 'Escape' });
    expect(change).toHaveBeenCalledTimes(count);
    pointer(handle, 'pointerdown', 0);
    pointer(handle, 'pointercancel', 0);
    pointer(handle, 'pointermove', 400);
    expect(change).toHaveBeenCalledTimes(count);
    view.unmount();
    expect(disconnect).toHaveBeenCalled();
});
it('omits resize handles without their owner context, matching column or an available neighbor', () => {
    const view = render(<ColumnResizeHandle id="left" />);
    expect(screen.queryByRole('slider')).not.toBeInTheDocument();
    const props = { data: data(), selectedId: 'left', change: vi.fn(), inspectImage: vi.fn() };
    view.rerender(
        <CanvasToolsContext.Provider value={props}>
            <ColumnResizeHandle id="missing" />
        </CanvasToolsContext.Provider>,
    );
    expect(screen.queryByRole('slider')).not.toBeInTheDocument();
    view.rerender(
        <CanvasToolsContext.Provider value={props}>
            <ColumnResizeHandle id="row" />
        </CanvasToolsContext.Provider>,
    );
    expect(screen.queryByRole('slider')).not.toBeInTheDocument();
    view.rerender(
        <CanvasToolsContext.Provider value={props}>
            <ColumnResizeHandle id="right" />
        </CanvasToolsContext.Provider>,
    );
    expect(screen.queryByRole('slider')).not.toBeInTheDocument();
});

it('refuses overfull grid pairs and ignores a boundary without a measurable canvas owner', () => {
    const current = data();
    const left = current.content[1];
    if (left?.type !== 'Column') throw new Error('Missing left column');
    left.props.width = 7;
    expect(resizeColumns(current, 'left', 'right', 5)).toBe(current);
    left.props.width = 6;
    const change = vi.fn();
    render(
        <CanvasToolsContext.Provider
            value={{ data: current, selectedId: 'left', change, inspectImage: vi.fn() }}
        >
            <ColumnResizeHandle id="left" />
        </CanvasToolsContext.Provider>,
    );
    pointer(screen.getByRole('slider'), 'pointerdown', 0);
    pointer(screen.getByRole('slider'), 'pointermove', 40);
    expect(change).not.toHaveBeenCalled();
});
