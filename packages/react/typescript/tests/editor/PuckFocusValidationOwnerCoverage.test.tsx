import { requiredFixture } from './requiredFixture.js';
import { pickerButton } from './pickerTesting.js';
import { cleanup, fireEvent, render, screen, waitFor, act } from '@testing-library/react';
import { afterAll, afterEach, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { PuckSlideEditor } from '../../src/lessons/editor/PuckSlideEditor.js';
import { createSlideDocument } from '../../src/lessons/editor/slideDocument.js';
import { createBootstrapBlock } from '@signalsafe/content-editor-react/bootstrapRegistry';
import type { PuckSlideData } from '../../src/lessons/editor/slideCanvasTypes.js';

afterEach(cleanup);
const originalRangeGeometry = Object.getOwnPropertyDescriptor(
    Range.prototype,
    'getBoundingClientRect',
);
afterAll(() => {
    vi.unstubAllGlobals();
    if (originalRangeGeometry)
        Object.defineProperty(Range.prototype, 'getBoundingClientRect', originalRangeGeometry);
    else Reflect.deleteProperty(Range.prototype, 'getBoundingClientRect');
});
function sample(): PuckSlideData {
    const document = createSlideDocument();
    const slide = document.lesson.slides[0];
    if (!slide) throw new Error('Missing slide');
    const data = document.content[slide.id];
    if (!data) throw new Error('Missing slide data');
    return data;
}
function editor(
    data: PuckSlideData,
    changed: (next: PuckSlideData) => void,
    timelineOverlay?: ReactNode,
    addOpen = false,
) {
    return (
        <PuckSlideEditor
            data={data}
            jsonEditor={
                <textarea aria-label="Host lesson Source" value={JSON.stringify(data)} readOnly />
            }
            onChange={changed}
            editing
            timeMs={0}
            transition="none"
            simulator={null}
            addOpen={addOpen}
            onCloseAdd={() => {}}
            slideId="focus-boundaries"
            simulatorEventsRef={() => {}}
            slideSelectionKey={0}
            narrationSettingsRef={() => {}}
            settings={null}
            inspectorTarget={null}
            treeTarget={null}
            timelineOverlay={timelineOverlay}
        />
    );
}
it('ignores host overlay identities and restores canvas selection without an outline panel', async () => {
    const data = sample();
    data.root.props = { ...data.root.props, title: 'No outline host' };
    data.content = [{ type: 'Heading', props: { id: 'heading', text: 'Canvas heading' } }];
    const changed = vi.fn();
    render(
        editor(
            data,
            changed,
            <button data-block-id="host-owned-overlay">Host timeline control</button>,
        ),
    );
    fireEvent.keyDown(screen.getByRole('button', { name: 'Host timeline control' }), {
        key: 'ArrowUp',
        altKey: true,
    });
    fireEvent.keyDown(screen.getByRole('heading', { name: 'Canvas heading' }), { key: 'Escape' });
    await waitFor(() =>
        expect(screen.getByRole('button', { name: 'No outline host' })).toHaveFocus(),
    );
    expect(changed).not.toHaveBeenCalled();
});
it('finishes a queued image-tools focus request safely after the canvas tab unmounts', async () => {
    const data = sample();
    data.content = [
        {
            type: 'Image',
            props: {
                id: 'image',
                src: '',
                alt: 'Image focus',
                caption: '',
                size: 'medium',
                alignment: 'center',
            },
        },
    ];
    const changed = vi.fn();
    const view = render(editor(data, changed));
    const image = view.container.querySelector('[data-block-id="image"]');
    if (!image) throw new Error('Missing image surface');
    fireEvent.keyDown(image, { key: 'F2' });
    fireEvent.click(screen.getByRole('tab', { name: 'Source' }));
    await act(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));
    expect(screen.queryByRole('group', { name: 'Slide canvas' })).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Source' })).toHaveAttribute('aria-selected', 'true');
    expect(changed).not.toHaveBeenCalled();
});
it('keeps the saved component when real rich-text paste exceeds the generated text contract', async () => {
    const data = sample();
    data.content = [{ type: 'Heading', props: { id: 'heading', text: 'Saved heading' } }];
    const changed = vi.fn();
    render(editor(data, changed));
    fireEvent.doubleClick(screen.getByRole('heading', { name: 'Saved heading' }));
    const field = await screen.findByRole('textbox', { name: 'Edit heading on canvas' });
    field.focus();
    const selection = window.getSelection();
    selection?.selectAllChildren(field);
    // JSDOM omits the browser clipboard/drag constructors used by Lexical's native event adapter.
    Object.defineProperty(Range.prototype, 'getBoundingClientRect', {
        configurable: true,
        value: () => new DOMRect(),
    });
    vi.stubGlobal('DragEvent', class DragEvent extends MouseEvent {});
    class ClipboardEvent extends Event {
        clipboardData = {
            types: ['text/plain'],
            files: [],
            getData: (type: string) => (type === 'text/plain' ? 'x'.repeat(32001) : ''),
        };
    }
    vi.stubGlobal('ClipboardEvent', ClipboardEvent);
    fireEvent(field, new ClipboardEvent('paste', { bubbles: true, cancelable: true }));
    await waitFor(() => expect(field.textContent?.length).toBeGreaterThan(32000));
    expect(changed).not.toHaveBeenCalled();
    expect(data.content[0]?.props).toMatchObject({ text: 'Saved heading' });
});

it('retains ordering diagnostics when a host replaces data while the Source tab is active', () => {
    const data = sample();
    data.content = [
        createBootstrapBlock('Table', 'table'),
        { type: 'TableBody', props: { id: 'body', parentId: 'table' } },
    ];
    const changed = vi.fn();
    const view = render(editor(data, changed));
    const table = view.container.querySelector('[data-block-id="table"]');
    if (!table) throw new Error('Missing table');
    fireEvent.click(table);
    fireEvent.click(screen.getByRole('tab', { name: 'Source' }));
    changed.mockClear();
    const invalid: PuckSlideData = {
        ...data,
        content: [
            requiredFixture(data.content[0], 'first block'),
            {
                type: 'Heading',
                props: { id: 'invalid-child', parentId: 'table', text: 'Wrong table child' },
            },
            requiredFixture(data.content[1], 'second block'),
        ],
    };
    view.rerender(editor(invalid, changed, undefined, true));
    fireEvent.click(pickerButton('Table head'));
    expect(changed).not.toHaveBeenCalled();
    expect(
        screen
            .getAllByRole('alert')
            .every((alert) =>
                alert.textContent?.includes('The selected parent cannot contain this component.'),
            ),
    ).toBe(true);
    expect(invalid.content).toHaveLength(3);
});
