import { Component, type ComponentProps, type ReactNode } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import type { TreeSpecWire } from '@signalsafe/tree-spec';
import type TreeSpecGraphEditor from '@signalsafe/tree-spec-editor';
import type {
    TreeSpecEditorAdapter,
    UseTreeSpecEditorResult,
    UseTreeSpecEditorOptions,
} from '@signalsafe/tree-spec-editor-react';
import { ScenarioGraphDraftEditor } from '../../src/scenarios/ScenarioGraphDraftEditor.js';
import { ScenarioGraphEditorSurface } from '../../src/scenarios/ScenarioGraphEditorSurface.js';
import { parseScenarioGraph } from '@signalsafe/learning-core/content/scenarioGraph';
import { scenarioBody } from '../authoring/staffScenarioFixture.js';
const capture = vi.hoisted(
    (): {
        adapter: TreeSpecEditorAdapter | undefined;
        editor: UseTreeSpecEditorResult | undefined;
    } => ({ adapter: undefined, editor: undefined }),
);
vi.mock('@signalsafe/tree-spec-editor-react', async (original) => {
    const actual = await original<typeof import('@signalsafe/tree-spec-editor-react')>();
    return {
        ...actual,
        useTreeSpecEditor: (options: UseTreeSpecEditorOptions) => {
            capture.adapter = options.adapter;
            const editor = actual.useTreeSpecEditor(options);
            capture.editor = editor;
            return editor;
        },
    };
});
vi.mock('@signalsafe/tree-spec-editor', async (original) => ({
    ...(await original<typeof import('@signalsafe/tree-spec-editor')>()),
    default: (props: ComponentProps<typeof TreeSpecGraphEditor>) => (
        <section aria-label="Graph canvas boundary" data-color={props.colorMode}>
            <button onClick={() => props.onChoiceSelect?.('start', 'verify')}>
                Select canvas choice
            </button>
            <button
                onClick={() => {
                    const edge = props.tree.transitions[0];
                    if (!edge) throw new Error('Missing fixture edge');
                    props.onSelect?.({ kind: 'edge', id: edge.id });
                }}
            >
                Select canvas edge
            </button>
            <button onClick={() => props.onSelect?.({ kind: null, id: null })}>
                Clear canvas selection
            </button>
        </section>
    ),
}));
const originalScroll = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');
beforeAll(() =>
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
        configurable: true,
        value: vi.fn(),
    }),
);
afterAll(() => {
    if (originalScroll)
        Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', originalScroll);
    else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
});
afterEach(() => {
    capture.adapter = undefined;
    capture.editor = undefined;
});
function graph(): TreeSpecWire {
    const parsed = parseScenarioGraph(scenarioBody.tree_spec);
    if (!parsed.value) throw new Error('Invalid graph fixture');
    return parsed.value;
}
function current() {
    if (!capture.editor) throw new Error('SDK hook has not rendered');
    return capture.editor;
}
function adapter() {
    if (!capture.adapter) throw new Error('SDK adapter has not registered');
    return capture.adapter;
}
it('saves, validates, undoes and redoes through the actual SDK toolbar and private draft adapter', async () => {
    const saved = vi.fn<() => Promise<void>>().mockResolvedValue(),
        changed = vi.fn();
    render(
        <ScenarioGraphDraftEditor
            value={graph()}
            onChange={changed}
            readOnly={false}
            onSaveDraft={saved}
            view="canvas"
            onViewChange={vi.fn()}
            info={{
                scenarioId: 'scenario',
                versionId: 'draft',
                name: 'Reviewed draft',
                createdAt: null,
                updatedAt: null,
            }}
        />,
    );
    await screen.findByLabelText('Graph canvas boundary');
    fireEvent.click(screen.getByRole('button', { name: /Verify this sender/ }));
    fireEvent.change(screen.getByLabelText('Prompt'), { target: { value: 'Retained edit' } });
    await waitFor(() => expect(changed).toHaveBeenCalled());
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(screen.getByLabelText('Prompt')).toHaveValue('Verify this sender'));
    fireEvent.click(screen.getByRole('button', { name: 'Redo' }));
    await waitFor(() => expect(screen.getByLabelText('Prompt')).toHaveValue('Retained edit'));
    fireEvent.click(screen.getByRole('button', { name: 'Validate' }));
    await waitFor(() => expect(current().lastValidatedAt).not.toBeNull());
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(saved).toHaveBeenCalledOnce());
    await act(async () =>
        adapter().updateVersion('draft', { tree_spec: { ...scenarioBody.tree_spec } }),
    );
    expect(changed).toHaveBeenLastCalledWith(expect.objectContaining({ start_node: 'start' }));
    await expect(
        adapter().updateVersion('draft', { tree_spec: { nodes: false, start_node: 'start' } }),
    ).rejects.toThrow('Invalid scenario graph');
});
it('deletes a node, selects choices and edge links, and opens the retained JSON controls', async () => {
    render(<ScenarioGraphDraftEditor value={graph()} onChange={vi.fn()} readOnly={false} />);
    await screen.findByLabelText('Graph canvas boundary');
    fireEvent.click(screen.getByRole('button', { name: /Verify this sender/ }));
    expect(screen.getByLabelText('Background')).toBeInTheDocument();
    fireEvent.focus(screen.getByRole('button', { name: 'Verify' }));
    fireEvent.click(screen.getByRole('button', { name: 'Select canvas choice' }));
    await waitFor(() => expect(current().focusChoiceId).toBe('verify'));
    fireEvent.click(screen.getByRole('button', { name: 'Select canvas edge' }));
    await waitFor(() => expect(current().selectedEdge).not.toBeNull());
    fireEvent.click(
        screen.getAllByRole('button', { name: 'start' })[0] ??
            screen.getByRole('button', { name: /Verify this sender/ }),
    );
    expect(current().focusNodeId).toBe('start');
    fireEvent.click(screen.getByRole('tab', { name: 'JSON' }));
    fireEvent.click(screen.getByRole('button', { name: 'Expand all' }));
    fireEvent.click(screen.getByRole('button', { name: 'Collapse all' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Canvas' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add node' }));
    await waitFor(() => expect(Object.keys(current().tree?.nodes ?? {})).toHaveLength(2));
    const id = Object.keys(current().tree?.nodes ?? {}).find((id) => id !== 'start');
    if (!id) throw new Error('Missing added node');
    fireEvent.click(screen.getByRole('button', { name: `Delete node ${id}` }));
    await waitFor(() => expect(Object.keys(current().tree?.nodes ?? {})).toHaveLength(1));
});
it('shows a real load failure for structurally invalid typed graph input', async () => {
    render(
        <ScenarioGraphDraftEditor
            value={{
                ...graph(),
                nodes: { start: { type: 'prompt', prompt: 'Question', choices: [] } },
                start_node: '',
            }}
            onChange={vi.fn()}
            readOnly={false}
        />,
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
        'Could not open the scenario graph.',
    );
});
function SurfaceHarness({ uncompiled = false }: { uncompiled?: boolean }) {
    const retained = capture.editor;
    const editor =
        retained === undefined
            ? undefined
            : uncompiled
              ? { ...retained, compiledTreeSpec: null }
              : retained;
    return editor ? (
        <ScenarioGraphEditorSurface
            editor={editor}
            toolbarItems={[]}
            effectiveReadOnly
            colorScheme="dark"
            properties={<span>Metadata slot</span>}
            view={uncompiled ? 'markup' : 'canvas'}
            onViewChange={vi.fn()}
        />
    ) : null;
}
it('renders the public surface safely during an actual empty SDK loading state', async () => {
    const view = render(
        <ScenarioGraphDraftEditor value={graph()} onChange={vi.fn()} readOnly={false} />,
    );
    await screen.findByLabelText('Graph canvas boundary');
    await act(async () => current().actions.setTree(null));
    view.unmount();
    render(<SurfaceHarness />);
    expect(screen.queryByLabelText('Graph canvas boundary')).not.toBeInTheDocument();
});
class GraphErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
    override state = { failed: false };
    static getDerivedStateFromError() {
        return { failed: true };
    }
    override render() {
        return this.state.failed ? (
            <p role="alert">Invalid compiled graph rejected</p>
        ) : (
            this.props.children
        );
    }
}
it('rejects unsupported JSON keys emitted through the typed SDK graph state boundary', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
        <GraphErrorBoundary>
            <ScenarioGraphDraftEditor value={graph()} onChange={vi.fn()} readOnly={false} />
        </GraphErrorBoundary>,
    );
    await screen.findByLabelText('Graph canvas boundary');
    const tree = current().tree;
    if (!tree) throw new Error('Missing graph');
    const node = tree.nodes.start;
    if (!node) throw new Error('Missing start node');
    act(() =>
        current().actions.setTree({
            ...tree,
            nodes: {
                ...tree.nodes,
                start: { ...node, render_hints: { ['__proto__']: 'unsupported' } },
            },
        }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid compiled graph rejected');
    error.mockRestore();
});

it('supports explicit surface view routing and dark appearance from a loaded real editor', async () => {
    const view = render(
        <ScenarioGraphDraftEditor value={graph()} onChange={vi.fn()} readOnly={false} />,
    );
    await screen.findByLabelText('Graph canvas boundary');
    view.unmount();
    render(<SurfaceHarness />);
    expect(screen.getByLabelText('Graph canvas boundary')).toHaveAttribute('data-color', 'dark');
    expect(screen.getByText('Metadata slot')).toBeInTheDocument();
});

it('accepts the public nullable compilation projection as a safe readonly empty JSON view', async () => {
    const view = render(
        <ScenarioGraphDraftEditor value={graph()} onChange={vi.fn()} readOnly={false} />,
    );
    await screen.findByLabelText('Graph canvas boundary');
    view.unmount();
    render(<SurfaceHarness uncompiled />);
    expect(await screen.findByLabelText('JSON editor')).toHaveValue('{}');
    expect(screen.getByLabelText('JSON editor')).toBeDisabled();
});
