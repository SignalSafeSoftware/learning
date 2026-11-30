import { AuthoringMemoryHost as MemoryRouter } from './authoringMemoryFixture.js';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { StaffContentLibrary } from '../../src/authoring/StaffContentLibrary.js';
import { withContentResponses } from './staffContentFixture.js';
import { ContentFixtureClient as StaffClient } from './ContentFixtureClient.js';
import { entry, preview, json } from './staffLessonFixture.js';
const publication = {
    release_id: entry.release_id,
    lesson_id: entry.lesson_id,
    version: entry.version,
    key: entry.key,
    title: entry.title,
    category: entry.category,
    estimated_minutes: entry.estimated_minutes,
    published_at: entry.published_at,
    withdrawn_at: entry.withdrawn_at,
    digest: entry.digest,
};
const page = {
    items: [publication] satisfies [typeof publication],
    total: 1,
    page: 0,
    pageSize: 20,
};
function mount(fetcher: typeof fetch) {
    const onFailure = vi.fn();
    const result = render(
        <MemoryRouter>
            <StaffContentLibrary
                kind="lesson"
                api={new StaffClient(withContentResponses(fetcher, 'lesson'))}
                onFailure={onFailure}
            />
        </MemoryRouter>,
    );
    return { ...result, onFailure };
}
describe('standalone staff lesson publications', () => {
    it('shows useful lesson properties without technical identities or topic snapshots', async () => {
        const fetcher = vi
            .fn<typeof fetch>()
            .mockImplementation(async (url) =>
                json(String(url).includes('/content/lesson/?') ? page : preview),
            );
        mount(fetcher);
        fireEvent.click(
            await screen.findByRole('link', { name: 'View Verify requests, version 1' }),
        );
        await screen.findByRole('button', { name: 'Create next version' });
        const properties = screen.getByRole('table', { name: 'Lesson properties' });
        expect(await screen.findByRole('button', { name: 'Play' })).toBeVisible();
        fireEvent.click(screen.getByRole('button', { name: 'Play' }));
        expect(await screen.findByRole('button', { name: 'Pause' })).toBeVisible();
        fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
        for (const label of ['Categories', 'Estimated minutes', 'Published', 'Description']) {
            expect(properties).toHaveTextContent(label);
        }
        for (const label of ['Content digest', 'Lesson identity', 'Release identity']) {
            expect(properties).not.toHaveTextContent(label);
        }
        expect(
            screen.queryByRole('button', { name: 'Back from lesson release' }),
        ).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /topic snapshots/i })).not.toBeInTheDocument();
        expect(fetcher.mock.calls.some(([url]) => String(url).endsWith('/topics/'))).toBe(false);
    });
    it('edits a lesson from its row without selection or relationship controls', async () => {
        const fetcher = vi.fn<typeof fetch>().mockImplementation(async (url) => {
            if (String(url).endsWith('/topics/'))
                return json({
                    release_id: entry.release_id,
                    lesson_id: entry.lesson_id,
                    version: entry.version,
                    digest: entry.digest,
                    topics: [],
                });
            return json(String(url).includes('/content/lesson/?') ? page : preview);
        });
        mount(fetcher);
        const edit = await screen.findByRole('link', { name: 'Edit Verify requests, version 1' });
        expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /^Edit courses/ })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /^Edit scenarios/ })).not.toBeInTheDocument();
        fireEvent.click(edit);
        fireEvent.click(await screen.findByRole('tab', { name: 'Settings' }));
        expect(await screen.findByLabelText('Lesson title')).toHaveValue('Verify requests');
        fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
        await waitFor(() =>
            expect(
                screen.getByRole('link', { name: 'Edit Verify requests, version 1' }),
            ).toHaveFocus(),
        );
        expect(fetcher.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false);
    });
    it('clears old rows before paging and supports bounded navigation', async () => {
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
                        title: index === 0 ? page.items[0].title : 'Other release ' + index,
                    })),
                }),
            )
            .mockResolvedValueOnce(
                json({
                    items: [
                        {
                            ...page.items[0],
                            release_id: '00000000-0000-0000-0000-000000000099',
                            title: 'Last lesson',
                        },
                    ],
                    total: 21,
                    page: 1,
                    pageSize: 20,
                }),
            );
        mount(fetcher);
        await screen.findByRole('link', { name: 'View Verify requests, version 1' });
        fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
        expect(screen.queryByRole('link', { name: 'View Verify requests, version 1' })).toBeNull();
        await screen.findByRole('link', { name: 'View Last lesson, version 1' });
        expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();
        expect(fetcher.mock.calls[1]?.[0]).toBe(
            '/api/content/lesson/?page=1&pageSize=20&order%5Btitle%5D=asc',
        );
        expect(fetcher.mock.calls[1]?.[1]?.method).toBe('GET');
        expect(fetcher.mock.calls[1]?.[1]?.body).toBeUndefined();
    });
    it('reports read failure and permits explicit reload without fabricating empty results', async () => {
        const fetcher = vi
            .fn<typeof fetch>()
            .mockRejectedValueOnce(new TypeError('Offline'))
            .mockResolvedValueOnce(json(page));
        const { onFailure } = mount(fetcher);
        await screen.findByText('Could not load this list. Check the notice above, then retry.');
        expect(screen.queryByText('No lesson publications on this page.')).toBeNull();
        expect(onFailure).toHaveBeenCalledOnce();
        fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
        await screen.findByRole('link', { name: 'View Verify requests, version 1' });
    });
    it('shows withdrawal and category without exposing entitlement controls', async () => {
        mount(
            vi.fn<typeof fetch>().mockResolvedValue(
                json({
                    ...page,
                    items: [{ ...publication, withdrawn_at: '2026-10-17T00:00:00Z' }],
                }),
            ),
        );
        await screen.findByText('security');
        expect(screen.getByText('Withdrawn')).toBeInTheDocument();
        expect(screen.queryByRole('checkbox')).toBeNull();
    });
    it('opens the publication form and loads categories without publishing', async () => {
        const fetcher = vi.fn<typeof fetch>().mockImplementation(async (input) =>
            String(input).includes('/categories/')
                ? json({
                      items: [],
                      total: 0,
                      page: 0,
                      pageSize: 100,
                      links: {
                          self: String(input),
                          first: String(input),
                          last: String(input),
                          next: null,
                          previous: null,
                      },
                  })
                : json(page),
        );
        mount(fetcher);
        await screen.findByRole('link', { name: 'View Verify requests, version 1' });
        fireEvent.click(screen.getByRole('button', { name: 'Create lesson' }));
        expect(await screen.findByRole('form', { name: 'Lesson draft' })).toBeInTheDocument();
        fireEvent.click(screen.getByRole('tab', { name: 'Settings' }));
        await waitFor(() =>
            expect(screen.getByRole('combobox', { name: 'Categories' })).toBeEnabled(),
        );
        expect(fetcher).toHaveBeenCalledTimes(2);
        expect(fetcher.mock.calls.every(([, options]) => options?.method === 'GET')).toBe(true);
    });
});
