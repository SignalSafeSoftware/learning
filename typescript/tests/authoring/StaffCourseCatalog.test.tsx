import { AuthoringMemoryHost as MemoryRouter } from './authoringMemoryFixture.js';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { StaffContentLibrary } from '../../src/authoring/StaffContentLibrary.js';
import { withContentResponses } from './staffContentFixture.js';
import { ContentFixtureClient as StaffClient } from './ContentFixtureClient.js';
import { page, preview, json } from './staffCourseFixture.js';

describe('staff course catalogue adoption', () => {
    it('opens verified details and restores row focus after returning', async () => {
        const fetcher = vi
            .fn<typeof fetch>()
            .mockResolvedValueOnce(json(page))
            .mockResolvedValueOnce(json(preview))
            .mockResolvedValueOnce(json(preview))
            .mockResolvedValueOnce(json(page));
        render(
            <MemoryRouter>
                <StaffContentLibrary
                    kind="course"
                    api={new StaffClient(withContentResponses(fetcher, 'course'))}
                    onFailure={vi.fn()}
                />
            </MemoryRouter>,
        );
        fireEvent.click(
            await screen.findByRole('link', { name: 'View Security course, version 1' }),
        );
        const details = await screen.findByLabelText('Course publication details');
        await within(details).findByRole('button', { name: 'Create new course version' });
        fireEvent.click(within(details).getByRole('button', { name: 'Back to courses' }));
        await waitFor(() =>
            expect(
                screen.getByRole('link', { name: 'View Security course, version 1' }),
            ).toHaveFocus(),
        );
    });
    it('opens the existing course editor directly from the pencil action', async () => {
        const fetcher = vi.fn<typeof fetch>(async (input) => {
            const path = String(input).split('?')[0];
            if (path === '/api/content/course/') return json(page);
            if (path === '/api/categories/')
                return json({ items: [], total: 0, page: 0, pageSize: 100 });
            if (path === '/api/courses/' + page.items[0].release_id + '/') return json(preview);
            throw new Error('Unexpected catalogue request ' + String(input));
        });
        const onFailure = vi.fn();
        render(
            <MemoryRouter>
                <StaffContentLibrary
                    kind="course"
                    api={new StaffClient(withContentResponses(fetcher, 'course'))}
                    onFailure={onFailure}
                />
            </MemoryRouter>,
        );
        fireEvent.click(
            await screen.findByRole('link', { name: 'Edit Security course, version 1' }),
        );
        expect(
            await screen.findByRole('heading', { name: 'Create course version' }),
        ).toBeInTheDocument();
        expect(screen.getByLabelText('Course name')).toHaveValue('Security course');
        expect(screen.getByRole('button', { name: 'Save course draft' })).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
        await waitFor(() =>
            expect(
                screen.getByRole('link', { name: 'Edit Security course, version 1' }),
            ).toHaveFocus(),
        );
        expect(onFailure).not.toHaveBeenCalled();
        expect(fetcher.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false);
    });
    it('does not fabricate an empty catalogue after a failed read', async () => {
        const fetcher = vi.fn<typeof fetch>().mockRejectedValue(new TypeError('Unavailable'));
        render(
            <MemoryRouter>
                <StaffContentLibrary
                    kind="course"
                    api={new StaffClient(withContentResponses(fetcher, 'course'))}
                    onFailure={vi.fn()}
                />
            </MemoryRouter>,
        );
        await screen.findByText('Could not load this list. Check the notice above, then retry.');
        expect(screen.queryByText('No course publications on this page.')).not.toBeInTheDocument();
    });
    it('clears old catalogue rows before loading another page', async () => {
        const fetcher = vi
            .fn<typeof fetch>()
            .mockResolvedValueOnce(
                json({
                    ...page,
                    total: 21,
                    items: Array.from({ length: 20 }, (_, index) => ({
                        ...page.items[0],
                        release_id:
                            '00000000-0000-0000-0000-' + String(index + 2).padStart(12, '0'),
                        name: index === 0 ? page.items[0].name : 'Other release ' + index,
                    })),
                }),
            )
            .mockResolvedValueOnce(
                json({
                    items: [
                        {
                            ...page.items[0],
                            release_id: '00000000-0000-0000-0000-000000000099',
                            name: 'Last course',
                        },
                    ],
                    total: 21,
                    page: 1,
                    pageSize: 20,
                }),
            );
        render(
            <MemoryRouter>
                <StaffContentLibrary
                    kind="course"
                    api={new StaffClient(withContentResponses(fetcher, 'course'))}
                    onFailure={vi.fn()}
                />
            </MemoryRouter>,
        );
        await screen.findByRole('link', { name: 'View Security course, version 1' });
        fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
        expect(
            screen.queryByRole('link', { name: 'View Security course, version 1' }),
        ).not.toBeInTheDocument();
        await screen.findByRole('link', { name: 'View Last course, version 1' });
        expect(fetcher.mock.calls[1]?.[0]).toBe(
            '/api/content/course/?page=1&pageSize=20&order%5Btitle%5D=asc',
        );
        expect(fetcher.mock.calls[1]?.[1]?.method).toBe('GET');
        expect(fetcher.mock.calls[1]?.[1]?.body).toBeUndefined();
    });
    it('keeps preview failure separate from starting an empty version draft', async () => {
        const fetcher = vi
            .fn<typeof fetch>()
            .mockResolvedValueOnce(json(page))
            .mockRejectedValueOnce(new TypeError('Unavailable'));
        render(
            <MemoryRouter>
                <StaffContentLibrary
                    kind="course"
                    api={new StaffClient(withContentResponses(fetcher, 'course'))}
                    onFailure={vi.fn()}
                />
            </MemoryRouter>,
        );
        fireEvent.click(
            await screen.findByRole('link', { name: 'View Security course, version 1' }),
        );
        await screen.findByText('Could not load course release.');
        expect(screen.queryByLabelText('Course name')).not.toBeInTheDocument();
    });
});
