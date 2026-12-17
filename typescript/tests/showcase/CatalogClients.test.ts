import { describe, expect, it } from 'vitest';
import type { TableFilter, TableQuery } from '@signalsafe/data-table/configuration';
import { createCategoryClient } from '../../showcase/categoryClient.js';
import { createPageClient } from '../../showcase/pageClient.js';
import { createOutcomeClient } from '../../showcase/outcomeClient.js';

const query = (
    filters: readonly TableFilter[] = [],
    sort: TableQuery['sort'] = [],
): TableQuery => ({ page: 0, pageSize: 100, filters, sort });
const catalogues = [
    {
        name: 'pages',
        create() {
            const api = createPageClient();
            return {
                read: api.pages,
                create: (key: string, name: string, detail: string) =>
                    api.createPage({
                        key,
                        name,
                        content: detail,
                        url: 'https://example.test/page',
                        categories: [],
                    }),
                update: (id: string, key: string, name: string, detail: string) =>
                    api.updatePage(id, {
                        key,
                        name,
                        content: detail,
                        url: 'https://example.test/page',
                        categories: [],
                    }),
                detail: 'content',
            };
        },
    },
    {
        name: 'categories',
        create() {
            const api = createCategoryClient();
            return {
                read: api.categories,
                create: (key: string, name: string, detail: string) =>
                    api.createCategory({ key, name, description: detail }),
                update: (id: string, key: string, name: string, detail: string) =>
                    api.updateCategory(id, { key, name, description: detail }),
                detail: 'description',
            };
        },
    },
    {
        name: 'outcomes',
        create() {
            const api = createOutcomeClient();
            return {
                read: api.outcomes,
                create: (key: string, name: string, detail: string) =>
                    api.createOutcome({ key, name, color: detail, position: 0, text_color: null }),
                update: (id: string, key: string, name: string, detail: string) =>
                    api.updateOutcome(id, {
                        key,
                        name,
                        color: detail,
                        position: 0,
                        text_color: null,
                    }),
                detail: 'color',
            };
        },
    },
];

for (const catalogue of catalogues)
    describe(`${catalogue.name} sample persistence`, () => {
        it('creates independent sessions, rejects key conflicts and keeps update identity', async () => {
            const api = catalogue.create();
            const initial = await api.read(query());
            expect(initial.total).toBeGreaterThan(1);
            expect(initial).toMatchObject({
                links: { first: '', self: '', last: '', next: null, previous: null },
            });
            const added = await api.create('audit-empty', '', '');
            const next = await api.create('audit-z', 'Zebra', 'detail');
            await expect(api.create('audit-z', 'Duplicate', '')).rejects.toThrow(
                'key already exists',
            );
            await expect(api.update('missing', 'audit-z', '', '')).rejects.toThrow('not found');
            await expect(api.update(added.id, next.key, '', '')).rejects.toThrow(
                'key already exists',
            );
            expect(await api.update(added.id, added.key, 'Alpha', 'changed')).toMatchObject({
                id: added.id,
                name: 'Alpha',
            });
            const sorted = await api.read(query([], [{ column: 'name', direction: 'desc' }]));
            expect(sorted.items[0]?.name).toBe('Zebra');
            const page = await api.read({
                ...query([], [{ column: 'key', direction: 'asc' }]),
                page: 1,
                pageSize: 1,
            });
            expect(page.items).toHaveLength(1);
            expect(page.total).toBe(initial.total + 2);
            expect((await catalogue.create().read(query())).total).toBe(initial.total);
        });

        it('evaluates every supported scalar filter, tie ordering and invalid query boundaries', async () => {
            const api = catalogue.create();
            const empty = await api.create('aaa-audit', '', '');
            const alpha = await api.create('aab-audit', 'Alpha', 'blue');
            const same = await api.create('aac-audit', 'Alpha', 'blue');
            const zulu = await api.create('aad-audit', 'Zulu', 'zebra');
            const cases: ReadonlyArray<
                Readonly<{ filter: TableFilter; match: readonly string[] }>
            > = [
                {
                    filter: { column: 'name', operator: 'contains', value: 'aLPH' },
                    match: [alpha.id, same.id],
                },
                {
                    filter: { column: 'name', operator: 'equals', value: 'alpha' },
                    match: [alpha.id, same.id],
                },
                {
                    filter: { column: 'name', operator: 'notEqual', value: 'alpha' },
                    match: [empty.id, zulu.id],
                },
                { filter: { column: 'name', operator: 'blank' }, match: [empty.id] },
                { filter: { column: 'name', operator: 'empty', value: null }, match: [empty.id] },
                {
                    filter: { column: 'name', operator: 'notBlank' },
                    match: [alpha.id, same.id, zulu.id],
                },
                {
                    filter: { column: 'name', operator: 'notEmpty' },
                    match: [alpha.id, same.id, zulu.id],
                },
                {
                    filter: { column: 'name', operator: 'lessThan', value: 'm' },
                    match: [empty.id, alpha.id, same.id],
                },
                {
                    filter: { column: 'name', operator: 'greaterThan', value: 'm' },
                    match: [zulu.id],
                },
                {
                    filter: { column: 'name', operator: 'inRange', value: 'alpha', to: 'alpha' },
                    match: [alpha.id, same.id],
                },
                { filter: { column: 'name', operator: 'inRange', value: 'alpha' }, match: [] },
            ];
            for (const { filter, match } of cases) {
                const page = await api.read(
                    query([{ column: 'key', operator: 'contains', value: '-audit' }, filter]),
                );
                expect(
                    page.items.map((row) => row.id),
                    JSON.stringify(filter),
                ).toEqual(match);
            }
            expect(
                (
                    await api.read(
                        query(
                            [{ column: api.detail, operator: 'equals', value: 'blue' }],
                            [
                                { column: 'name', direction: 'asc' },
                                { column: 'key', direction: 'desc' },
                            ],
                        ),
                    )
                ).items.map((row) => row.id),
            ).toEqual([same.id, alpha.id]);
            expect(
                (
                    await api.read(
                        query(
                            [{ column: 'key', operator: 'contains', value: '-audit' }],
                            [{ column: 'name', direction: 'asc' }],
                        ),
                    )
                ).items.map((row) => row.id),
            ).toEqual([empty.id, alpha.id, same.id, zulu.id]);
            await expect(
                api.read(query([{ column: 'missing', operator: 'equals', value: '' }])),
            ).rejects.toThrow('Unknown');
            await expect(
                Reflect.apply(api.read, undefined, [
                    { ...query(), filters: [{ column: 'name', operator: 'unsupported' }] },
                ]),
            ).rejects.toThrow('Unsupported');
        });
    });

it('filters Page URLs and categories and preserves omitted categories during example updates', async () => {
    const api = createPageClient();
    const selected = await api.pages(
        query([
            { column: 'url', operator: 'contains', value: '/welcome' },
            { column: 'categories', operator: 'equals', value: 'security' },
        ]),
    );
    expect(selected.items).toHaveLength(1);
    const existing = selected.items[0];
    if (!existing) throw new Error('Missing example page');
    const updated = await api.updatePage(existing.id, {
        key: existing.key,
        name: 'Saved welcome',
        content: '# Saved',
        url: existing.url,
    });
    expect(updated.categories).toEqual(['security']);
    const created = await api.createPage({
        key: 'without-categories',
        name: 'New page',
        content: '',
        url: 'https://example.test/new',
    });
    expect(created.categories).toEqual([]);
});
