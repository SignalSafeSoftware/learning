import { requiredFixture } from './requiredFixture.js';
import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import {
    blockFamily,
    duplicateBlockFamily,
    removeBlockFamily,
} from '@signalsafe/content-editor-react/authoringActions';
import { createBootstrapBlock } from '@signalsafe/content-editor-react/bootstrapRegistry';
import { PuckSlideEditor } from '../../src/lessons/editor/PuckSlideEditor.js';
import { createSlideDocument } from '../../src/lessons/editor/slideDocument.js';
import type { SlideViewport } from '@signalsafe/slide-editor-react/ResponsiveViewport';
import type { PuckSlideData } from '../../src/lessons/editor/slideCanvasTypes.js';

vi.mock('@signalsafe/content-editor-react/authoringActions', async (importOriginal) => {
    const actual =
        await importOriginal<typeof import('@signalsafe/content-editor-react/authoringActions')>();
    return {
        ...actual,
        blockFamily: vi.fn(actual.blockFamily),
        duplicateBlockFamily: vi.fn(actual.duplicateBlockFamily),
        removeBlockFamily: vi.fn(actual.removeBlockFamily),
    };
});
vi.mock('@signalsafe/content-editor-react/MarkdownEditor', () => ({
    MarkdownEditor: ({ onChange }: { onChange: (text: string) => void }) => (
        <textarea
            aria-label="Rich text boundary"
            onChange={(event) => onChange(event.currentTarget.value)}
        />
    ),
}));
afterEach(() => {
    cleanup();
    vi.mocked(blockFamily).mockClear();
    vi.mocked(duplicateBlockFamily).mockClear();
    vi.mocked(removeBlockFamily).mockClear();
});

function setup(
    editing = true,
    viewport: {
        previewViewport?: SlideViewport;
        onViewportChange?: (value: SlideViewport) => void;
    } = {},
) {
    const document = createSlideDocument();
    const slide = document.lesson.slides[0];
    if (!slide) throw new Error('Missing slide');
    const initial = requiredFixture(document.content[slide.id], 'initial slide content');
    if (!initial) throw new Error('Missing content');
    initial.content = [{ type: 'Heading', props: { id: 'heading', text: 'Keep this heading' } }];
    const change = vi.fn();
    function Host() {
        const [data, setData] = useState<PuckSlideData>(initial);
        const [tree, setTree] = useState<HTMLDivElement | null>(null),
            [inspector, setInspector] = useState<HTMLDivElement | null>(null);
        return (
            <>
                <div ref={setTree} />
                <div ref={setInspector} />
                <PuckSlideEditor
                    {...viewport}
                    data={data}
                    slideId="slide"
                    editing={editing}
                    addOpen={false}
                    onCloseAdd={() => {}}
                    onChange={(next) => {
                        change(next);
                        setData(next);
                    }}
                    timeMs={0}
                    transition="none"
                    simulator={null}
                    treeTarget={tree}
                    inspectorTarget={inspector}
                    settings={null}
                    narrationSettingsRef={() => {}}
                    simulatorEventsRef={() => {}}
                    slideSelectionKey={0}
                />
            </>
        );
    }
    const view = render(<Host />);
    const row = () => {
        const node = view.container.querySelector<HTMLButtonElement>(
            '[data-outline-block="heading"]',
        );
        if (!node) throw new Error('Missing heading');
        return node;
    };
    return { change, row, initial };
}

it('refuses missing or rejected duplication results from the content package without losing the document', () => {
    const host = setup();
    vi.mocked(blockFamily).mockReturnValueOnce([]);
    fireEvent.keyDown(host.row(), { key: 'd', ctrlKey: true });
    vi.mocked(duplicateBlockFamily).mockReturnValueOnce(undefined);
    fireEvent.keyDown(host.row(), { key: 'd', ctrlKey: true });
    vi.mocked(duplicateBlockFamily).mockReturnValueOnce({
        content: [...host.initial.content, ...host.initial.content],
        selectedId: 'heading',
    });
    fireEvent.keyDown(host.row(), { key: 'd', ctrlKey: true });
    expect(host.change).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(host.row()).toBeInTheDocument();
});
it('rejects an invalid deletion result instead of committing an orphaned subtree', () => {
    const host = setup();
    vi.mocked(removeBlockFamily).mockReturnValueOnce([
        createBootstrapBlock('CardText', 'orphan', 'missing'),
    ]);
    fireEvent.keyDown(host.row(), { key: 'Delete' });
    expect(host.change).not.toHaveBeenCalled();
    expect(host.row()).toBeInTheDocument();
    expect(screen.getByRole('alert')).toBeInTheDocument();
});
it('keeps the saved heading when an external rich-text editor emits an oversized paste', () => {
    const host = setup();
    fireEvent.keyDown(host.row(), { key: 'F2' });
    fireEvent.change(screen.getByRole('textbox', { name: 'Rich text boundary' }), {
        target: { value: 'x'.repeat(1_000_001) },
    });
    expect(host.change).not.toHaveBeenCalled();
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Rich text boundary' }), {
        key: 'Escape',
    });
    expect(screen.getByRole('heading', { name: 'Keep this heading' })).toBeInTheDocument();
});
it('ignores property notifications while the public editor is in read-only mode', () => {
    const host = setup(false);
    fireEvent.change(screen.getByRole('textbox', { name: 'Slide name' }), {
        target: { value: 'Must not save' },
    });
    expect(host.change).not.toHaveBeenCalled();
});

it('renders a supplied custom learner width without exposing authoring controls', () => {
    const host = setup(false, { previewViewport: '713' });
    expect(screen.getByRole('group', { name: 'Slide canvas' })).toHaveStyle({ width: '713px' });
    expect(screen.queryByRole('combobox', { name: 'Canvas width' })).not.toBeInTheDocument();
    expect(host.change).not.toHaveBeenCalled();
});
it('defaults a controlled preview to available width until the host supplies a value', async () => {
    const width = vi.fn();
    const host = setup(false, { onViewportChange: width });
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Canvas settings' }));
    });
    expect(screen.getByRole('combobox', { name: 'Canvas width' })).toHaveValue('full');
    await act(async () => {
        fireEvent.change(screen.getByRole('combobox', { name: 'Canvas width' }), {
            target: { value: 'mobile' },
        });
    });
    expect(width).toHaveBeenCalledWith('mobile');
    expect(screen.getByRole('combobox', { name: 'Canvas width' })).toHaveValue('full');
    expect(host.change).not.toHaveBeenCalled();
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Canvas settings' }));
    });
});

it('keeps one canvas settings menu on Canvas and omits preferences from Settings in controlled preview', async () => {
    setup(false, { onViewportChange: vi.fn() });
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Canvas settings' }));
    });
    expect(screen.getAllByRole('group', { name: 'Canvas settings' })).toHaveLength(1);
    expect(screen.getAllByRole('combobox', { name: 'Canvas width' })).toHaveLength(1);
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Canvas settings' }));
    });
    await act(async () => {
        fireEvent.click(screen.getByRole('tab', { name: 'Settings' }));
    });
    expect(screen.queryByRole('group', { name: 'Canvas settings' })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Canvas width' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Canvas settings' })).not.toBeInTheDocument();
    await act(async () => {
        fireEvent.click(screen.getByRole('tab', { name: 'Canvas' }));
    });
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Canvas settings' }));
    });
    expect(screen.getAllByRole('group', { name: 'Canvas settings' })).toHaveLength(1);
    expect(screen.getAllByRole('combobox', { name: 'Canvas width' })).toHaveLength(1);
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Canvas settings' }));
    });
});
