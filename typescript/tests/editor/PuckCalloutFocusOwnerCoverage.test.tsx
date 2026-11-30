import { requiredFixture } from './requiredFixture.js';
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { PuckSlideEditor } from '../../src/lessons/editor/PuckSlideEditor.js';
import {
    createSlideDocument,
    validateSlideContent,
} from '../../src/lessons/editor/slideDocument.js';
import { IMAGE_DEFAULT_PROPS } from '@signalsafe/content-editor-react/ContentImage';

import type { PuckSlideData } from '../../src/lessons/editor/slideCanvasTypes.js';

afterEach(cleanup);

function setup(content: PuckSlideData['content'], editing = true) {
    const document = createSlideDocument();
    const slide = requiredFixture(document.lesson.slides[0], 'first slide');
    if (!slide) throw new Error('Missing slide fixture');
    const original = document.content[slide.id];
    if (!original) throw new Error('Missing slide content fixture');
    const initial: PuckSlideData = { ...original, content };
    expect(validateSlideContent(initial).success).toBe(true);
    let current = initial;
    const change = vi.fn();
    function Host() {
        const [data, setData] = useState(initial);
        const [inspector, setInspector] = useState<HTMLDivElement | null>(null);
        const [tree, setTree] = useState<HTMLDivElement | null>(null);
        return (
            <>
                <div ref={setInspector} />
                <div ref={setTree} />
                <PuckSlideEditor
                    data={data}
                    slideId={slide.id}
                    editing={editing}
                    timeMs={0}
                    transition="none"
                    simulator={null}
                    addOpen={false}
                    onCloseAdd={() => {}}
                    onChange={(next, label) => {
                        current = next;
                        change(next, label);
                        setData(next);
                    }}
                    inspectorTarget={inspector}
                    treeTarget={tree}
                    settings={null}
                    narrationSettingsRef={() => {}}
                    simulatorEventsRef={() => {}}
                    slideSelectionKey={0}
                />
            </>
        );
    }
    const view = render(<Host />);
    return { view, change, current: () => current, initial };
}
function outline(id: string) {
    const item = document.querySelector<HTMLButtonElement>(`[data-outline-block="${id}"]`);
    if (!item) throw new Error(`Missing outline item ${id}`);
    return item;
}

it('keeps an unfinished callout timing draft and explains the local ordering error until repaired', () => {
    const host = setup([
        {
            type: 'Callout',
            props: {
                id: 'timing-owner',
                text: 'Timing draft',
                showAfterSeconds: 6,
                hideAfterSeconds: 13,
            },
        },
    ]);
    fireEvent.click(outline('timing-owner'));
    const hide = screen.getByRole('spinbutton', { name: 'Hide at (seconds)' });
    expect(hide).toHaveAttribute('aria-invalid', 'false');
    fireEvent.change(hide, { target: { value: '4' } });
    expect(host.current().content[0]?.props).toMatchObject({
        showAfterSeconds: 6,
        hideAfterSeconds: 4,
    });
    expect(validateSlideContent(host.current()).success).toBe(true);
    expect(hide).toHaveAttribute('aria-invalid', 'true');
    expect(hide).toHaveAccessibleDescription('Hide time must be later than show time.');
    expect(screen.getByRole('alert')).toHaveTextContent('Hide time must be later than show time.');
    expect(host.initial.content[0]?.props).toMatchObject({ hideAfterSeconds: 13 });
    fireEvent.change(hide, { target: { value: '7' } });
    expect(host.current().content[0]?.props).toMatchObject({
        showAfterSeconds: 6,
        hideAfterSeconds: 7,
    });
    expect(hide).toHaveAttribute('aria-invalid', 'false');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(host.change).toHaveBeenCalledTimes(2);
});

it('keeps a native double click in a read-only canvas from entering inline authoring', () => {
    const host = setup(
        [{ type: 'Heading', props: { id: 'read-only-heading', text: 'Read only heading' } }],
        false,
    );
    const heading = screen.getByRole('heading', { name: 'Read only heading' });
    expect(fireEvent.doubleClick(heading)).toBe(true);
    expect(screen.queryByRole('group', { name: 'Inline text editor' })).not.toBeInTheDocument();
    expect(host.change).not.toHaveBeenCalled();
});

it('keeps double-click and keyboard events inside the real selected-image tools overlay', () => {
    const host = setup([
        {
            type: 'Image',
            props: { id: 'image-tool-owner', ...IMAGE_DEFAULT_PROPS, src: '/preview.png' },
        },
    ]);
    fireEvent.click(outline('image-tool-owner'));
    const properties = screen.getByRole('button', { name: 'Image properties' });
    expect(properties.closest('[data-puck-overlay-portal]')).not.toBeNull();
    properties.focus();
    expect(fireEvent.doubleClick(properties)).toBe(true);
    fireEvent.keyDown(properties, { key: 'Delete' });
    expect(properties).toHaveFocus();
    expect(outline('image-tool-owner')).toHaveAttribute('aria-pressed', 'true');
    expect(host.current().content).toHaveLength(1);
    expect(host.change).not.toHaveBeenCalled();
    expect(screen.queryByRole('group', { name: 'Inline text editor' })).not.toBeInTheDocument();
});
