import { useRef, type ReactNode } from 'react';
import { ScenarioGraphTabs } from './ScenarioGraphTabs.js';
import ButtonModule from '#bootstrap/Button';
import ButtonGroupModule from '#bootstrap/ButtonGroup';
import ColModule from '#bootstrap/Col';
import RowModule from '#bootstrap/Row';
const Button = ButtonModule.default ?? ButtonModule;
const ButtonGroup = ButtonGroupModule.default ?? ButtonGroupModule;
const Col = ColModule.default ?? ColModule;
const Row = RowModule.default ?? RowModule;
import TreeSpecGraphEditor, {
    EdgesPanel,
    GraphEditorInfoPanel,
    InspectorPanel,
    IssuesPanel,
    NodesPanel,
    ToolbarPanel,
    type ToolbarPanelProps,
} from '@signalsafe/tree-spec-editor';
import type {
    UseTreeSpecEditorResult,
    GraphEditorVersionInfo,
} from '@signalsafe/tree-spec-editor-react';
import { GRAPH_SELECTION_KIND, resolveDefaultEdgeType } from '@signalsafe/tree-spec-editor-core';
import JsonEditor, { type JsonEditorHandle } from '@signalsafe/content-editor-react/JsonViewer';
import NodeAppearanceFields from './NodeAppearanceFields.js';
import NodePromptFields from './NodePromptFields.js';

