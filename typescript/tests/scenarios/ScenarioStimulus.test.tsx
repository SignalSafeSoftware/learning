import { act, fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { StaffSimulatorPreview } from '@signalsafe/learning-core/contracts/authoring/types';
import { ScenarioStimulus } from '../../src/scenarios/ScenarioStimulus.js';
import type { ContentClient } from '../../src/authoring/client.js';
import { contentClientFixture } from '../authoring/contentClientFixture.js';
import { scenarioBody } from '../authoring/staffScenarioFixture.js';
import { templatePreview } from '../authoring/staffTemplateFixture.js';
import { deferred } from './asyncFixture.js';
function setup(
    text = JSON.stringify(scenarioBody.tree_spec),
    source = templatePreview(),
    disabled = false,
) {
    const base = contentClientFixture(),
        preview = vi.fn<ContentClient['simulators']['preview']>().mockResolvedValue(source);
    const props = {
        api: { ...base, simulators: { ...base.simulators, preview } },
        text,
        disabled,
        onChange: vi.fn<(text: string) => void>(),
        onFailure: vi.fn<(error: unknown) => void>(),
        onBusy: vi.fn<(busy: boolean) => void>(),
    };
    const view = render(<ScenarioStimulus {...props} />);
    fireEvent.change(screen.getByLabelText('Stimulus node ID'), { target: { value: 'start' } });
    fireEvent.change(screen.getByLabelText('Published simulator release ID'), {
        target: { value: source.release_id },
    });
    return {
        ...view,
        props,
        preview,
        attach: () =>
            fireEvent.click(screen.getByRole('button', { name: 'Attach exact device snapshot' })),
    };
}
it('attaches an exact selected variant while preserving unrelated authored render hints', async () => {
    const source = templatePreview();
    const payload: StaffSimulatorPreview['simulator_json'] = {
        schema_version: 1,
        entry_point: { app: 'phone', screen: 'history' },
        phone: { calls: [] },
    };
    const view = setup(
        JSON.stringify({
            ...scenarioBody.tree_spec,
            nodes: {
                start: {
                    prompt: 'Original prompt',
                    choices: [],
                    render_hints: { layout: 'retained' },
                },
            },
        }),
        {
            ...source,
            variants: [
                {
                    variant_id: crypto.randomUUID(),
                    key: 'chosen',
                    difficulty: 'easy',
                    weight: 1,
                    content_json: {},
                    simulator_json: payload,
                },
            ],
        },
    );
    fireEvent.change(screen.getByLabelText('Published variant key (optional)'), {
        target: { value: 'chosen' },
    });
    view.attach();
    await screen.findByText('Exact published device snapshot attached to this draft.');
    expect(view.props.onChange).toHaveBeenCalledExactlyOnceWith(
        expect.stringContaining('"variant_key": "chosen"'),
    );
    expect(view.props.onChange).toHaveBeenCalledWith(expect.stringContaining('"app": "phone"'));
    expect(view.props.onChange).toHaveBeenCalledWith(
        expect.stringContaining('"layout": "retained"'),
    );
    expect(view.props.onFailure).not.toHaveBeenCalled();
    expect(view.props.onBusy.mock.calls).toEqual([[true], [false]]);
});
it.each(['missing', 'too-long', 'invalid-graph', 'missing-node'] as const)(
    'rejects %s node identity without requesting a release',
    async (kind) => {
        const view = setup(
            kind === 'invalid-graph'
                ? '[]'
                : kind === 'missing-node'
                  ? JSON.stringify({ ...scenarioBody.tree_spec, nodes: {} })
                  : undefined,
        );
        fireEvent.change(screen.getByLabelText('Stimulus node ID'), {
            target: {
                value:
                    kind === 'too-long' ? 'x'.repeat(81) : kind === 'missing' ? 'missing' : 'start',
            },
        });
        view.attach();
        await screen.findByText(/device snapshot could not be attached/);
        expect(view.preview).not.toHaveBeenCalled();
        expect(view.props.onChange).not.toHaveBeenCalled();
        expect(view.props.onFailure).toHaveBeenCalledOnce();
    },
);
it.each(['withdrawn', 'group', 'variant'] as const)(
    'rejects a %s source without replacing the private graph',
    async (kind) => {
        const source = templatePreview();
        const view = setup(undefined, {
            ...source,
            withdrawn_at: kind === 'withdrawn' ? '2026-01-02T00:00:00Z' : null,
            group_members:
                kind === 'group'
                    ? [
                          {
                              release_id: crypto.randomUUID(),
                              template_id: crypto.randomUUID(),
                              version: 1,
                              digest: 'b'.repeat(64),
                          },
                      ]
                    : [],
        });
        if (kind === 'variant')
            fireEvent.change(screen.getByLabelText('Published variant key (optional)'), {
                target: { value: 'absent' },
            });
        view.attach();
        await screen.findByText(/device snapshot could not be attached/);
        expect(view.props.onChange).not.toHaveBeenCalled();
        expect(view.props.onFailure).toHaveBeenCalledOnce();
        expect(view.props.onBusy).toHaveBeenLastCalledWith(false);
    },
);
it.each(['resolve', 'reject'] as const)(
    'discards a late %s after the editor unmounts',
    async (outcome) => {
        const view = setup(),
            pending = deferred<StaffSimulatorPreview>();
        view.preview.mockReturnValue(pending.promise);
        view.attach();
        const signal = view.preview.mock.calls[0]?.[1];
        view.unmount();
        await act(async () =>
            outcome === 'resolve'
                ? pending.resolve(templatePreview())
                : pending.reject(new Error('late failed reply')),
        );
        expect(signal?.aborted).toBe(true);
        expect(view.props.onFailure).not.toHaveBeenCalled();
        expect(view.props.onChange).not.toHaveBeenCalled();
        expect(view.props.onBusy.mock.calls).toEqual([[true]]);
    },
);
it('retains disabled host authority and prevents a normal duplicate while its request is pending', async () => {
    const view = setup(undefined, undefined, true);
    view.attach();
    expect(view.preview).not.toHaveBeenCalled();
    view.unmount();
    const active = setup(),
        pending = deferred<StaffSimulatorPreview>();
    active.preview.mockReturnValue(pending.promise);
    active.attach();
    expect(screen.getByRole('button', { name: 'Attach exact device snapshot' })).toBeDisabled();
    active.attach();
    expect(active.preview).toHaveBeenCalledOnce();
    await act(async () => pending.resolve(templatePreview()));
});

it('serializes two attachment commands invoked before React commits busy state', async () => {
    const view = setup(),
        pending = deferred<StaffSimulatorPreview>();
    view.preview.mockReturnValue(pending.promise);
    act(() => {
        view.attach();
        view.attach();
    });
    expect(view.preview).toHaveBeenCalledOnce();
    await act(async () => pending.resolve(templatePreview()));
    expect(view.props.onChange).toHaveBeenCalledOnce();
});
