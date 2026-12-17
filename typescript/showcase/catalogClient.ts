import type { CollectionPage } from '@signalsafe/learning-core/content/collectionPage';
import type { TableQuery } from '@signalsafe/data-table/configuration';
import { sampleRequest } from './sampleRequest.js';

export function createCatalogClient<
    Row extends Readonly<{ id: string; key: string }>,
    Values extends Readonly<{ key: string }>,
>(
    initial: readonly Row[],
    kind: 'Category' | 'Outcome' | 'Page',
    field: (row: Row, key: string) => string,
    makeRow: (values: Values, id: string, previous?: Row) => Row,
) {
    let records = [...initial];
    const label = kind.toLowerCase();
    return {
        read: (query: TableQuery): Promise<CollectionPage<Row>> =>
            sampleRequest(() => {
                const matching = records.filter((row) =>
                    query.filters.every((filter) => {
                        const value = field(row, filter.column).toLowerCase();
                        const expected = String(filter.value ?? '').toLowerCase();
                        switch (filter.operator) {
                            case 'contains':
                                return value.includes(expected);
                            case 'equals':
                                return value === expected;
                            case 'notEqual':
                                return value !== expected;
                            case 'blank':
                            case 'empty':
                                return value === '';
                            case 'notBlank':
                            case 'notEmpty':
                                return value !== '';
                            case 'lessThan':
                                return value < expected;
                            case 'greaterThan':
                                return value > expected;
                            case 'inRange':
                                return (
                                    value >= expected &&
                                    value <= String(filter.to ?? '').toLowerCase()
                                );
                            default:
                                throw new Error(`Unsupported ${label} filter: ${filter.operator}`);
                        }
                    }),
                );
                const sorted = [...matching].sort((left, right) => {
                    for (const rule of query.sort) {
                        const order = field(left, rule.column).localeCompare(
                            field(right, rule.column),
                        );
                        if (order) return rule.direction === 'desc' ? -order : order;
                    }
                    return left.id.localeCompare(right.id);
                });
                return {
                    items: sorted.slice(
                        query.page * query.pageSize,
                        (query.page + 1) * query.pageSize,
                    ),
                    total: matching.length,
                    page: query.page,
                    pageSize: query.pageSize,
                    links: { first: '', self: '', last: '', next: null, previous: null },
                };
            }),
        create: (values: Values): Promise<Row> =>
            sampleRequest(() => {
                if (records.some((row) => row.key === values.key))
                    throw new Error(`This ${label} key already exists.`);
                const row = makeRow(values, String(records.length + 1));
                records = [...records, row];
                return row;
            }),
        update: (id: string, values: Values): Promise<Row> =>
            sampleRequest(() => {
                const previous = records.find((row) => row.id === id);
                if (!previous) throw new Error(`${kind} not found.`);
                if (records.some((row) => row.id !== id && row.key === values.key))
                    throw new Error(`This ${label} key already exists.`);
                const row = makeRow(values, id, previous);
                records = records.map((existing) => (existing.id === id ? row : existing));
                return row;
            }),
    };
}
