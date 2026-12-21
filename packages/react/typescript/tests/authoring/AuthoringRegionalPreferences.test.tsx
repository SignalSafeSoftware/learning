import { screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { AuthoringHostContext, type AuthoringHost } from '../../src/authoring/AuthoringHost.js';
import { StaffContentLibrary } from '../../src/authoring/StaffContentLibrary.js';
import { contentClientFixture } from './contentClientFixture.js';
import { renderAuthoring } from './authoringRenderFixture.js';

it('uses the host formatter for Content timestamps without changing the stored value', async () => {
    const updated = '2026-12-15T01:30:00Z';
    const formatDateTime = vi.fn(() => '14/12/2026, 18:30');
    const host: AuthoringHost = {
        location: { pathname: '/scenarios', search: '', hash: '' },
        navigate: vi.fn(),
        renderLink: (_path, children) => <span>{children}</span>,
        renderUnsavedChanges: () => null,
        regional: { locale: 'en-GB', timeZone: 'America/Denver' },
        formatDateTime,
    };
    const api = contentClientFixture({
        contentPage: vi.fn().mockResolvedValue({
            items: [
                {
                    kind: 'scenario',
                    record_id: '00000000-0000-4000-8000-000000000992',
                    record_type: 'release',
                    title: 'Verify sender',
                    version: 1,
                    category: '',
                    status: 'Published',
                    updated_at: updated,
                },
            ],
            total: 1,
        }),
    });
    renderAuthoring(
        <AuthoringHostContext.Provider value={host}>
            <StaffContentLibrary api={api} kind="scenario" onFailure={vi.fn()} />
        </AuthoringHostContext.Provider>,
    );
    await screen.findByText('14/12/2026, 18:30');
    expect(formatDateTime).toHaveBeenCalledWith(updated);
    expect(screen.queryByText(updated)).toBeNull();
});
