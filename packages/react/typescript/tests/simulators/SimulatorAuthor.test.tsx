import type { ComponentProps } from 'react';
import { act, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type {
    StaffSimulatorConfiguration,
    StaffSimulatorPreview,
} from '@signalsafe/learning-core/contracts/authoring/types';
import {
    zStaffDraftRecord,
    zStaffSimulatorConfiguration,
} from '@signalsafe/learning-core/contracts/authoring/zod';
import { SIMULATOR_DEVICE_SCHEMA_SHA256 } from '@signalsafe/learning-core/content/deviceContract';
import { SimulatorAuthor } from '../../src/simulators/SimulatorAuthor.js';
import type { SimulatorAuthoringEditor } from '../../src/simulators/SimulatorAuthoringEditor.js';
import { newTemplateDraft } from '../../src/simulators/templateDraft.js';
import type { ContentClient } from '../../src/authoring/client.js';
import { contentClientFixture } from '../authoring/contentClientFixture.js';
import { renderAuthoring } from '../authoring/authoringRenderFixture.js';
import { templatePreview } from '../authoring/staffTemplateFixture.js';
import { deferred } from '../scenarios/asyncFixture.js';
vi.mock('../../src/simulators/SimulatorAuthoringEditor.js', () => ({
    SimulatorAuthoringEditor: ({
        deviceContract,
        original,
        recovery,
        onBack,
    }: ComponentProps<typeof SimulatorAuthoringEditor>) => (
        <section aria-label="Loaded simulator editor">
            <output aria-label="Device contract">{deviceContract}</output>
            <span>{original?.release_id ?? 'New template'}</span>
            <span>{recovery?.draft_id ?? 'No recovered draft'}</span>
            <button onClick={onBack}>Return from simulator editor</button>
        </section>
    ),
}));
const configuration = zStaffSimulatorConfiguration.parse({
    schema_version: 1,
    device_contract: SIMULATOR_DEVICE_SCHEMA_SHA256,
});
function recovered(source: string | null = null) {
    return zStaffDraftRecord.parse({
        draft_id: '00000000-0000-4000-8000-000000000819',
        actor_id: '43001',
        state: 'editing',
        document: {
            ...newTemplateDraft(SIMULATOR_DEVICE_SCHEMA_SHA256),
            source_release_id: source,
        },
        command: null,
        receipt: null,
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
    });
}
function setup() {
    const config = vi
            .fn<ContentClient['simulators']['configuration']>()
            .mockResolvedValue(configuration),
        preview = vi
            .fn<ContentClient['simulators']['preview']>()
            .mockResolvedValue(templatePreview());
    return {
        config,
        preview,
        props: {
            api: contentClientFixture({ simulators: { configuration: config, preview } }),
            onBack: vi.fn(),
            onFailure: vi.fn(),
        },
    };
}
describe('simulator author source loading', () => {
    it('loads the active device contract for a new template without fetching an existing release', async () => {
        const { props, config, preview } = setup();
        renderAuthoring(<SimulatorAuthor {...props} />);
        await screen.findByRole('region', { name: 'Loaded simulator editor' });
        expect(screen.getByLabelText('Device contract')).toHaveTextContent(
            SIMULATOR_DEVICE_SCHEMA_SHA256,
        );
        expect(screen.getByText('New template')).toBeVisible();
        expect(screen.getByText('No recovered draft')).toBeVisible();
        expect(config).toHaveBeenCalledExactlyOnceWith(expect.any(AbortSignal));
        expect(preview).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: 'Return from simulator editor' }));
        expect(props.onBack).toHaveBeenCalledOnce();
    });
    it('loads the exact selected release and configuration under the same cancellation signal', async () => {
        const { props, config, preview } = setup(),
            original = templatePreview();
        renderAuthoring(<SimulatorAuthor {...props} releaseId={original.release_id} />);
        await screen.findByRole('region', { name: 'Loaded simulator editor' });
        expect(screen.getByText(original.release_id)).toBeVisible();
        expect(preview).toHaveBeenCalledExactlyOnceWith(
            original.release_id,
            config.mock.calls[0]?.[0],
        );
    });
    it.each([true, false])(
        'forwards a recovered draft and derives its original release only when present: %s',
        async (hasSource) => {
            const { props, preview } = setup(),
                record = recovered(hasSource ? templatePreview().release_id : null);
            renderAuthoring(<SimulatorAuthor {...props} recovery={record} />);
            await screen.findByText(record.draft_id);
            if (hasSource)
                expect(preview).toHaveBeenCalledWith(
                    templatePreview().release_id,
                    expect.any(AbortSignal),
                );
            else expect(preview).not.toHaveBeenCalled();
        },
    );
    it('gives the explicitly selected release precedence over a recovered draft source', async () => {
        const { props, preview } = setup(),
            id = '00000000-0000-4000-8000-000000000818';
        preview.mockResolvedValue({ ...templatePreview(), release_id: id });
        renderAuthoring(
            <SimulatorAuthor
                {...props}
                releaseId={id}
                recovery={recovered(templatePreview().release_id)}
            />,
        );
        await screen.findByText(id);
        expect(preview).toHaveBeenCalledExactlyOnceWith(id, expect.any(AbortSignal));
    });
    it('reports a configuration failure and keeps the cancel action available', async () => {
        const { props, config } = setup(),
            error = new Error('configuration unavailable');
        config.mockRejectedValue(error);
        renderAuthoring(<SimulatorAuthor {...props} />);
        await screen.findByRole('alert');
        expect(screen.getByText('Template authoring could not be loaded.')).toBeVisible();
        expect(props.onFailure).toHaveBeenCalledExactlyOnceWith(error);
        fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
        expect(props.onBack).toHaveBeenCalledOnce();
    });
    it('reports an unavailable exact source without mounting an editor for a different release', async () => {
        const { props, preview } = setup(),
            error = new Error('source unavailable');
        preview.mockRejectedValue(error);
        renderAuthoring(<SimulatorAuthor {...props} releaseId={templatePreview().release_id} />);
        await screen.findByText('Template authoring could not be loaded.');
        expect(props.onFailure).toHaveBeenCalledExactlyOnceWith(error);
        expect(
            screen.queryByRole('region', { name: 'Loaded simulator editor' }),
        ).not.toBeInTheDocument();
    });
    it('treats an explicit abort as cancellation rather than a publication failure', async () => {
        const { props, config } = setup();
        config.mockRejectedValue(new DOMException('Cancelled', 'AbortError'));
        renderAuthoring(<SimulatorAuthor {...props} />);
        await act(async () => {});
        expect(screen.getByText('Loading template authoring…')).toBeVisible();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
        expect(props.onFailure).not.toHaveBeenCalled();
    });
    it.each(['resolve', 'reject'] as const)(
        'ignores a configuration %s after leaving',
        async (outcome) => {
            const { props, config } = setup(),
                pending = deferred<StaffSimulatorConfiguration>();
            config.mockReturnValue(pending.promise);
            const view = renderAuthoring(<SimulatorAuthor {...props} />);
            const signal = config.mock.calls[0]?.[0];
            view.unmount();
            await act(async () =>
                outcome === 'resolve'
                    ? pending.resolve(configuration)
                    : pending.reject(new Error('aborted')),
            );
            expect(signal?.aborted).toBe(true);
            expect(props.onFailure).not.toHaveBeenCalled();
        },
    );
    it('discards a slow old release after a new authoring source is selected', async () => {
        const { props, config, preview } = setup(),
            pending = deferred<StaffSimulatorPreview>(),
            next = '00000000-0000-4000-8000-000000000817';
        preview
            .mockReturnValueOnce(pending.promise)
            .mockResolvedValue({ ...templatePreview(), release_id: next });
        const view = renderAuthoring(
            <SimulatorAuthor {...props} releaseId={templatePreview().release_id} />,
        );
        const firstSignal = config.mock.calls[0]?.[0];
        view.rerender(<SimulatorAuthor {...props} releaseId={next} />);
        await screen.findByText(next);
        expect(firstSignal?.aborted).toBe(true);
        await act(async () => pending.resolve(templatePreview()));
        expect(screen.queryByText(templatePreview().release_id)).not.toBeInTheDocument();
        expect(config).toHaveBeenCalledTimes(2);
    });
    it('keeps an already loaded source stable when its input identities have not changed', async () => {
        const { props, config } = setup();
        const view = renderAuthoring(<SimulatorAuthor {...props} />);
        await screen.findByRole('region', { name: 'Loaded simulator editor' });
        view.rerender(<SimulatorAuthor {...props} />);
        expect(screen.getByRole('region', { name: 'Loaded simulator editor' })).toBeVisible();
        expect(config).toHaveBeenCalledOnce();
    });
});
