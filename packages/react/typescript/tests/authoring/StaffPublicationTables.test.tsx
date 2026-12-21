import { StaffContentLibrary } from '../../src/authoring/StaffContentLibrary.js';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AuthoringMemoryHost as MemoryRouter } from './authoringMemoryFixture.js';
import { expect, it, vi } from 'vitest';
import { ContentFixtureClient as StaffClient } from './ContentFixtureClient.js';
import { entry as course, json } from './staffCourseFixture.js';
import { entry as lesson } from './staffLessonFixture.js';
import { scenarioBody } from './staffScenarioFixture.js';
import { templateBody } from './staffTemplateFixture.js';

const template = templateBody();
const scenario = scenarioBody;
const cases = [
    { kind: 'courses', row: course, title: 'Name', column: 'title' },
    {
        kind: 'lessons',
        row: lesson,
        title: 'Name',
        column: 'title',
    },
    {
        kind: 'simulators',
        row: {
            release_id: template.release_id,
            template_id: template.template_id,
            version: 1,
            name: template.name,
            key: template.key,
            channel: template.channel,
            published_at: template.published_at,
            withdrawn_at: null,
            digest: 'a'.repeat(64),
        },
        title: 'Name',
        column: 'title',
    },
    {
        kind: 'scenarios',
        row: {
            release_id: scenario.release_id,
            scenario_id: scenario.scenario_id,
            version: scenario.version,
            title: scenario.title,
            slug: scenario.slug,
            category: scenario.category,
            difficulty: scenario.difficulty,
            published_at: scenario.published_at,
            withdrawn_at: null,
            digest: 'a'.repeat(64),
        },
        title: 'Scenario',
        column: 'title',
    },
];

it.each(cases)(
    'sends native sorting/filtering to the $kind server query and clears filters',
    async ({ kind, row, title, column }) => {
        const fetcher = vi.fn<typeof fetch>(async (url, options) => {
            expect(options?.method).toBe('GET');
            expect(options?.body).toBeUndefined();
            const params = new URL(String(url), 'http://local.test').searchParams;
            const pageSize = Number(params.get('pageSize'));
            const pageNumber = Number(params.get('page')) * pageSize;
            return json({
                items: [
                    {
                        record_type: 'release',
                        record_id: row.release_id,
                        kind: kind.slice(0, -1),
                        title: 'name' in row ? row.name : row.title,
                        category:
                            'category' in row ? row.category : 'channel' in row ? row.channel : '',
                        version: row.version,

                        status: row.withdrawn_at ? 'Withdrawn' : 'Published',
                        updated_at: row.published_at,
                    },
                ],
                total: 1,
                page: pageNumber,
                pageSize,
            });
        });
        render(
            <MemoryRouter>
                <StaffContentLibrary
                    kind={
                        kind === 'courses'
                            ? 'course'
                            : kind === 'lessons'
                              ? 'lesson'
                              : kind === 'simulators'
                                ? 'template'
                                : 'scenario'
                    }
                    api={new StaffClient(fetcher)}
                    onFailure={vi.fn()}
                />
            </MemoryRouter>,
        );
        const sort = await screen.findByRole('button', { name: `Sort ${title}` });
        // The grid changes many cells while loading. Observe the action buttons only.
        const toolbar = screen.getByRole('group', { name: / Actions$/ });
        const actions = within(toolbar);
        const waitForRefresh = () =>
            waitFor(
                () => expect(actions.getByRole('button', { name: /^Refresh$/ })).toBeEnabled(),
                {
                    container: toolbar,
                },
            );
        await waitForRefresh();
        fireEvent.click(sort);
        await waitFor(() =>
            expect(
                new URL(
                    String(fetcher.mock.calls.at(-1)?.[0]),
                    'http://local.test',
                ).searchParams.get(`order[${column}]`),
            ).toBe('desc'),
        );
        expect(new URL(String(fetcher.mock.calls.at(-1)?.[0]), 'http://local.test').pathname).toBe(
            `/api/content/${kind === 'simulators' ? 'template' : kind.slice(0, -1)}/`,
        );
        expect(fetcher.mock.calls.at(-1)?.[1]?.method).toBe('GET');
        await waitForRefresh();
        fireEvent.click(screen.getByRole('button', { name: `Filter ${title}` }));
        fireEvent.input(await screen.findByRole('textbox', { name: `${title} Filter Value` }), {
            target: { value: ' Ω %_ ' },
        });
        fireEvent.click(screen.getByRole('button', { name: /^Apply$/ }));
        await waitFor(() => {
            const params = new URL(String(fetcher.mock.calls.at(-1)?.[0]), 'http://local.test')
                .searchParams;
            expect(params.get('page')).toBe('0');
            expect(params.get(`${column}[contains]`)).toBe(' Ω %_ ');
        });
        const clearFilters = () => actions.getByRole('button', { name: 'Clear filters' });
        await waitFor(() => expect(clearFilters()).toBeEnabled(), { container: toolbar });
        fireEvent.click(clearFilters());
        await waitFor(() => expect(clearFilters()).toBeDisabled(), { container: toolbar });
    },
);
