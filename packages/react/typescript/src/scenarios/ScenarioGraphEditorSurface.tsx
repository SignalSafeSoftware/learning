import { parseTreeSpecWire } from '@signalsafe/tree-spec';
import { scenarioAuthoringIssues } from './scenarioPreviewSession.js';
import { ScenarioOutcomeSettings } from './ScenarioOutcomeSettings.js';
import { scenarioOutcomes, assessmentOutcome } from './scenarioOutcomeCatalog.js';
import { scenarioOutcomeAppearance } from './scenarioOutcomeAppearance.js';
import type { OutcomeValues } from '@signalsafe/learning-core/contracts/authoring/types';
import { ScenarioChoiceFeedback } from './ScenarioChoiceFeedback.js';
import { scenarioChoiceOutcome, setScenarioChoiceOutcome } from './scenarioChoiceOutcomes.js';
import { useState, type ReactNode } from 'react';
import { ScenarioGraphTabs } from './ScenarioGraphTabs.js';
import { EditorCommandBar } from '@signalsafe/content-editor-react/EditorCommandBar';
import { EditorSidebarLayout } from '@signalsafe/content-editor-react/EditorSidebarLayout';
import { EditorStatusBar } from '@signalsafe/content-editor-react/EditorStatusBar';
import JsonTextEditor from '@signalsafe/content-editor-react/JsonTextEditor';
import { MarkdownEditor } from '@signalsafe/content-editor-react/MarkdownEditor';
import { MarkdownContent } from '@signalsafe/content-editor-react/MarkdownContent';
import { ScenarioNodeTypeFields } from './ScenarioNodeTypeFields.js';
import { ScenarioLayoutActions, ScenarioToolbarActions } from './ScenarioToolbarActions.js';
import { useLearningAppearance } from '../authoring/LearningAppearance.js';
import FormModule from '#bootstrap/Form';
const Form = FormModule.default ?? FormModule;
import TreeSpecGraphEditor, {
    EdgesPanel,
    InspectorPanel,
    IssuesPanel,
    NodesPanel,
    type ToolbarPanelProps,
    type InspectorNodeRenderContext,
} from '@signalsafe/tree-spec-editor';
import type {
    UseTreeSpecEditorResult,
    GraphEditorVersionInfo,
} from '@signalsafe/tree-spec-editor-react';
import {
    EDITOR_EDGE_TYPE_OPTIONS,
    GRAPH_SELECTION_KIND,
    resolveDefaultEdgeType,
} from '@signalsafe/tree-spec-editor-core';
import NodeAppearanceFields from './NodeAppearanceFields.js';
import { ScenarioMatchedOptions } from './ScenarioMatchedOptions.js';
import { ScenarioAnswerOptions } from './ScenarioAnswerOptions.js';
import { ScenarioKeyField } from './ScenarioKeyField.js';
import { renameScenarioChoice } from './renameScenarioChoice.js';
import { renameScenarioNode } from './renameScenarioNode.js';
import NodePromptFields from './NodePromptFields.js';

function graphSelectionPath(
    editor: UseTreeSpecEditorResult,
    info: GraphEditorVersionInfo | null | undefined,
): string {
    const inspectorNode = editor.inspectorNode;
    const selectedChoiceId = editor.selectedEdge?.fromChoiceId ?? editor.focusChoiceId;
    const choiceSuffix =
        selectedChoiceId && inspectorNode?.choices.some((choice) => choice.id === selectedChoiceId)
            ? `:${selectedChoiceId}`
            : '';
    return inspectorNode ? `${inspectorNode.id}${choiceSuffix}` : info?.name || 'Scenario';
}

function choiceCreationProps(editor: UseTreeSpecEditorResult) {
    return editor.selectedNode && editor.selectedNode.type !== 'node'
        ? { onAddChoice: editor.actions.addChoice }
        : {};
}

function edgePanelTitle(editor: UseTreeSpecEditorResult): string {
    return editor.selectedEdge || editor.focusChoiceId ? 'Edges' : 'Appearance';
}

