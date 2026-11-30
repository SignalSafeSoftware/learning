import { useId, useState, type ReactNode } from 'react';
import NavModule from '#bootstrap/Nav';
import TabModule from '#bootstrap/Tab';
const Nav = NavModule.default ?? NavModule;
const Tab = TabModule.default ?? TabModule;

export type ScenarioGraphView = 'properties' | 'canvas' | 'markup';

/** Retained graph panels; hosts supply scenario metadata and route control. */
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
    const [localView, setLocalView] = useState<ScenarioGraphView>(
        properties ? 'properties' : 'canvas',
    );
    const selected = view ?? localView;
    return (
        <Tab.Container
            id={id}
            activeKey={selected}
            onSelect={(next) => {
                if (next !== 'properties' && next !== 'canvas' && next !== 'markup') return;
                setLocalView(next);
                onViewChange?.(next);
            }}
        >
            <div className="mb-3">
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 bg-body">
                    <Nav
                        variant="tabs"
                        className="mb-0 flex-grow-1"
                        aria-label="Scenario content views"
                    >
                        {properties && (
                            <Nav.Item>
                                <Nav.Link eventKey="properties">Properties</Nav.Link>
                            </Nav.Item>
                        )}
                        <Nav.Item>
                            <Nav.Link eventKey="canvas">Canvas</Nav.Link>
                        </Nav.Item>
                        <Nav.Item>
                            <Nav.Link eventKey="markup">JSON</Nav.Link>
                        </Nav.Item>
                    </Nav>
                    {selected === 'markup' ? jsonActions : null}
                </div>
                <Tab.Content className="bg-body border border-top-0 rounded-bottom overflow-hidden">
                    {properties && (
                        <Tab.Pane eventKey="properties" className="p-3">
                            {properties}
                        </Tab.Pane>
                    )}
                    <Tab.Pane eventKey="canvas" className="p-0 m-0">
                        {canvas}
                    </Tab.Pane>
                    <Tab.Pane eventKey="markup" className="p-0 m-0" mountOnEnter>
                        {json}
                    </Tab.Pane>
                </Tab.Content>
            </div>
        </Tab.Container>
    );
}
