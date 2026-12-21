import { AuthoringMemoryHost as MemoryRouter } from './authoringMemoryFixture.js';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { StaffContentLibrary } from '../../src/authoring/StaffContentLibrary.js';
import { ContentFixtureClient as StaffClient } from './ContentFixtureClient.js';
import { preview, receipt, json, publication } from './staffCourseFixture.js';

const ID = '00000000-0000-0000-0000-000000000099';
const record = {
    draft_id: ID,
    actor_id: receipt.actor_id,

    state: 'editing',
    document: {
        kind: 'course',
        source_release_id: preview.release_id,
        course_id: preview.course_id,
        name: 'Saved next course',
        version: '2',
        steps: preview.steps,
    },
    command: null,
    receipt: null,
    created_at: publication.published_at,
    updated_at: publication.published_at,
};
const entry = {
    record_type: 'draft',
    record_id: ID,
    kind: 'course',
    title: record.document.name,
    category: '',
    version: null,

    status: 'Draft',
    updated_at: publication.published_at,
};

describe('staff-owned saved draft catalogue', () => {
    it('loads exact draft and immutable source before opening the existing editor', async () => {
        const fetcher = vi
            .fn<typeof fetch>()
            .mockResolvedValueOnce(json({ items: [entry], page: 0, pageSize: 20, total: 1 }))
            .mockResolvedValueOnce(json(record))
            .mockResolvedValueOnce(json(preview))
            .mockResolvedValueOnce(json({ items: [], page: 0, pageSize: 100, total: 0 }));
        render(
            <MemoryRouter>
                <StaffContentLibrary
                    kind="course"
                    api={new StaffClient(fetcher)}
                    onFailure={vi.fn()}
                />
            </MemoryRouter>,
        );
        fireEvent.click(await screen.findByRole('link', { name: 'Edit draft Saved next course' }));
        expect(await screen.findByLabelText('Course name')).toHaveValue('Saved next course');
        expect(screen.getByLabelText('Course version')).toHaveValue('2');
        expect(fetcher.mock.calls.map(([path]) => String(path))).toEqual([
            '/api/content/course/?page=0&pageSize=20&order%5Btitle%5D=asc',
            `/api/authoring-drafts/${ID}/`,
            `/api/courses/${preview.release_id}/`,
            '/api/categories/?page=0&pageSize=100&order%5Bname%5D=asc',
        ]);
        expect(fetcher.mock.calls.map(([, options]) => options?.method)).toEqual([
            'GET',
            'GET',
            'GET',
            'GET',
        ]);
    });
    it('shows an explicit retry after a failed catalogue read without exposing stale drafts', async () => {
        const fetcher = vi
            .fn<typeof fetch>()
            .mockRejectedValueOnce(new TypeError('offline'))
            .mockResolvedValueOnce(json({ items: [], page: 0, pageSize: 20, total: 0 }));
        const failure = vi.fn();
        render(
            <MemoryRouter>
                <StaffContentLibrary
                    kind="course"
                    api={new StaffClient(fetcher)}
                    onFailure={failure}
                />
            </MemoryRouter>,
        );
        await screen.findByRole('alert');
        expect(failure).toHaveBeenCalledOnce();
        fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
        await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
        await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    });
});
