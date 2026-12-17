import { useState } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { TreeSpecWire } from '@signalsafe/tree-spec';
import type { StaffContentEntry } from '@signalsafe/learning-core/contracts/authoring/types';
import { withNodeSimulator } from '../../src/scenarios/scenarioSimulatorSelection.js';
import { scenarioSimulatorSnapshot } from './scenarioSimulatorFixture.js';
import type { ContentClient } from '../../src/authoring/client.js';
import { contentClientFixture } from '../authoring/contentClientFixture.js';
import { templatePreview } from '../authoring/staffTemplateFixture.js';
import { ScenarioNodeSimulatorSettings } from '../../src/scenarios/ScenarioNodeSimulatorSettings.js';
import { ScenarioPreviewSession } from '../../src/scenarios/ScenarioDraftPreview.js';
import { nodeSimulatorSelection } from '../../src/scenarios/scenarioSimulatorSelection.js';
import { simulatorScenario } from './scenarioSimulatorFixture.js';
import { deferred } from './asyncFixture.js';

function fixture() {
    const source = templatePreview();
    const entry: StaffContentEntry = {
        kind: 'template',
        record_id: source.release_id,
        record_type: 'release',
        status: 'Published',
        title: source.name,
        version: source.version,
        category: source.channel,
        updated_at: source.published_at,
    };
    const api = contentClientFixture({
        contentPage: vi.fn<ContentClient['contentPage']>().mockResolvedValue({
            items: [entry],
            total: 1,
        }),
    });
    vi.mocked(api.simulators.preview).mockResolvedValue(source);
    return { source, api, entry };
}
async function open() {
    return screen.findByRole('combobox', { name: 'Simulator' });
}
it('selects a published simulator for preview and removes it when None is chosen', async () => {
    const { api, source } = fixture();
    const changed = vi.fn<(graph: TreeSpecWire) => void>();
    const busy = vi.fn();
    function Editor() {
        const [graph, setGraph] = useState(simulatorScenario);
        return (
            <>
                <ScenarioNodeSimulatorSettings
                    api={api}
                    graph={graph}
                    nodeId="first"
                    disabled={false}
                    onBusy={busy}
                    onFailure={vi.fn()}
                    onChange={(next) => {
                        changed(next);
                        setGraph(next);
                    }}
                />
                <ScenarioPreviewSession spec={graph} />
            </>
        );
    }
    const view = render(<Editor />);
    expect(api.contentPage).toHaveBeenCalled();
    const select = await open();
    expect(select.closest('details')).toBeNull();
    await screen.findByRole('option', { name: `${source.name} · version 1` });
    fireEvent.change(select, { target: { value: source.release_id } });
    await waitFor(() => expect(changed).toHaveBeenCalledOnce());
    expect(nodeSimulatorSelection(changed.mock.calls[0]![0], 'first').kind).toBe('selected');
    expect(view.container.querySelector('.simulator-host-device')).toBeInTheDocument();
    expect(busy.mock.calls.map(([value]) => value)).toEqual([true, false]);
    fireEvent.change(select, { target: { value: '' } });
    await waitFor(() => expect(changed).toHaveBeenCalledTimes(2));
    expect(nodeSimulatorSelection(changed.mock.calls[1]![0], 'first')).toEqual({ kind: 'none' });
    expect(view.container.querySelector('.simulator-host-device')).toBeNull();
});
it('rejects withdrawn simulator releases without replacing the authored scenario', async () => {
    const { api, source } = fixture();
    vi.mocked(api.simulators.preview).mockResolvedValue({
        ...source,
        withdrawn_at: '2026-12-15T00:00:00Z',
    });
    const changed = vi.fn();
    const failed = vi.fn();
    render(
        <ScenarioNodeSimulatorSettings
            api={api}
            graph={simulatorScenario}
            nodeId="first"
            disabled={false}
            onChange={changed}
            onBusy={vi.fn()}
            onFailure={failed}
        />,
    );
    const select = await open();
    await screen.findByRole('option', { name: `${source.name} · version 1` });
    fireEvent.change(select, { target: { value: source.release_id } });
    await screen.findByRole('alert');
    expect(changed).not.toHaveBeenCalled();
    expect(failed).toHaveBeenCalledOnce();
});
it('cancels a pending selection on unmount and ignores a late release response', async () => {
    const { api, source } = fixture();
    const pending = deferred<typeof source>();
    vi.mocked(api.simulators.preview).mockReturnValue(pending.promise);
    const changed = vi.fn();
    const view = render(
        <ScenarioNodeSimulatorSettings
            api={api}
            graph={simulatorScenario}
            nodeId="first"
            disabled={false}
            onChange={changed}
            onBusy={vi.fn()}
            onFailure={vi.fn()}
        />,
    );
    const select = await open();
    await screen.findByRole('option', { name: `${source.name} · version 1` });
    fireEvent.change(select, { target: { value: source.release_id } });
    view.unmount();
    await act(async () => pending.resolve(source));
    expect(vi.mocked(api.simulators.preview).mock.calls[0]?.[1]?.aborted).toBe(true);
    expect(changed).not.toHaveBeenCalled();
});

