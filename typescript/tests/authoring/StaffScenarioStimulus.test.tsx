import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { isRecord } from '@signalsafe/tree-spec';
import { ScenarioStimulus } from '../../src/scenarios/ScenarioStimulus.js';
import { ContentFixtureClient as StaffClient } from './ContentFixtureClient.js';
import type { StaffSimulatorPreview } from '@signalsafe/learning-core/contracts/authoring/types';
import { zStaffSimulatorPreview } from '@signalsafe/learning-core/contracts/authoring/zod';
type ParsedPreview = Awaited<ReturnType<StaffClient['simulators']['preview']>>;
import { scenarioBody } from './staffScenarioFixture.js';
import { templatePreview } from './staffTemplateFixture.js';

function setup() {
    const api = new StaffClient(vi.fn<typeof fetch>());
    let finish: ((value: ParsedPreview) => void) | undefined;
    const preview = vi.spyOn(api.simulators, 'preview').mockImplementation(
        () =>
            new Promise((resolve) => {
                finish = resolve;
            }),
    );
    const change = vi.fn(),
        failure = vi.fn(),
        busy = vi.fn();
    const view = render(
        <ScenarioStimulus
            api={api}
            text={JSON.stringify(scenarioBody.tree_spec)}
            disabled={false}
            onChange={change}
            onFailure={failure}
            onBusy={busy}
        />,
    );
    const nodes = scenarioBody.tree_spec.nodes;
    if (!isRecord(nodes)) throw new Error('Missing authored nodes fixture');
    const node = Object.keys(nodes)[0];
    if (!node) throw new Error('Missing authored node fixture');
    fireEvent.change(screen.getByLabelText('Stimulus node ID'), { target: { value: node } });
    fireEvent.change(screen.getByLabelText('Published simulator release ID'), {
        target: { value: templatePreview().release_id },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Attach exact device snapshot' }));
    return {
        ...view,
        preview,
        change,
        failure,
        busy,
        complete: async (value: StaffSimulatorPreview) => {
            await act(async () => {
                if (!finish) throw new Error('Missing pending request');
                finish(zStaffSimulatorPreview.parse(value));
            });
        },
    };
}
it('serializes attachment and stores the exact returned release payload', async () => {
    const view = setup();
    expect(view.busy).toHaveBeenCalledWith(true);
    expect(screen.getByRole('button', { name: 'Attach exact device snapshot' })).toBeDisabled();
    await view.complete(templatePreview());
    await waitFor(() => expect(view.change).toHaveBeenCalledOnce());
    expect(view.change.mock.calls[0]?.[0]).toContain(templatePreview().release_id);
    expect(view.change.mock.calls[0]?.[0]).toContain('scenario-template-v1');
    expect(view.busy).toHaveBeenLastCalledWith(false);
    expect(view.failure).not.toHaveBeenCalled();
});
it('discards late attachment results after navigation', async () => {
    const view = setup();
    view.unmount();
    await view.complete(templatePreview());
    expect(view.change).not.toHaveBeenCalled();
    expect(view.failure).not.toHaveBeenCalled();
    expect(view.preview.mock.calls[0]?.[1]?.aborted).toBe(true);
});
it('rejects withdrawn template releases without changing the private graph', async () => {
    const view = setup();
    await view.complete({ ...templatePreview(), withdrawn_at: '2026-01-02T00:00:00Z' });
    expect(view.change).not.toHaveBeenCalled();
    expect(view.failure).toHaveBeenCalledOnce();
    expect(view.busy).toHaveBeenLastCalledWith(false);
});
