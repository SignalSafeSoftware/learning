import { useId, useState, type ReactNode } from 'react';
import { EditorTabs } from '@signalsafe/content-editor-react/EditorTabs';
export type ScenarioGraphView = 'properties' | 'canvas' | 'markup';
const VIEW_TABS = { properties: 'Settings', markup: 'Source', canvas: 'Canvas' } as const;
function viewForTab(tab: string): ScenarioGraphView {
    if (tab === 'Settings') return 'properties';
    if (tab === 'Source') return 'markup';
    return 'canvas';
}
export function ScenarioGraphTabs({
    properties,
    canvas,
    json,
    jsonActions,
    view,
    onViewChange,
}: Readonly<{
    properties?: ReactNode;
    canvas: ReactNode;
    json: ReactNode;
    jsonActions?: ReactNode;
    view?: ScenarioGraphView;
    onViewChange?: (view: ScenarioGraphView) => void;
}>) {
    const id = useId();
    const [local, setLocal] = useState<ScenarioGraphView>('canvas');
    const current = view ?? local;
    const selected = VIEW_TABS[current];
    const items = properties ? ['Canvas', 'Settings', 'Source'] : ['Canvas', 'Source'];
    function panelContent(name: string): ReactNode {
        if (name === 'Canvas') return canvas;
        if (name === 'Settings') return properties;
        return (
            <>
                {jsonActions}
                {json}
            </>
        );
    }
    return (
        <div className="graph-editor-workspace-tabs">
            <div className="nav nav-tabs editor-workspace-tabs">
                <EditorTabs
                    id={id}
                    label="Scenario content views"
                    items={items}
                    value={selected}
                    onChange={(value) => {
                        const next = viewForTab(value);
                        setLocal(next);
                        onViewChange?.(next);
                    }}
                    panelId={(name) => `${id}-${name}-panel`}
                />
            </div>
            {items.map((name, index) => (
                <div
                    key={name}
                    role="tabpanel"
                    id={`${id}-${name}-panel`}
                    aria-labelledby={`${id}-${index}`}
                    hidden={selected !== name}
                    className={`editor-panel-content graph-editor-workspace-tab-panel graph-editor-workspace-tab-${name.toLowerCase()}`}
                >
                    {panelContent(name)}
                </div>
            ))}
        </div>
    );
}
