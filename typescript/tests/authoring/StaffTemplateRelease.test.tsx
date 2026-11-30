import { renderAuthoring as render } from './authoringRenderFixture.js';
import { fireEvent, screen, within, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { SimulatorRelease } from '../../src/simulators/SimulatorRelease.js';
import { StaffDetailBreadcrumbContext } from '../../src/authoring/StaffDetailBreadcrumb.js';
import { ContentFixtureClient as StaffClient } from './ContentFixtureClient.js';
import { templatePreview } from './staffTemplateFixture.js';
import { json } from './staffLessonFixture.js';
vi.mock('../../src/simulators/SimulatorDevicePreview.js', () => ({
    SimulatorDevicePreview: () => <div>Device preview</div>,
}));
it('uses a spanning property header, preserves version/withdraw actions and registers detail breadcrumbs', async () => {
    const preview = templatePreview();
    const breadcrumb = vi.fn();
    const onBack = vi.fn();
    render(
        <StaffDetailBreadcrumbContext.Provider value={breadcrumb}>
            <SimulatorRelease
                api={new StaffClient(async () => json(preview))}
                releaseId={preview.release_id}
                onBack={onBack}
                onFailure={vi.fn()}
            />
        </StaffDetailBreadcrumbContext.Provider>,
    );
    const table = await screen.findByRole('table', { name: 'Simulation publication properties' });
    const header = within(table).getByRole('columnheader');
    const actions = within(header).getByRole('group', {
        name: 'Simulation publication properties actions',
    });
    expect(actions).toHaveClass('btn-group');
    expect(within(actions).getAllByRole('button')).toHaveLength(2);
    expect(header).toHaveAttribute('colspan', '2');
    expect(within(header).getByRole('button', { name: 'Create new template version' })).toHaveClass(
        'data-table-icon--edit',
    );
    expect(
        screen.queryByRole('button', { name: 'Back from template release' }),
    ).not.toBeInTheDocument();
    await waitFor(() =>
        expect(breadcrumb).toHaveBeenCalledWith({
            label: `${preview.name} · Version ${preview.version}`,
            path: '/simulators',
            onBack,
        }),
    );
    fireEvent.click(within(header).getByRole('button', { name: 'Withdraw simulator release' }));
    expect(screen.getByRole('form', { name: 'Confirm template withdrawal' })).toBeVisible();
});
