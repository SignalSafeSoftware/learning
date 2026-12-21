import type { InspectorNodeRenderContext } from '@signalsafe/tree-spec-editor';
import { scenarioOutcomeAppearance } from './scenarioOutcomeAppearance.js';
import { scenarioChoiceOutcome } from './scenarioChoiceOutcomes.js';
import type { OutcomeValues } from '@signalsafe/learning-core/contracts/authoring/types';
import { EditorCommandBar } from '@signalsafe/content-editor-react/EditorCommandBar';
import { EditorSidebarLayout } from '@signalsafe/content-editor-react/EditorSidebarLayout';
import { EditorStatusBar } from '@signalsafe/content-editor-react/EditorStatusBar';
import { useLearningAppearance } from '../authoring/LearningAppearance.js';
import type { ReactNode } from 'react';
import { ScenarioGraphTabs } from './ScenarioGraphTabs.js';
/** The maintained package owns graph editing; hosts own draft persistence and publication. */
import type { GraphEditorVersionInfo } from '@signalsafe/tree-spec-editor-react';
import { useMemo } from 'react';
import TreeSpecGraphEditor from '@signalsafe/tree-spec-editor';
import { decompileTreeSpec, type TreeSpecWire } from '@signalsafe/tree-spec';
import { ScenarioGraphDraftEditor } from './ScenarioGraphDraftEditor.js';
import {
    parseScenarioGraph,
    parseScenarioDraftGraph,
} from '@signalsafe/learning-core/content/scenarioGraph';

// The SDK requires a callback even for its read-only canvas.
const ignoreReadOnlyGraphChange = () => undefined;

type ScenarioGraphView = 'properties' | 'canvas' | 'markup';
function graphViewOptions(
    view: ScenarioGraphView | undefined,
    onViewChange: ((view: ScenarioGraphView) => void) | undefined,
) {
    return {
        ...(view === undefined ? {} : { view }),
        ...(onViewChange === undefined ? {} : { onViewChange }),
    };
}

export function PortableScenarioGraph({
    value,
    onChange,
    readOnly = false,
    info,
    onSaveDraft,
    availableOutcomes,
    properties,
    toolbarActions,
    view,
    onViewChange,
    renderExtraNodeFields,
    recoveryJson,
}: Readonly<{
    value: unknown;
    onChange?: (value: TreeSpecWire) => void;
    readOnly?: boolean;
    info?: GraphEditorVersionInfo;
    onSaveDraft?: () => Promise<void>;
    availableOutcomes?: readonly OutcomeValues[] | undefined;
    properties?: ReactNode;
    renderExtraNodeFields?: ((context: InspectorNodeRenderContext) => ReactNode) | undefined;
    toolbarActions?: ReactNode;
    recoveryJson?: ReactNode;
    view?: ScenarioGraphView;
    onViewChange?: (view: ScenarioGraphView) => void;
}>) {
    const { editorStatus } = useLearningAppearance();
    const viewOptions = graphViewOptions(view, onViewChange);
    const parsed = useMemo(() => parseScenarioGraph(value), [value]);
    const tree = useMemo(
        () => (parsed.value === null ? null : decompileTreeSpec(parsed.value)),
        [parsed],
    );
    const draft = onChange === undefined ? null : parseScenarioDraftGraph(value);
    if (onChange !== undefined && draft !== null)
        return (
            <ScenarioGraphDraftEditor
                availableOutcomes={availableOutcomes}
                value={draft}
                onChange={onChange}
                readOnly={readOnly}
                {...(info === undefined ? {} : { info: info })}
                {...(onSaveDraft === undefined ? {} : { onSaveDraft: onSaveDraft })}
                renderExtraNodeFields={renderExtraNodeFields}
                properties={properties}
                toolbarActions={toolbarActions}
                {...viewOptions}
            />
        );
    if (tree === null) {
        const notice = (
            <p>
                <output>Complete valid TreeSpec JSON to open the graph.</output>
            </p>
        );
        if (!(properties || recoveryJson || toolbarActions)) return notice;
        return (
            <div className="content-editor-shell graph-editor-workspace">
                <EditorCommandBar
                    title={info?.name || 'Scenario editor'}
                    label="Scenario editor actions"
                >
                    {toolbarActions}
                </EditorCommandBar>
                <EditorSidebarLayout className="content-editor-columns graph-editor-workspace-columns">
                    <section className="graph-editor-workspace-recovery">
                        <ScenarioGraphTabs
                            properties={properties}
                            {...viewOptions}

                            canvas={notice}
                            json={recoveryJson ?? notice}
                        />
                    </section>
                    <EditorStatusBar>
                        <nav className="editor-selection-toolbar" aria-label="Scenario selection">
                            Recover scenario JSON
                        </nav>
                        {editorStatus}
                    </EditorStatusBar>
                </EditorSidebarLayout>
            </div>
        );
    }
    return (
        <div className="h-70vh border rounded d-flex flex-column" aria-label="Scenario graph">
            <TreeSpecGraphEditor
                tree={tree}
                outcomeAppearance={scenarioOutcomeAppearance(tree._meta)}
                getChoiceOutcome={(nodeId, choiceId) =>
                    scenarioChoiceOutcome(tree._meta, nodeId, choiceId)
                }
                readOnly={true}
                onChange={ignoreReadOnlyGraphChange}
                showMiniMap
                colorMode="light"
            />
        </div>
    );
}
