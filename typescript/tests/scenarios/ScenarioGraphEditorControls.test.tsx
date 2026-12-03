vi.mock('@signalsafe/content-editor-react/MarkdownEditor', () => ({
    MarkdownEditor: ({
        label,
        markdown,
        disabled,
        onChange,
    }: {
        label: string;
        markdown: string;
        disabled?: boolean;
        onChange: (value: string) => void;
    }) => (
        <textarea
            aria-label={label}
            value={markdown}
            disabled={disabled}
            onChange={(event) => onChange(event.target.value)}
        />
    ),
}));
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
import { LearningAppearanceContext } from '../../src/authoring/LearningAppearance.js';
import { ScenarioGraphDraftEditor } from '../../src/scenarios/ScenarioGraphDraftEditor.js';
import { ScenarioGraphEditorSurface } from '../../src/scenarios/ScenarioGraphEditorSurface.js';
import { parseScenarioGraph } from '@signalsafe/learning-core/content/scenarioGraph';
import { scenarioBody } from '../authoring/staffScenarioFixture.js';
const capture = vi.hoisted(
    (): {
        adapter: TreeSpecEditorAdapter | undefined;
        editor: UseTreeSpecEditorResult | undefined;
        sourceChange: ((value: string) => void) | undefined;
        nodes: ComponentProps<typeof import('@signalsafe/tree-spec-editor').NodesPanel> | undefined;
    } => ({ adapter: undefined, editor: undefined, nodes: undefined, sourceChange: undefined }),
);
vi.mock('@signalsafe/content-editor-react/JsonTextEditor', async (original) => {
    const actual =
        await original<typeof import('@signalsafe/content-editor-react/JsonTextEditor')>();
    return {
        ...actual,
        default: (props: ComponentProps<typeof actual.default>) => {
            capture.sourceChange = props.onChange;
            return <actual.default {...props} />;
        },
    };
});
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
vi.mock('@signalsafe/tree-spec-editor', async (original) => {
    const actual = await original<typeof import('@signalsafe/tree-spec-editor')>();
    return {
        ...actual,
        NodesPanel: (props: ComponentProps<typeof actual.NodesPanel>) => {
            capture.nodes = props;
            return <actual.NodesPanel {...props} />;
        },
        default: (props: ComponentProps<typeof TreeSpecGraphEditor>) => (
            <section aria-label="Graph canvas boundary" data-color={props.colorMode}>
                {Object.values(props.tree.nodes).map((node) => (
                    <div key={node.id}>{props.renderNodeDisplay?.(node)}</div>
                ))}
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
    };
});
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
    fireEvent.click(screen.getAllByTitle('start')[0]!);
    fireEvent.change(screen.getByRole('textbox', { name: 'Display' }), {
        target: { value: 'Retained edit' },
    });
    await waitFor(() => expect(changed).toHaveBeenCalled());
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() =>
        expect(screen.getByRole('textbox', { name: 'Display' })).toHaveValue('Verify this sender'),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Redo' }));
    await waitFor(() =>
        expect(screen.getByRole('textbox', { name: 'Display' })).toHaveValue('Retained edit'),
    );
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
    fireEvent.click(screen.getAllByTitle('start')[0]!);
    expect(screen.getByLabelText('Background')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'verify' }));
    fireEvent.click(screen.getByRole('button', { name: 'Select canvas choice' }));
    await waitFor(() => expect(current().focusChoiceId).toBe('verify'));
    fireEvent.click(screen.getByRole('button', { name: 'Select canvas edge' }));
    await waitFor(() => expect(current().selectedEdge).not.toBeNull());
    fireEvent.click(
        screen.getAllByRole('button', { name: 'start' })[0] ?? screen.getAllByTitle('start')[0]!,
    );
    expect(current().focusNodeId).toBe('start');
    fireEvent.click(screen.getByRole('tab', { name: 'Source' }));
    expect(screen.getByLabelText('Scenario JSON')).toHaveAttribute('readonly');
    const beforeSource = current().tree;
    act(() => capture.sourceChange?.('{\"nodes\":{}}'));
    expect(current().tree).toBe(beforeSource);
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
function SurfaceHarness({
    uncompiled = false,
    published = false,
}: {
    uncompiled?: boolean;
    published?: boolean;
}) {
    const retained = capture.editor;
    const editor =
        retained === undefined
            ? undefined
            : uncompiled
              ? { ...retained, compiledTreeSpec: null }
              : retained;
    return editor ? (
        <ScenarioGraphEditorSurface
            editor={{ ...editor, isPublished: published }}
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
    fireEvent.click(screen.getByRole('tab', { name: 'Source' }));
    expect(await screen.findByLabelText('Scenario JSON')).toHaveValue('{}');
    expect(screen.getByLabelText('Scenario JSON')).toHaveAttribute('readonly');
});
it('renames node and choice keys while preserving selection, links and display text', async () => {
    const value = graph();
    const first = value.nodes.start;
    if (!first) throw new Error('Missing fixture');
    first.choices = [...(first.choices ?? []), { id: 'respond', label: 'Respond' }];
    render(<ScenarioGraphDraftEditor value={value} onChange={vi.fn()} readOnly={false} />);
    await screen.findByLabelText('Graph canvas boundary');
    fireEvent.click(screen.getAllByTitle('start')[0]!);
    fireEvent.keyDown(screen.getByRole('button', { name: 'Reorder choice verify' }), {
        key: 'ArrowDown',
    });
    await waitFor(() => expect(current().tree?.nodes.start?.choices[1]?.id).toBe('verify'));
    fireEvent.keyDown(screen.getByRole('button', { name: 'Reorder choice verify' }), {
        key: 'ArrowUp',
    });
    fireEvent.click(screen.getAllByTitle('start')[0]!);
    fireEvent.blur(screen.getByLabelText('Node key'));
    fireEvent.change(screen.getByLabelText('Node key'), { target: { value: 'request' } });
    fireEvent.click(screen.getAllByTitle('start')[0]!);
    fireEvent.blur(screen.getByLabelText('Node key'));
    await waitFor(() => expect(current().focusNodeId).toBe('request'));
    expect(current().tree?.start_node).toBe('request');
    fireEvent.click(screen.getByRole('button', { name: 'verify' }));
    fireEvent.blur(screen.getByLabelText('Choice key'));
    fireEvent.change(screen.getByLabelText('Choice key'), { target: { value: 'confirm' } });
    await act(async () => screen.getByLabelText('Choice key').focus());
    fireEvent.keyDown(screen.getByLabelText('Choice key'), { key: 'Enter' });
    await waitFor(() => expect(current().focusChoiceId).toBe('confirm'));
    expect(screen.getByRole('button', { name: 'confirm' })).toBeVisible();
    expect(screen.getByText('request:confirm')).toBeVisible();
    expect(current().tree?.transitions[0]).toMatchObject({
        fromNodeId: 'request',
        fromChoiceId: 'confirm',
    });
    fireEvent.change(screen.getByLabelText('Label'), { target: { value: '**Confirm**' } });
    await waitFor(() =>
        expect(current().tree?.nodes.request?.choices[0]?.label).toBe('**Confirm**'),
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Settings' }));
    fireEvent.click(screen.getByLabelText('Mini-map'));
    expect(current().showMiniMap).toBe(false);
    fireEvent.change(screen.getByLabelText('Scenario default edge type'), {
        target: { value: 'straight' },
    });
    await waitFor(() =>
        expect(current().tree?._meta).toMatchObject({
            graph_editor: { default_edge_type: 'straight' },
        }),
    );
});

it('ignores reorder requests whose source choice has disappeared', async () => {
    render(<ScenarioGraphDraftEditor value={graph()} onChange={vi.fn()} readOnly={false} />);
    await screen.findByLabelText('Graph canvas boundary');
    const before = current().tree;
    act(() => {
        capture.nodes?.onReorderChoice?.('missing', 'verify', 0);
        capture.nodes?.onReorderChoice?.('start', 'missing', 0);
    });
    expect(current().tree).toBe(before);
});

it('preserves edge selection while renaming its parent and ignores unavailable edge defaults', async () => {
    render(<ScenarioGraphDraftEditor value={graph()} onChange={vi.fn()} readOnly={false} />);
    await screen.findByLabelText('Graph canvas boundary');
    fireEvent.click(screen.getByRole('button', { name: 'Select canvas edge' }));
    act(() => current().actions.setFocusChoiceId(null));
    fireEvent.change(screen.getByLabelText('Node key'), { target: { value: 'edgeParent' } });
    fireEvent.blur(screen.getByLabelText('Node key'));
    await waitFor(() => expect(current().focusNodeId).toBe('edgeParent'));
    expect(current().selection.kind).toBe('edge');
    fireEvent.click(screen.getByRole('tab', { name: 'Settings' }));
    const input = screen.getByLabelText('Scenario default edge type');
    input.append(new Option('Default', 'default'));
    const before = current().tree;
    fireEvent.change(input, { target: { value: 'default' } });
    fireEvent.change(input, { target: { value: 'invalid' } });
    expect(current().tree).toBe(before);
});
it('shows published status with host Site appearance controls', async () => {
    const view = render(
        <ScenarioGraphDraftEditor value={graph()} onChange={vi.fn()} readOnly={false} />,
    );
    await screen.findByLabelText('Graph canvas boundary');
    view.unmount();
    render(
        <LearningAppearanceContext.Provider
            value={{
                colorScheme: 'dark',
                editorTheme: {
                    themes: ['sandstone'],
                    theme: 'sandstone',
                    mode: 'dark',
                    onThemeChange: vi.fn(),
                    onModeChange: vi.fn(),
                },
            }}
        >
            <SurfaceHarness published />
        </LearningAppearanceContext.Provider>,
    );
    expect(screen.getByText('Published')).toBeVisible();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Layout' })));
    expect(screen.getByText('Site')).toBeVisible();
});
it('retains multiple responses and newly added display nodes through the actual draft validator', async () => {
    const changed = vi.fn();
    render(<ScenarioGraphDraftEditor value={graph()} onChange={changed} readOnly={false} />);
    await screen.findByLabelText('Graph canvas boundary');
    fireEvent.click(screen.getAllByTitle('start')[0]!);
    fireEvent.change(screen.getByLabelText('Response type'), { target: { value: 'multiple' } });
    await waitFor(() =>
        expect(changed).toHaveBeenCalledWith(expect.objectContaining({ wire_version: 2 })),
    );
    expect(screen.getByRole('combobox', { name: 'Answer options' })).toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Templates' })));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Add node' }));
    await waitFor(() =>
        expect(changed).toHaveBeenCalledWith(expect.objectContaining({ wire_version: 3 })),
    );
    expect(screen.getByLabelText('Type')).toHaveValue('node');
    fireEvent.change(screen.getByLabelText('Next node'), { target: { value: 'start' } });
    const nextId = current().selectedNode?.id;
    if (!nextId) throw new Error('Missing display node');
    expect(current().tree?.nodes[nextId]?.next).toBe('start');
});

it('edits a choice classification independently of its destination and ignores an invalid selection', async () => {
    render(<ScenarioGraphDraftEditor value={graph()} onChange={vi.fn()} readOnly={false} />);
    await screen.findByLabelText('Graph canvas boundary');
    fireEvent.click(screen.getByRole('button', { name: 'Select canvas choice' }));
    const field = screen.getByLabelText('Outcome classification');
    fireEvent.change(field, { target: { value: 'at_risk' } });
    expect(current().tree?._meta).toMatchObject({
        scenario_assessment: {
            choice_outcomes: [{ nodeId: 'start', choiceId: 'verify', outcome: 'at_risk' }],
        },
    });
    const before = current().tree;
    fireEvent.change(field, { target: { value: '' } });
    expect(current().tree).toBe(before);
    if (!before) throw new Error('Missing graph');
    act(() => current().actions.setTree({ ...before, _meta: {}, transitions: [] }));
    expect(screen.getByLabelText('Outcome classification')).toHaveValue('');
});