function repositionChoice(
    editor: UseTreeSpecEditorResult,
    nodeId: string,
    choiceId: string,
    index: number,
) {
    const from = editor.tree?.nodes[nodeId]?.choices.findIndex((choice) => choice.id === choiceId);
    if (from === undefined || from < 0) return;
    // The shared operation accepts an insertion slot, not a final row index.
    editor.actions.repositionChoice(nodeId, choiceId, nodeId, index > from ? index + 1 : index);
}

function ScenarioSelectionStatus({
    editor,
    info,
    children,
}: Readonly<{
    editor: UseTreeSpecEditorResult;
    info: GraphEditorVersionInfo | null | undefined;
    children: ReactNode;
}>) {
    const inspectorNode = editor.inspectorNode;
    const selectionPath = graphSelectionPath(editor, info);
    return (
        <EditorStatusBar>
            <nav className="editor-selection-toolbar" aria-label="Scenario selection">
                <span className="graph-editor-status-label" title={selectionPath}>
                    {selectionPath}
                </span>
                {inspectorNode && inspectorNode.type !== 'node' ? (
                    <>
                        <span aria-hidden="true">·</span>
                        <span>
                            {inspectorNode.choices.length}{' '}
                            {inspectorNode.choices.length === 1 ? 'choice' : 'choices'}
                        </span>
                    </>
                ) : null}
                <span aria-hidden="true">·</span>
                <span className="text-muted">{editor.isPublished ? 'Published' : 'Draft'}</span>
            </nav>
            {children}
        </EditorStatusBar>
    );
}

function graphAuthoringIssues(editor: UseTreeSpecEditorResult) {
    const compiled = editor.compiledTreeSpec
        ? parseTreeSpecWire(editor.compiledTreeSpec).value
        : null;
    return [...editor.issues, ...(compiled ? scenarioAuthoringIssues(compiled) : [])];
}