/** Shared full editor surface. Hosts own loading, persistence, publication, and routing. */
export function ScenarioGraphEditorSurface({
    editor,
    toolbarItems,
    effectiveReadOnly,
    versionInfo,
    colorScheme = 'light',
    properties,
    view,
    onViewChange,
}: Readonly<{
    properties?: ReactNode;
    view?: 'properties' | 'canvas' | 'markup';
    onViewChange?: (view: 'properties' | 'canvas' | 'markup') => void;
    editor: UseTreeSpecEditorResult;
    toolbarItems: ToolbarPanelProps['items'];
    effectiveReadOnly: boolean;
    versionInfo?: GraphEditorVersionInfo;
    colorScheme?: string;
}>) {
    const jsonEditorRef = useRef<JsonEditorHandle>(null);
    const info = versionInfo ?? editor.versionInfo;
    const inspectorNode = editor.inspectorNode;
    if (editor.tree === null) return null;
    return (
        <div
            className={`graph-editor-root${effectiveReadOnly ? ' graph-editor-root--read-only' : ''}`}
        >
            <div className="mb-3">
                <ToolbarPanel items={toolbarItems} />
            </div>

            <Row className="g-3">
                <Col xs={12} xl={3}>
                    <GraphEditorInfoPanel
                        title="Properties"
                        scenarioId={info?.scenarioId ?? '—'}
                        versionId={info?.versionId ?? '—'}
                        name={info?.name ?? '—'}
                        createdAt={info?.createdAt ?? null}
                        updatedAt={info?.updatedAt ?? null}
                        isPublished={editor.isPublished}
                        autosaveStatus={editor.autosaveStatus}
                        lastValidatedAt={editor.lastValidatedAt}
                        defaultEdgeType={resolveDefaultEdgeType(editor.tree._meta)}
                        {...(effectiveReadOnly
                            ? {}
                            : { onUpdateDefaultEdgeType: editor.actions.setDefaultEdgeType })}
                    />
                    <IssuesPanel
                        issues={editor.issues}
                        tree={editor.tree}
                        selection={editor.selection}
                        focusChoiceId={editor.focusChoiceId}
                        lastValidatedAt={editor.lastValidatedAt}
                        issueSearch={editor.issueSearch}
                        onIssueSearchChange={editor.actions.setIssueSearch}
                        onSelectIssue={editor.actions.selectIssue}
                        showValidationSummaryInHeader={false}
                    />
                    <NodesPanel
                        tree={editor.tree}
                        nodeSearch={editor.nodeSearch}
                        selection={editor.selection}
                        focusNodeId={editor.focusNodeId}
                        showMiniMap={editor.showMiniMap}
                        isPublished={effectiveReadOnly}
                        onNodeSearchChange={editor.actions.setNodeSearch}
                        onNodeSelect={(nodeId: string) => {
                            editor.actions.setSelection({
                                kind: GRAPH_SELECTION_KIND.NODE,
                                id: nodeId,
                            });
                            editor.actions.setFocusNodeId(nodeId);
                        }}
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
                </Col>

                <Col xs={12} xl={6}>
                    <ScenarioGraphTabs
                        properties={properties}
                        {...(view === undefined ? {} : { view: view })}
                        {...(onViewChange === undefined ? {} : { onViewChange: onViewChange })}
                        canvas={
                            <TreeSpecGraphEditor
                                tree={editor.tree}
                                onChange={editor.actions.setTree}
                                issues={editor.issues}
                                selected={editor.selection}
                                onSelect={editor.actions.setSelection}
                                onChoiceSelect={editor.actions.selectChoice}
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
                                className="h-70vh border-0 rounded-0 shadow-none"
                            />
                        }
                        json={
                            <div className="h-70vh d-flex flex-column min-h-0">
                                <JsonEditor
                                    ref={jsonEditorRef}
                                    value={editor.compiledTreeSpec ?? {}}
                                    className="flex-grow-1"
                                />
                            </div>
                        }
                        jsonActions={
                            <ButtonGroup size="sm" className="flex-shrink-0">
                                <Button
                                    type="button"
                                    variant="outline-secondary"
                                    aria-label="Expand all"
                                    title="Expand all"
                                    onClick={() => jsonEditorRef.current?.expandAll()}
                                >
                                    <i className="bi bi-arrows-expand" aria-hidden />
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline-secondary"
                                    aria-label="Collapse all"
                                    title="Collapse all"
                                    onClick={() => jsonEditorRef.current?.collapseAll()}
                                >
                                    <i className="bi bi-arrows-collapse" aria-hidden />
                                </Button>
                            </ButtonGroup>
                        }
                    />
                </Col>

                <Col xs={12} xl={3}>
                    <div className="border-0 p-0 m-0">
                        {inspectorNode ? (
                            <InspectorPanel
                                tree={editor.tree}
                                selectedNode={inspectorNode}
                                focusChoiceId={editor.focusChoiceId}
                                isPublished={effectiveReadOnly}
                                onUpdateSelectedNode={editor.actions.updateSelectedNode}
                                onAddChoice={editor.actions.addChoice}
                                onSetChoiceType={editor.actions.setChoiceType}
                                onDeleteChoice={editor.actions.deleteChoice}
                                onMoveChoice={editor.actions.moveChoice}
                                onSetChoiceTarget={editor.actions.setChoiceTarget}
                                onSetChoiceOutcome={editor.actions.setChoiceOutcome}
                                onDeleteSelectedNode={editor.actions.deleteSelectedNode}
                                renderPromptField={(context) => (
                                    <NodePromptFields context={context} />
                                )}
                                collapsibleChoices
                                onFocusChoice={(choiceId) => {
                                    editor.actions.selectChoice(inspectorNode.id, choiceId);
                                }}
                            />
                        ) : null}
                        {editor.selectedNode || editor.selectedEdge ? (
                            <EdgesPanel
                                title={
                                    editor.selectedEdge || editor.focusChoiceId
                                        ? 'Edges'
                                        : 'Appearance'
                                }
                                tree={editor.tree}
                                selectedNode={editor.selectedNode}
                                selectedEdge={editor.selectedEdge}
                                focusChoiceId={editor.focusChoiceId}
                                isPublished={effectiveReadOnly}
                                onUpdateSelectedNode={editor.actions.updateSelectedNode}
                                onUpdateChoiceEdgeHints={editor.actions.updateChoiceEdgeHints}
                                onNodeSelect={(nodeId) => {
                                    editor.actions.setSelection({
                                        kind: GRAPH_SELECTION_KIND.NODE,
                                        id: nodeId,
                                    });
                                    editor.actions.setFocusNodeId(nodeId);
                                }}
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
                </Col>
            </Row>
        </div>
    );
}
