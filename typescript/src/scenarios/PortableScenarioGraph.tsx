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
    recoveryJson?: ReactNode;
    view?: 'properties' | 'canvas' | 'markup';
    onViewChange?: (view: 'properties' | 'canvas' | 'markup') => void;
}>) {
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
                {...(view === undefined ? {} : { view: view })}
                {...(onViewChange === undefined ? {} : { onViewChange: onViewChange })}
            />
        );
    if (tree === null) {
        const notice = <p role="status">Complete valid TreeSpec JSON to open the graph.</p>;
        return properties ? (
            <ScenarioGraphTabs
                properties={properties}
                {...(view === undefined ? {} : { view: view })}
                {...(onViewChange === undefined ? {} : { onViewChange: onViewChange })}
                canvas={notice}
                json={recoveryJson ?? notice}
            />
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
