import { useContext, useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { PuckSlideEditor } from '../../src/lessons/editor/PuckSlideEditor.js';
import { CanvasToolsContext } from '../../src/lessons/editor/CanvasLayoutTools.js';
import { CalloutTimeline } from '../../src/lessons/editor/CalloutTimeline.js';
import type { InteractiveSlideCanvas } from '../../src/lessons/editor/PuckCanvasAdapter.js';
import type { PuckSlideData } from '../../src/lessons/editor/slideCanvasTypes.js';
import type { ContentAuthoringWorkspace } from '@signalsafe/content-editor-react/ContentAuthoringWorkspace';
import type { SlideCanvasRootProps } from '../../src/lessons/editor/slideCanvasTypes.js';
import type { SlideViewport } from '@signalsafe/slide-editor-react/ResponsiveViewport';
import type { SlideTimeline } from '@signalsafe/slide-editor-react/SlideTimeline';

type CanvasPort = Parameters<typeof InteractiveSlideCanvas>[0];
type TimelinePort = Parameters<typeof SlideTimeline>[0];
type WorkspacePort = Parameters<
    typeof ContentAuthoringWorkspace<SlideCanvasRootProps, SlideViewport>
>[0];
/** Exercise the parent's declared child ports; real Puck and ruler suites remain separate. */
function CanvasBoundary({ data, onChange }: CanvasPort) {
    const tools = useContext(CanvasToolsContext);
    return (
        <>
            <button
                onClick={() =>
                    onChange({ ...data, content: [...data.content].reverse() }, 'Engine reordered')
                }
            >
                Engine reorder
            </button>
            <button onClick={() => onChange({ ...data, root: {} }, 'Incomplete engine root')}>
                Engine incomplete root
            </button>
            <button
                onClick={() => tools?.change({ ...data, root: {} }, 'Incomplete inspector root')}
            >
                Inspector incomplete root
            </button>
            <output aria-label="Engine first block">{data.content[0]?.props.id}</output>
        </>
    );
}
vi.mock('../../src/lessons/editor/PuckCanvasAdapter.js', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../src/lessons/editor/PuckCanvasAdapter.js')>()),
    InteractiveSlideCanvas: (props: CanvasPort) => <CanvasBoundary {...props} />,
}));
vi.mock('@signalsafe/content-editor-react/ContentAuthoringWorkspace', async (importOriginal) => {
    const actual =
        await importOriginal<
            typeof import('@signalsafe/content-editor-react/ContentAuthoringWorkspace')
        >();
    function WorkspaceBoundary(props: WorkspacePort) {
        const [outcome, setOutcome] = useState('');
        return (
            <>
                {['Simulator', 'Unsupported'].map((type) => (
                    <button
                        key={type}
                        onClick={() =>
                            setOutcome(
                                props.createBlock(type, 'unsupported', undefined) === undefined
                                    ? 'Refused'
                                    : 'Created',
                            )
                        }
                    >
                        Request core {type}
                    </button>
                ))}
                <output aria-label="Core creation outcome">{outcome}</output>
                <actual.ContentAuthoringWorkspace<SlideCanvasRootProps, SlideViewport> {...props} />
            </>
        );
    }
    return { ...actual, ContentAuthoringWorkspace: WorkspaceBoundary };
});
vi.mock('@signalsafe/slide-editor-react/SlideTimeline', () => ({
    SlideTimeline: ({ onIntervalChange }: TimelinePort) => (
        <button onClick={() => onIntervalChange('removed-callout', 'start', 2)}>
            Report stale timeline interval
        </button>
    ),
}));
afterEach(cleanup);
function initial(): PuckSlideData {
    return {
        root: {
            props: {
                title: 'Port contract',
                simulator: { visible: false, position: 'right', size: 'medium' },
            },
        },
        content: [
            { type: 'Heading', props: { id: 'first', text: 'First' } },
            { type: 'Paragraph', props: { id: 'second', text: 'Second' } },
        ],
    };
}
it('accepts a valid engine reorder through real parent validation and forwards its history label', () => {
    const changed = vi.fn();
    function Host() {
        const [data, setData] = useState(initial);
        return (
            <PuckSlideEditor
                data={data}
                onChange={(next, label) => {
                    changed(next, label);
                    setData(next);
                }}
                editing
                timeMs={0}
                transition="none"
                simulator={null}
                addOpen={false}
                onCloseAdd={vi.fn()}
                slideId="port-contract"
                simulatorEventsRef={vi.fn()}
                slideSelectionKey={0}
                narrationSettingsRef={vi.fn()}
                settings={null}
                inspectorTarget={null}
                treeTarget={null}
            />
        );
    }
    render(<Host />);
    fireEvent.click(screen.getByRole('button', { name: 'Engine reorder' }));
    expect(changed).toHaveBeenCalledWith(
        expect.objectContaining({
            content: [
                expect.objectContaining({ props: expect.objectContaining({ id: 'second' }) }),
                expect.objectContaining({ props: expect.objectContaining({ id: 'first' }) }),
            ],
        }),
        'Engine reordered',
    );
    expect(screen.getByRole('status', { name: 'Engine first block' })).toHaveTextContent('second');
});
it.each(['Engine', 'Inspector'])(
    'refuses incomplete %s roots through the same parent validation without recording a change',
    (port) => {
        const changed = vi.fn(),
            data = initial();
        render(
            <PuckSlideEditor
                data={data}
                onChange={changed}
                editing
                timeMs={0}
                transition="none"
                simulator={null}
                addOpen={false}
                onCloseAdd={vi.fn()}
                slideId="invalid-port"
                simulatorEventsRef={vi.fn()}
                slideSelectionKey={0}
                narrationSettingsRef={vi.fn()}
                settings={null}
                inspectorTarget={null}
                treeTarget={null}
            />,
        );
        fireEvent.click(screen.getByRole('button', { name: `${port} incomplete root` }));
        expect(changed).not.toHaveBeenCalled();
        expect(screen.getByRole('status', { name: 'Engine first block' })).toHaveTextContent(
            'first',
        );
    },
);
it('ignores a late interval update whose callout no longer belongs to the current slide', () => {
    const changed = vi.fn();
    render(
        <CalloutTimeline
            data={{
                root: {
                    props: {
                        title: 'No callouts',
                        simulator: { visible: false, position: 'right', size: 'medium' },
                    },
                },
                content: [],
            }}
            timeMs={0}
            durationMs={5000}
            onChange={changed}
            onSelect={vi.fn()}
            onSeek={vi.fn()}
        />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Report stale timeline interval' }));
    expect(changed).not.toHaveBeenCalled();
});

it.each(['Simulator', 'Unsupported'])(
    'refuses a non-palette %s request at the declared generic workspace port',
    (type) => {
        const changed = vi.fn();
        render(
            <PuckSlideEditor
                data={initial()}
                onChange={changed}
                editing
                timeMs={0}
                transition="none"
                simulator={null}
                addOpen={false}
                onCloseAdd={vi.fn()}
                slideId="palette-port"
                simulatorEventsRef={vi.fn()}
                slideSelectionKey={0}
                narrationSettingsRef={vi.fn()}
                settings={null}
                inspectorTarget={null}
                treeTarget={null}
            />,
        );
        fireEvent.click(screen.getByRole('button', { name: `Request core ${type}` }));
        expect(screen.getByRole('status', { name: 'Core creation outcome' })).toHaveTextContent(
            'Refused',
        );
        expect(changed).not.toHaveBeenCalled();
    },
);
