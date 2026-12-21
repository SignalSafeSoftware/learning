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
import { useState } from 'react';
import type { ScenarioSimulatorSnapshot } from '@signalsafe/learning-core/contracts/delivery/types';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { TreeSpecWire } from '@signalsafe/tree-spec';
import { PortableScenarioGraph } from '../../src/scenarios/PortableScenarioGraph.js';
import { ScenarioNodeSimulatorSettings } from '../../src/scenarios/ScenarioNodeSimulatorSettings.js';
import { contentClientFixture } from '../authoring/contentClientFixture.js';
import { templatePreview } from '../authoring/staffTemplateFixture.js';
import { simulatorScenario } from './scenarioSimulatorFixture.js';
import { ScenarioPreviewSession } from '../../src/scenarios/ScenarioDraftPreview.js';
import { withNodeSimulator } from '../../src/scenarios/scenarioSimulatorSelection.js';
import { scenarioSimulatorSnapshot } from './scenarioSimulatorFixture.js';
vi.mock('@signalsafe/tree-spec-editor', async (original) => ({
    ...(await original<typeof import('@signalsafe/tree-spec-editor')>()),
    default: () => <div aria-label="Package graph canvas" />,
}));
it('edits only the selected node in the real graph inspector and reopens both saved selections', async () => {
    const first = templatePreview();
    const second = {
        ...first,
        release_id: '00000000-0000-4000-8000-000000000111',
        name: 'Second simulator',
    };
    const api = contentClientFixture({
        contentPage: vi.fn().mockResolvedValue({
            total: 2,
            items: [first, second].map((source) => ({
                kind: 'template',
                record_id: source.release_id,
                record_type: 'release',
                status: 'Published',
                title: source.name,
                version: source.version,
                category: source.channel,
                updated_at: source.published_at,
            })),
        }),
    });
    vi.mocked(api.simulators.preview).mockImplementation(async (id) =>
        id === first.release_id ? first : second,
    );
    function Harness({ initial = simulatorScenario }: { initial?: TreeSpecWire }) {
        const [graph, setGraph] = useState(initial);
        return (
            <>
                <PortableScenarioGraph
                    value={graph}
                    onChange={setGraph}
                    renderExtraNodeFields={(ctx) => (
                        <ScenarioNodeSimulatorSettings
                            key={ctx.node.id}
                            api={api}
                            graph={graph}
                            nodeId={ctx.node.id}
                            disabled={ctx.isPublished}
                            onBusy={() => {}}
                            onFailure={(error) => {
                                throw error;
                            }}
                            onChange={(next) =>
                                ctx.onUpdateNode({
                                    render_hints: next.nodes[ctx.node.id]?.render_hints ?? {},
                                })
                            }
                        />
                    )}
                />
                <output data-testid="graph">{JSON.stringify(graph)}</output>
            </>
        );
    }
    const view = render(<Harness />);
    fireEvent.click(await screen.findByRole('button', { name: 'Promptfirst' }));
    await screen.findByRole('option', { name: first.name + ' · version 1' });
    fireEvent.change(screen.getByRole('combobox', { name: 'Simulator' }), {
        target: { value: first.release_id },
    });
    await waitFor(() => expect(screen.getByTestId('graph')).toHaveTextContent(first.release_id));
    expect(screen.queryByText('Choose a valid published simulator or None.')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Promptsecond' }));
    await screen.findByRole('option', { name: 'Second simulator · version 1' });
    fireEvent.change(screen.getByRole('combobox', { name: 'Simulator' }), {
        target: { value: second.release_id },
    });
    await waitFor(() => expect(screen.getByTestId('graph')).toHaveTextContent(second.release_id));
    const saved: TreeSpecWire = JSON.parse(screen.getByTestId('graph').textContent ?? '');
    expect(saved.nodes.first?.render_hints?.simulator).toMatchObject({
        template_release_id: first.release_id,
    });
    expect(saved.nodes.second?.render_hints?.simulator).toMatchObject({
        template_release_id: second.release_id,
    });
    view.unmount();
    render(<Harness initial={saved} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Promptfirst' }));
    expect(await screen.findByRole('combobox', { name: 'Simulator' })).toHaveValue(
        first.release_id,
    );
    fireEvent.change(screen.getByRole('combobox', { name: 'Simulator' }), {
        target: { value: '' },
    });
    await waitFor(() =>
        expect(
            JSON.parse(screen.getByTestId('graph').textContent ?? '').nodes.first.render_hints
                .simulator,
        ).toBeUndefined(),
    );
    expect(
        JSON.parse(screen.getByTestId('graph').textContent ?? '').nodes.second.render_hints
            .simulator.template_release_id,
    ).toBe(second.release_id);
    fireEvent.click(screen.getByRole('button', { name: 'Add node' }));
    await waitFor(() =>
        expect(
            Object.keys(JSON.parse(screen.getByTestId('graph').textContent ?? '').nodes),
        ).toHaveLength(3),
    );
    expect(screen.getByRole('combobox', { name: 'Simulator' })).toHaveValue('');
});
it('changes the displayed simulator with the preview node and omits it for None', async () => {
    const snapshot = (sender: string): ScenarioSimulatorSnapshot => ({
        ...scenarioSimulatorSnapshot(),
        payload: {
            entry_point: { app: 'messages', screen: 'thread_detail' },
            messages: {
                thread_detail: {
                    sender_display_name: sender,
                    messages: [{ from: 'them', text: 'Mocked message for ' + sender }],
                },
            },
        },
    });
    const a = snapshot('First device');
    const b = snapshot('Second device');
    const graph = withNodeSimulator(withNodeSimulator(simulatorScenario, 'first', a), 'second', b);
    const view = render(<ScenarioPreviewSession spec={graph} />);
    expect((await screen.findAllByText('First device')).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect((await screen.findAllByText('Second device')).length).toBeGreaterThan(0);
    expect(screen.queryByText('First device')).toBeNull();
    view.unmount();
    render(<ScenarioPreviewSession spec={withNodeSimulator(graph, 'first', null)} />);
    expect(document.querySelector('.simulator-host-device')).toBeNull();
});