/** Shared full editor surface. Hosts own loading, persistence, publication, and routing. */
export function ScenarioGraphEditorSurface({
    editor,
    toolbarItems,
    effectiveReadOnly,
    versionInfo,
    colorScheme = 'light',
    availableOutcomes,
    properties,
    toolbarActions,
    previewAction,
    view,
    onViewChange,
    renderExtraNodeFields,
}: Readonly<{
    availableOutcomes?: readonly OutcomeValues[] | undefined;
    properties?: ReactNode;
    renderExtraNodeFields?: ((context: InspectorNodeRenderContext) => ReactNode) | undefined;
    toolbarActions?: ReactNode;
    previewAction?: ReactNode;
    view?: 'properties' | 'canvas' | 'markup';
    onViewChange?: (view: 'properties' | 'canvas' | 'markup') => void;
    editor: UseTreeSpecEditorResult;
    toolbarItems: ToolbarPanelProps['items'];
    effectiveReadOnly: boolean;
    versionInfo?: GraphEditorVersionInfo;
    colorScheme?: string;
}>) {
    const [controls, setControls] = useState<HTMLSpanElement | null>(null);
    const { editorTheme, editorStatus } = useLearningAppearance();
    const info = versionInfo ?? editor.versionInfo;
    const inspectorNode = editor.inspectorNode;
    const issues = graphAuthoringIssues(editor);
    const navigateToNode = (nodeId: string) => {
        editor.actions.setSelection({ kind: GRAPH_SELECTION_KIND.NODE, id: nodeId });
        editor.actions.setFocusNodeId(nodeId);
        editor.actions.setFocusChoiceId(null);
    };
    const extraNodeFields = renderExtraNodeFields === undefined ? {} : { renderExtraNodeFields };
    if (editor.tree === null) return null;
    return (
        <div
            className={`content-editor-shell graph-editor-workspace graph-editor-root${effectiveReadOnly ? ' graph-editor-root--read-only' : ''}`}
        >
            <EditorCommandBar
                title={info?.name || 'Scenario editor'}
                label="Scenario editor actions"
            >
                <span ref={setControls} />
                {previewAction}
                <ScenarioToolbarActions items={toolbarItems} workflow={toolbarActions} />
            </EditorCommandBar>
            <EditorSidebarLayout
                className="content-editor-columns graph-editor-workspace-columns"
                controlsTarget={controls}
                layoutActions={<ScenarioLayoutActions items={toolbarItems} />}
                {...(editorTheme === undefined ? {} : { siteTheme: editorTheme })}
            >
                <aside className="graph-editor-workspace-sidebar" aria-label="Scenario outline">
                    <NodesPanel
                        tipText=""
                        showMiniMapControl={false}
                        showChoiceCount={false}
                        onDeleteChoice={editor.actions.deleteChoice}
                        onDuplicateNode={editor.actions.duplicateNodeById}
                        onReorderChoice={(nodeId, choiceId, index) =>
                            repositionChoice(editor, nodeId, choiceId, index)
                        }
                        nestedChoices
                        focusChoiceId={editor.focusChoiceId}
                        onChoiceSelect={editor.actions.selectChoice}
                        {...choiceCreationProps(editor)}
                        tree={editor.tree}
                        nodeSearch={editor.nodeSearch}
                        selection={editor.selection}
                        focusNodeId={editor.focusNodeId}
                        showMiniMap={editor.showMiniMap}
                        isPublished={effectiveReadOnly}
                        onNodeSearchChange={editor.actions.setNodeSearch}
                        onNodeSelect={navigateToNode}
                        onShowMiniMapChange={editor.actions.setShowMiniMap}
                        {...(effectiveReadOnly
                            ? {}
                            : {
                                  onAddNode: () => {
                                      editor.actions.addNodeOfType('prompt');
                                  },
                              })}
                        onDeleteNode={(nodeId) => {
                            editor.actions.deleteNodeById(nodeId);
                        }}
                    />
                    <IssuesPanel
                        issues={issues}
                        tree={editor.tree}
                        selection={editor.selection}
                        focusChoiceId={editor.focusChoiceId}
                        lastValidatedAt={editor.lastValidatedAt}
                        issueSearch={editor.issueSearch}
                        onIssueSearchChange={editor.actions.setIssueSearch}
                        onSelectIssue={editor.actions.selectIssue}
                        showValidationSummaryInHeader={false}
                    />
                </aside>

                <section
                    className="graph-editor-workspace-center"
                    aria-label="Scenario canvas and settings"
                >
                    <ScenarioGraphTabs
                        properties={
                            <>
                                {properties}
                                <ScenarioOutcomeSettings
                                    tree={editor.tree}
                                    available={availableOutcomes}
                                    onChange={editor.actions.setTree}
                                    readOnly={effectiveReadOnly}
                                />
                                <div className="mb-3">
                                    <Form.Check
                                        id="scenario-show-mini-map"
                                        label="Mini-map"
                                        checked={editor.showMiniMap}
                                        onChange={(event) =>
                                            editor.actions.setShowMiniMap(event.target.checked)
                                        }
                                    />
                                </div>
                                <div className="mb-3">
                                    <label
                                        htmlFor="scenario-default-edge-type"
                                        className="form-label"
                                    >
                                        Scenario default edge type
                                    </label>
                                    <Form.Select
                                        id="scenario-default-edge-type"
                                        value={resolveDefaultEdgeType(editor.tree._meta)}
                                        disabled={effectiveReadOnly}
                                        onChange={(event) => {
                                            const option = EDITOR_EDGE_TYPE_OPTIONS.find(
                                                (option) => option.value === event.target.value,
                                            );
                                            if (option?.value && option.value !== 'default')
                                                editor.actions.setDefaultEdgeType(option.value);
                                        }}
                                    >
                                        {EDITOR_EDGE_TYPE_OPTIONS.filter(
                                            (option) => option.value !== 'default',
                                        ).map((option) => (
                                            <option key={option.value} value={option.value}>
                                                {option.label}
                                            </option>
                                        ))}
                                    </Form.Select>
                                    <div className="form-text">
                                        Used when a choice edge type is set to Default.
                                    </div>
                                </div>
                            </>
                        }
                        {...(view === undefined ? {} : { view: view })}
                        {...(onViewChange === undefined ? {} : { onViewChange: onViewChange })}
                        canvas={
                            <TreeSpecGraphEditor
                                renderNodeDisplay={(node) => (
                                    <MarkdownContent>{node.prompt}</MarkdownContent>
                                )}
                                tree={editor.tree}
                                onChange={editor.actions.setTree}
                                issues={issues}
                                selected={editor.selection}
                                onSelect={editor.actions.setSelection}
                                onChoiceSelect={editor.actions.selectChoice}
                                onNodeNavigate={navigateToNode}
                                outcomeAppearance={scenarioOutcomeAppearance(editor.tree._meta)}
                                getChoiceOutcome={(nodeId, choiceId) =>
                                    scenarioChoiceOutcome(editor.tree?._meta, nodeId, choiceId)
                                }
                                onRepositionChoice={editor.actions.repositionChoice}
                                focusNodeId={editor.focusNodeId}
                                focusChoiceId={editor.focusChoiceId}
                                showMiniMap={editor.showMiniMap}
                                fitViewNonce={editor.fitViewNonce}
                                readOnly={effectiveReadOnly}
                                onDuplicateNode={editor.actions.duplicateNodeById}
                                onDeleteNode={editor.actions.deleteNodeById}
                                onAutoLayout={editor.actions.autoLayout}
                                colorMode={colorScheme === 'dark' ? 'dark' : 'light'}
                                className="graph-editor-workspace-canvas"
                            />
                        }
                        json={
                            <JsonTextEditor
                                readOnly
                                ariaLabel="Scenario JSON"
                                value={JSON.stringify(editor.compiledTreeSpec ?? {}, null, 2)}
                                onChange={() => {}}
                            />
                        }
                    />
                </section>

                <aside className="graph-editor-workspace-inspector" aria-label="Scenario inspector">
                    <div className="border-0 p-0 m-0">
                        {inspectorNode ? (
                            <InspectorPanel
                                {...extraNodeFields}
                                hideOutcomeField
                                renderExtraChoiceFields={(context) => {
                                    const { tree, node, choice, transition, isPublished } = context;
                                    return (
                                        <>
                                            <div className="graph-editor-field">
                                                <label
                                                    className="graph-editor-field__label"
                                                    htmlFor={`classification-${node.id}-${choice.id}`}
                                                >
                                                    Outcome classification
                                                </label>
                                                <select
                                                    id={`classification-${node.id}-${choice.id}`}
                                                    className="graph-editor-select"
                                                    disabled={isPublished}
                                                    value={
                                                        scenarioChoiceOutcome(
                                                            tree._meta,
                                                            node.id,
                                                            choice.id,
                                                        ) ??
                                                        transition?.outcome ??
                                                        ''
                                                    }
                                                    onChange={(event) => {
                                                        const outcome = event.target.value;
                                                        if (assessmentOutcome(tree._meta, outcome))
                                                            editor.actions.setTree(
                                                                setScenarioChoiceOutcome(
                                                                    tree,
                                                                    node.id,
                                                                    choice.id,
                                                                    outcome,
                                                                ),
                                                            );
                                                    }}
                                                >
                                                    <option value="" disabled>
                                                        Select classification
                                                    </option>
                                                    {scenarioOutcomes(tree._meta)
                                                        .filter((row) =>
                                                            assessmentOutcome(tree._meta, row.key),
                                                        )
                                                        .map((outcome) => (
                                                            <option
                                                                key={outcome.key}
                                                                value={outcome.key}
                                                            >
                                                                {outcome.name}
                                                            </option>
                                                        ))}
                                                </select>
                                            </div>
                                            <ScenarioChoiceFeedback
                                                context={context}
                                                onChange={editor.actions.setTree}
                                            />
                                        </>
                                    );
                                }}
                                selectionInspector
                                title="Node properties"
                                tree={editor.tree}
                                selectedNode={inspectorNode}
                                focusChoiceId={editor.focusChoiceId}
                                isPublished={effectiveReadOnly}
                                onUpdateSelectedNode={editor.actions.updateSelectedNode}
                                onAddChoice={editor.actions.addChoice}
                                onDeleteChoice={editor.actions.deleteChoice}
                                onSetChoiceType={editor.actions.setChoiceType}
                                onMoveChoice={editor.actions.moveChoice}
                                onSetChoiceTarget={editor.actions.setChoiceTarget}
                                onSetChoiceOutcome={editor.actions.setChoiceOutcome}
                                renderChoiceKey={({ tree, node, choice, isPublished }) => (
                                    <ScenarioKeyField
                                        key={`${node.id}:${choice.id}`}
                                        label="Choice key"
                                        currentKey={choice.id}
                                        disabled={isPublished}
                                        onRename={(value) => {
                                            const next = renameScenarioChoice(
                                                tree,
                                                node.id,
                                                choice.id,
                                                value,
                                            );
                                            if (next === tree) return;
                                            editor.actions.setTree(next);
                                            editor.actions.selectChoice(node.id, value.trim());
                                        }}
                                    />
                                )}
                                renderChoiceLabel={({
                                    node,
                                    choice,
                                    isPublished,
                                    onUpdateNode,
                                }) => (
                                    <MarkdownEditor
                                        key={`label:${node.id}:${choice.id}`}
                                        label="Label"
                                        showLinkControl={false}
                                        minimal
                                        markdown={choice.label}
                                        disabled={isPublished}
                                        onChange={(label) =>
                                            onUpdateNode({
                                                choices: node.choices.map((item) =>
                                                    item.id === choice.id
                                                        ? { ...item, label }
                                                        : item,
                                                ),
                                            })
                                        }
                                    />
                                )}
                                renderPromptField={(context) => (
                                    <>
                                        <ScenarioKeyField
                                            key={context.node.id}
                                            label="Node key"
                                            currentKey={context.node.id}
                                            disabled={effectiveReadOnly}
                                            onRename={(key) => {
                                                const next = renameScenarioNode(
                                                    context.tree,
                                                    context.node.id,
                                                    key,
                                                );
                                                if (next === context.tree) return;
                                                editor.actions.setTree(next);
                                                if (
                                                    editor.selection.kind ===
                                                    GRAPH_SELECTION_KIND.NODE
                                                ) {
                                                    editor.actions.setSelection({
                                                        kind: GRAPH_SELECTION_KIND.NODE,
                                                        id: key.trim(),
                                                    });
                                                }
                                                editor.actions.setFocusNodeId(key.trim());
                                            }}
                                        />
                                        <NodePromptFields context={context} />
                                    </>
                                )}
                                renderAnswerOptions={(context) => (
                                    <ScenarioAnswerOptions
                                        key={context.node.id}
                                        context={context}
                                    />
                                )}
                                hideResponseFields={inspectorNode.type === 'node'}
                                renderTypeField={(context) => (
                                    <ScenarioNodeTypeFields context={context} />
                                )}
                                typeHelperText=""
                                renderChoiceMatch={(context) => (
                                    <ScenarioMatchedOptions
                                        key={`match:${context.node.id}:${context.choice.id}`}
                                        context={context}
                                    />
                                )}
                                collapsibleChoices
                                onFocusChoice={(choiceId) => {
                                    editor.actions.selectChoice(inspectorNode.id, choiceId);
                                }}
                            />
                        ) : null}
                        {editor.selectedNode || editor.selectedEdge ? (
                            <EdgesPanel
                                title={edgePanelTitle(editor)}
                                tree={editor.tree}
                                selectedNode={editor.selectedNode}
                                selectedEdge={editor.selectedEdge}
                                focusChoiceId={editor.focusChoiceId}
                                isPublished={effectiveReadOnly}
                                onUpdateSelectedNode={editor.actions.updateSelectedNode}
                                onUpdateChoiceEdgeHints={editor.actions.updateChoiceEdgeHints}
                                onNodeSelect={navigateToNode}
                                renderAppearanceFields={({ node, isPublished, onUpdateNode }) => (
                                    <NodeAppearanceFields
                                        node={node}
                                        isPublished={isPublished}
                                        onUpdateNode={onUpdateNode}
                                    />
                                )}
                            />
                        ) : null}
                    </div>
                </aside>
                <ScenarioSelectionStatus editor={editor} info={info}>
                    {editorStatus}
                </ScenarioSelectionStatus>
            </EditorSidebarLayout>
        </div>
    );
}
