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

export function PortableScenarioGraph({
    value,
    onChange,
    readOnly = false,
    info,
    onSaveDraft,
    properties,
    toolbarActions,
    view,
    onViewChange,
    recoveryJson,
}: Readonly<{
    value: unknown;
    onChange?: (value: TreeSpecWire) => void;
    readOnly?: boolean;
    info?: GraphEditorVersionInfo;
    onSaveDraft?: () => Promise<void>;
    properties?: ReactNode;
    toolbarActions?: ReactNode;
    recoveryJson?: ReactNode;
    view?: 'properties' | 'canvas' | 'markup';
    onViewChange?: (view: 'properties' | 'canvas' | 'markup') => void;
}>) {
    const { editorStatus } = useLearningAppearance();
    const parsed = useMemo(() => parseScenarioGraph(value), [value]);
    const tree = useMemo(
        () => (parsed.value === null ? null : decompileTreeSpec(parsed.value)),
        [parsed],
    );
    const draft = onChange === undefined ? null : parseScenarioDraftGraph(value);
    if (onChange !== undefined && draft !== null)
        return (
            <ScenarioGraphDraftEditor
                value={draft}
                onChange={onChange}
                readOnly={readOnly}
                {...(info === undefined ? {} : { info: info })}
                {...(onSaveDraft === undefined ? {} : { onSaveDraft: onSaveDraft })}
                properties={properties}
                toolbarActions={toolbarActions}
                {...(view === undefined ? {} : { view: view })}
                {...(onViewChange === undefined ? {} : { onViewChange: onViewChange })}
            />
        );
    if (tree === null) {
        const notice = <p role="status">Complete valid TreeSpec JSON to open the graph.</p>;
        return properties || recoveryJson || toolbarActions ? (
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
                            {...(view === undefined ? {} : { view: view })}
                            {...(onViewChange === undefined ? {} : { onViewChange: onViewChange })}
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
        ) : (
            notice
        );
    }
    return (
        <div className="h-70vh border rounded d-flex flex-column" aria-label="Scenario graph">
            <TreeSpecGraphEditor
                tree={tree}
                readOnly={true}
                onChange={ignoreReadOnlyGraphChange}
                showMiniMap
                colorMode="light"
            />
        </div>
    );
}
