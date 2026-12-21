import { act, fireEvent, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { StaffDraftRecord } from '@signalsafe/learning-core/contracts/authoring/types';
import { zStaffScenarioPreview } from '@signalsafe/learning-core/contracts/authoring/zod';
import type { ContentClient } from '../../src/authoring/client.js';
import { ScenarioRelease } from '../../src/scenarios/ScenarioRelease.js';
import { SimulatorRelease } from '../../src/simulators/SimulatorRelease.js';
import { contentClientFixture } from '../authoring/contentClientFixture.js';
import { renderAuthoring } from '../authoring/authoringRenderFixture.js';
import { scenarioBody } from '../authoring/staffScenarioFixture.js';
import { templatePreview } from '../authoring/staffTemplateFixture.js';
vi.mock('../../src/scenarios/PortableScenarioGraph.js', () => ({
    PortableScenarioGraph: () => null,
}));
vi.mock('../../src/simulators/SimulatorDevicePreview.js', () => ({
    SimulatorDevicePreview: () => null,
}));
it('dispatches only one same-tick scenario withdrawal', async () => {
    const save = vi
        .fn<ContentClient['saveAuthoringDraft']>()
        .mockReturnValue(new Promise<StaffDraftRecord>(() => {}));
    const preview = zStaffScenarioPreview.parse({
        ...scenarioBody,
        description: '',
        digest: 'a'.repeat(64),
        withdrawn_at: null,
    });
    const api = contentClientFixture({
        scenarios: {
            preview: vi.fn<ContentClient['scenarios']['preview']>().mockResolvedValue(preview),
        },
        saveAuthoringDraft: save,
    });
    renderAuthoring(
        <ScenarioRelease
            api={api}
            releaseId={preview.release_id}
            onBack={vi.fn()}
            onFailure={vi.fn()}
        />,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Review scenario withdrawal' }));
    const button = screen.getByRole('button', { name: 'Confirm scenario withdrawal' });
    act(() => {
        fireEvent.click(button);
        fireEvent.click(button);
    });
    expect(save).toHaveBeenCalledOnce();
});
it('dispatches only one same-tick simulator withdrawal', async () => {
    const save = vi
        .fn<ContentClient['saveAuthoringDraft']>()
        .mockReturnValue(new Promise<StaffDraftRecord>(() => {}));
    const preview = templatePreview();
    const api = contentClientFixture({
        simulators: {
            configuration: async () => {
                throw new Error('Unexpected simulator configuration read');
            },
            preview: vi.fn<ContentClient['simulators']['preview']>().mockResolvedValue(preview),
        },
        saveAuthoringDraft: save,
    });
    renderAuthoring(
        <SimulatorRelease
            api={api}
            releaseId={preview.release_id}
            onBack={vi.fn()}
            onFailure={vi.fn()}
        />,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Withdraw simulator release' }));
    const form = screen.getByRole('form', { name: 'Confirm template withdrawal' });
    act(() => {
        fireEvent.submit(form);
        fireEvent.submit(form);
    });
    expect(save).toHaveBeenCalledOnce();
});
