import { renderAuthoring as render } from './authoringRenderFixture.js';
import { withAuthoring } from './staffAuthoringServer.js';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { StaffCourseRelease } from '../../src/courses/StaffCourseRelease.js';
import { ContentFixtureClient as StaffClient } from './ContentFixtureClient.js';
import { preview, entry, receipt, json, OP } from './staffCourseFixture.js';

function release(fetcher: typeof fetch) {
    const onVersion = vi.fn(),
        onChanged = vi.fn(),
        onFailure = vi.fn();
    render(
        <StaffCourseRelease
            api={new StaffClient(withAuthoring(fetcher, receipt.actor_id))}
            entry={entry}
            onBack={vi.fn()}
            onVersion={onVersion}
            onChanged={onChanged}
            onFailure={onFailure}
        />,
    );
    return { onVersion, onChanged, onFailure };
}

describe('verified course release management', () => {
    it('loads and correlates the immutable snapshot before cloning', async () => {
        const fetcher = vi.fn<typeof fetch>().mockResolvedValue(json(preview));
        const { onVersion } = release(fetcher);
        fireEvent.click(await screen.findByRole('button', { name: 'Create new course version' }));
        expect(onVersion).toHaveBeenCalledWith(preview);
        expect(document.querySelector('script')).toBeNull();
    });
    it('never opens a blank new-version draft when snapshot verification fails', async () => {
        const fetcher = vi
            .fn<typeof fetch>()
            .mockResolvedValue(json({ ...preview, digest: 'b'.repeat(64) }));
        const { onVersion } = release(fetcher);
        await screen.findByText(
            'The course snapshot could not be verified. Reload before continuing.',
        );
        expect(
            screen.queryByRole('button', { name: 'Create new course version' }),
        ).not.toBeInTheDocument();
        expect(onVersion).not.toHaveBeenCalled();
    });
    it('requires confirmation, allows cancellation, and retains one command across retries', async () => {
        const fetcher = vi
            .fn<typeof fetch>()
            .mockResolvedValueOnce(json(preview))
            .mockRejectedValueOnce(new TypeError('Network unavailable'))
            .mockImplementation((_path, options) => {
                const body: unknown = JSON.parse(String(options?.body));
                if (typeof body !== 'object' || body === null || Object.keys(body).length !== 0)
                    throw new Error('Malformed test request');
                return Promise.resolve(
                    json({
                        ...receipt,
                        operation_id: '00000000-0000-0000-0000-000000000099',
                        action: 'withdraw',
                    }),
                );
            });
        const { onChanged } = release(fetcher);
        fireEvent.click(await screen.findByRole('button', { name: 'Withdraw course publication' }));
        expect(fetcher).toHaveBeenCalledOnce();
        fireEvent.click(screen.getByRole('button', { name: 'Cancel course withdrawal' }));
        expect(fetcher).toHaveBeenCalledOnce();
        fireEvent.click(screen.getByRole('button', { name: 'Withdraw course publication' }));
        fireEvent.click(screen.getByRole('button', { name: 'Confirm course withdrawal' }));
        await screen.findByText(
            'Withdrawal could not be confirmed. Recover it from this content page or retry the same withdrawal.',
        );
        expect(
            screen.queryByRole('button', { name: 'Cancel course withdrawal' }),
        ).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Confirm course withdrawal' }));
        await waitFor(() => expect(onChanged).toHaveBeenCalledOnce());
        expect(fetcher.mock.calls[1]?.[1]?.body).toBe(fetcher.mock.calls[2]?.[1]?.body);
    });
    it('shows retained withdrawn content and unavailable dependencies without granting access', async () => {
        const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
            json({
                ...preview,
                withdrawn_at: '2026-10-16T00:00:00Z',
                dependencies_available: false,
            }),
        );
        release(fetcher);
        await screen.findByText(
            'This course publication has been withdrawn. Its history is retained.',
        );
        expect(
            screen.queryByRole('button', { name: 'Withdraw course publication' }),
        ).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Create new course version' })).toBeEnabled();
    });
    it('rejects a wrong release identity even when the response shape is valid', async () => {
        const fetcher = vi
            .fn<typeof fetch>()
            .mockResolvedValue(json({ ...preview, release_id: OP }));
        release(fetcher);
        const retry = await screen.findByRole('button', { name: 'Reload course snapshot' });
        expect(retry.closest('thead')).not.toBeNull();
        expect(
            screen.queryByRole('button', { name: 'Create new course version' }),
        ).not.toBeInTheDocument();
    });
});
