import { PortableScenarioGraph } from '@signalsafe/learning-react/scenarios/PortableScenarioGraph';
import type { TreeSpecWire } from '@signalsafe/tree-spec';
import { useState } from 'react';

export default function ScenarioDemo({
    graph,
    onChange,
    save,
}: Readonly<{
    graph: TreeSpecWire;
    onChange: (graph: TreeSpecWire) => void;
    save: () => void;
}>) {
    const [view, setView] = useState<'properties' | 'canvas' | 'markup'>('canvas');
    return (
        <PortableScenarioGraph
            value={graph}
            onChange={onChange}
            view={view}
            onViewChange={setView}
            info={{
                scenarioId: 'sample-payment-request',
                versionId: 'browser-draft',
                name: 'An unexpected payment request',
                createdAt: null,
                updatedAt: null,
            }}
            properties={
                <p>
                    Edit the decision graph, its choices and outcomes. Canvas, validation, history
                    and JSON are provided by the maintained scenario and TreeSpec components.
                    Changes stay in this browser tab.
                </p>
            }
            onSaveDraft={async () => {
                save();
            }}
        />
    );
}
