import { AuthoringMemoryHost as MemoryRouter } from './authoringMemoryFixture.js';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { StaffContentLibrary } from '../../src/authoring/StaffContentLibrary.js';
import { ContentFixtureClient as StaffClient } from './ContentFixtureClient.js';
import { json, preview } from './staffCourseFixture.js';
import type { StaffContentEntry } from '@signalsafe/learning-core/contracts/authoring/types';
const ID = '00000000-0000-0000-0000-000000000099';
const RELEASE = '00000000-0000-0000-0000-000000000098';
const now = '2026-01-01T00:00:00Z';
function entry(kind: StaffContentEntry['kind'], draft = false): StaffContentEntry {
    return {
        record_type: draft ? 'draft' : 'release',
        record_id: draft ? ID : RELEASE,
        kind,
        title: draft ? 'Private unfinished' : 'Published example',
        category: 'security',
        version: draft ? null : 1,

        status: draft ? 'Draft' : 'Published',
        updated_at: now,
    };
}
describe('shared staff content table', () => {
    it.each(['scenario', 'lesson', 'course', 'template'] as const)(
        'combines %s drafts and releases with status controls and icon actions',
        async (kind) => {
            const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
                json({
                    items: [entry(kind, true), entry(kind)],
                    total: 2,
                    page: 0,
                    pageSize: 20,
                }),
            );
            render(
                <MemoryRouter>
                    <StaffContentLibrary
                        api={new StaffClient(fetcher)}
                        kind={kind}
                        onFailure={vi.fn()}
                    />
                </MemoryRouter>,
            );
            await screen.findByRole('link', { name: 'Edit draft Private unfinished' });
            expect(
                screen.getByRole('link', { name: 'View Published example, version 1' }),
            ).toBeInTheDocument();
            expect(screen.getByRole('button', { name: 'Filter Status' })).toBeInTheDocument();
            if (kind === 'template') {
                expect(
                    screen.getByRole('link', { name: 'Edit Published example, version 1' }),
                ).toBeInTheDocument();
            }
            if (kind === 'scenario') {
                expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
                expect(
                    screen.queryByRole('button', { name: /^Edit lessons/ }),
                ).not.toBeInTheDocument();
                expect(screen.getByRole('button', { name: 'Create scenario' })).toBeInTheDocument();
            }
            const firstUrl = new URL(String(fetcher.mock.calls[0]?.[0]), 'http://local.test');
            expect(firstUrl.pathname).toBe(`/api/content/${kind}/`);
            expect(firstUrl.searchParams.get('page')).toBe('0');
            expect(firstUrl.searchParams.get('pageSize')).toBe('20');
            expect(firstUrl.searchParams.get('order[title]')).toBe('asc');
            expect(fetcher.mock.calls[0]?.[1]?.method).toBe('GET');
            expect(fetcher.mock.calls[0]?.[1]?.body).toBeUndefined();
            fireEvent.click(
                screen.getByRole('button', {
                    name: kind === 'scenario' ? 'Sort Scenario' : 'Sort Name',
                }),
            );
            await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
            expect(
                new URL(String(fetcher.mock.calls[1]?.[0]), 'http://local.test').searchParams.get(
                    'order[title]',
                ),
            ).toBe('desc');
        },
    );
    it('opens a private course draft through its existing recovery transport and returns without losing the listing', async () => {
        const row = entry('course', true);
        const fetcher = vi.fn<typeof fetch>().mockImplementation(async (path) => {
            if (String(path).includes('/content/'))
                return json({ items: [row], total: 1, page: 0, pageSize: 20 });
            if (String(path).endsWith(`/authoring-drafts/${ID}/`))
                return json({
                    draft_id: ID,
                    actor_id: '43001',

                    state: 'editing',
                    document: {
                        kind: 'course',
                        source_release_id: null,
                        course_id: RELEASE,
                        name: row.title,
                        version: '1',
                        steps: [],
                    },
                    command: null,
                    receipt: null,
                    created_at: now,
                    updated_at: now,
                });
            throw new Error('Unexpected request');
        });
        render(
            <MemoryRouter>
                <StaffContentLibrary
                    api={new StaffClient(fetcher)}
                    kind="course"
                    onFailure={vi.fn()}
                />
            </MemoryRouter>,
        );
        fireEvent.click(await screen.findByRole('link', { name: 'Edit draft Private unfinished' }));
        await screen.findByRole('button', { name: 'Save course draft' });
        expect(screen.getByLabelText('Course name')).toHaveValue(row.title);
        fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
        const returned = await screen.findByRole('link', {
            name: 'Edit draft Private unfinished',
        });
        await waitFor(() => expect(returned).toHaveFocus());
    });
});

it('retains published preview but omits authoring actions for a read-only capability', async () => {
    const api = new StaffClient(
        vi
            .fn<typeof fetch>()
            .mockResolvedValue(json({ items: [entry('course')], total: 1, page: 0, pageSize: 20 })),
    );
    vi.spyOn(api, 'coursePreview').mockResolvedValue(preview);
    const { unmount } = render(
        <MemoryRouter>
            <StaffContentLibrary api={api} kind="course" canAuthor={false} onFailure={vi.fn()} />
        </MemoryRouter>,
    );
    expect(
        await screen.findByRole('link', { name: 'View Published example, version 1' }),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Create course' })).not.toBeInTheDocument();
    expect(
        screen.queryByRole('link', { name: 'Edit Published example, version 1' }),
    ).not.toBeInTheDocument();
    unmount();
    render(
        <MemoryRouter initialEntries={[`/courses/releases/${RELEASE}/preview`]}>
            <StaffContentLibrary api={api} kind="course" canAuthor={false} onFailure={vi.fn()} />
        </MemoryRouter>,
    );
    await waitFor(() =>
        expect(screen.getByRole('heading', { name: 'Security course' })).toBeVisible(),
    );
    expect(
        screen.queryByRole('button', { name: 'Create new course version' }),
    ).not.toBeInTheDocument();
    expect(
        screen.queryByRole('button', { name: 'Withdraw course publication' }),
    ).not.toBeInTheDocument();
});

it('does not mount an authoring form when a read-only user opens its route', async () => {
    const api = new StaffClient(
        vi
            .fn<typeof fetch>()
            .mockResolvedValue(json({ items: [], total: 0, page: 0, pageSize: 20 })),
    );
    const dependencies = vi.spyOn(api, 'courseDependency');
    render(
        <MemoryRouter initialEntries={['/courses/new/edit/properties']}>
            <StaffContentLibrary api={api} kind="course" canAuthor={false} onFailure={vi.fn()} />
        </MemoryRouter>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
        'You do not have permission to author this content.',
    );
    expect(dependencies).not.toHaveBeenCalled();
});