function mount(api: ContentClient, graph = simulatorScenario, disabled = false) {
    const changed = vi.fn();
    const failed = vi.fn();
    const busy = vi.fn();
    const view = render(
        <ScenarioNodeSimulatorSettings
            api={api}
            graph={graph}
            nodeId="first"
            disabled={disabled}
            onChange={changed}
            onBusy={busy}
            onFailure={failed}
        />,
    );
    return { ...view, changed, failed, busy };
}
it('loads further catalog pages while excluding unpublished records', async () => {
    const { api, entry } = fixture();
    vi.mocked(api.contentPage).mockImplementation(async (_kind, query) => ({
        items:
            query.page === 0
                ? [entry]
                : [
                      {
                          ...entry,
                          record_id: '00000000-0000-4000-8000-000000000103',
                          title: 'Another simulator',
                      },
                      {
                          ...entry,
                          record_id: '00000000-0000-4000-8000-000000000104',
                          record_type: 'draft',
                          status: 'Draft',
                          title: 'Private draft',
                      },
                  ],
        total: 3,
    }));
    mount(api);
    await open();
    await screen.findByRole('option', { name: 'Another simulator · version 1' });
    expect(screen.queryByRole('option', { name: 'Private draft · version 1' })).toBeNull();
    expect(api.contentPage).toHaveBeenCalledTimes(2);
});
it('reports a bounded catalog failure and retries without changing the scenario', async () => {
    const { api, entry } = fixture();
    vi.mocked(api.contentPage).mockResolvedValue({ items: [entry], total: 1_000_000 });
    const view = mount(api);
    await open();
    await screen.findByRole('button', { name: 'Retry simulators' });
    vi.mocked(api.contentPage).mockResolvedValue({ items: [], total: 0 });
    fireEvent.click(screen.getByRole('button', { name: 'Retry simulators' }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(view.changed).not.toHaveBeenCalled();
});
it.each(['resolve', 'reject'] as const)(
    'ignores an aborted catalog %s after unmount',
    async (result) => {
        const { api, entry } = fixture();
        const pending = deferred<Awaited<ReturnType<ContentClient['contentPage']>>>();
        vi.mocked(api.contentPage).mockReturnValue(pending.promise);
        const view = mount(api);
        await open();
        view.unmount();
        await act(async () =>
            result === 'resolve'
                ? pending.resolve({ items: [entry], total: 1 })
                : pending.reject(new Error('offline')),
        );
        expect(vi.mocked(api.contentPage).mock.calls[0]?.[2]?.aborted).toBe(true);
        expect(view.changed).not.toHaveBeenCalled();
    },
);
it('retains a saved exact release when the current catalog is empty and prevents disabled changes', async () => {
    const { api } = fixture();
    vi.mocked(api.contentPage).mockResolvedValue({ items: [], total: 0 });
    const selected = withNodeSimulator(simulatorScenario, 'first', scenarioSimulatorSnapshot());
    const view = mount(api, selected, true);
    const select = await open();
    await screen.findByRole('option', { name: 'Saved simulator · version 1' });
    fireEvent.change(select, { target: { value: '' } });
    expect(view.changed).not.toHaveBeenCalled();
});
it('prevents duplicate pending selections and ignores an aborted rejection', async () => {
    const { api, source } = fixture();
    const pending = deferred<typeof source>();
    vi.mocked(api.simulators.preview).mockReturnValue(pending.promise);
    const view = mount(api);
    const select = await open();
    await screen.findByRole('option', { name: `${source.name} · version 1` });
    fireEvent.change(select, { target: { value: source.release_id } });
    fireEvent.change(select, { target: { value: source.release_id } });
    expect(api.simulators.preview).toHaveBeenCalledOnce();
    view.unmount();
    await act(async () => pending.reject(new Error('offline')));
    expect(view.failed).not.toHaveBeenCalled();
});
it('shows the scenario size limit without applying an oversized simulator selection', async () => {
    const { api, source } = fixture();
    const graph = {
        ...simulatorScenario,
        nodes: { ...simulatorScenario.nodes, first: { prompt: 'x'.repeat(3_999_500) } },
    };
    const view = mount(api, graph);
    const select = await open();
    await screen.findByRole('option', { name: `${source.name} · version 1` });
    fireEvent.change(select, { target: { value: source.release_id } });
    expect(await screen.findByRole('alert')).toHaveTextContent('too large');
    expect(view.changed).not.toHaveBeenCalled();
});

it('keeps a malformed saved simulator visible until the author explicitly removes it', async () => {
    const { api } = fixture();
    const graph = {
        ...simulatorScenario,
        nodes: {
            ...simulatorScenario.nodes,
            first: {
                ...simulatorScenario.nodes.first,
                render_hints: { simulator: { invalid: true } },
            },
        },
    };
    const changed = vi.fn();
    render(
        <ScenarioNodeSimulatorSettings
            api={api}
            graph={graph}
            nodeId="first"
            disabled={false}
            onChange={changed}
            onBusy={vi.fn()}
            onFailure={vi.fn()}
        />,
    );
    expect(screen.getByRole('option', { name: 'Saved simulator needs attention' })).toBeDisabled();
    fireEvent.change(screen.getByRole('combobox', { name: 'Simulator' }), {
        target: { value: '' },
    });
    await waitFor(() => expect(changed).toHaveBeenCalledOnce());
    expect(nodeSimulatorSelection(changed.mock.calls[0]![0], 'first')).toEqual({ kind: 'none' });
});
it('does not expose the previous API catalogue while replacement access is loading', async () => {
    const first = fixture(),
        second = fixture();
    const pending = deferred<{ items: StaffContentEntry[]; total: number }>();
    vi.mocked(second.api.contentPage).mockReturnValue(pending.promise);
    const props = {
        graph: simulatorScenario,
        nodeId: 'first',
        disabled: false,
        onChange: vi.fn(),
        onBusy: vi.fn(),
        onFailure: vi.fn(),
    };
    const view = render(<ScenarioNodeSimulatorSettings {...props} api={first.api} />);
    await screen.findByRole('option', { name: `${first.source.name} · version 1` });
    view.rerender(<ScenarioNodeSimulatorSettings {...props} api={second.api} />);
    expect(
        screen.queryByRole('option', { name: `${first.source.name} · version 1` }),
    ).not.toBeInTheDocument();
    await act(async () => pending.resolve({ items: [], total: 0 }));
    expect(props.onChange).not.toHaveBeenCalled();
});
