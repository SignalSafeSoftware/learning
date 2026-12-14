import type { CategoriesClient } from '@signalsafe/learning-react/authoring/CategoriesPage';
import type { CategoryRecord } from '@signalsafe/learning-core/contracts/authoring/types';
import { sampleRequest } from './sampleRequest.js';

export function createCategoryClient(): CategoriesClient {
    let records: CategoryRecord[] = [
        {
            id: '1',
            key: 'security',
            name: 'Security habits',
            description: 'Recognize and independently verify unexpected requests.',
        },
        {
            id: '2',
            key: 'reporting',
            name: 'Reporting',
            description: 'Report suspicious messages and recover safely.',
        },
    ];
    function field(row: CategoryRecord, key: string): string {
        if (key === 'name' || key === 'key' || key === 'description') return row[key];
        throw new Error(`Unknown category column: ${key}`);
    }
    return {
        categories: (query) =>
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
                                throw new Error(`Unsupported category filter: ${filter.operator}`);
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
        createCategory: (values) =>
            sampleRequest(() => {
                if (records.some((row) => row.key === values.key))
                    throw new Error('This category key already exists.');
                const row = { ...values, id: String(records.length + 1) };
                records = [...records, row];
                return row;
            }),
        updateCategory: (id, values) =>
            sampleRequest(() => {
                if (!records.some((row) => row.id === id)) throw new Error('Category not found.');
                if (records.some((row) => row.id !== id && row.key === values.key))
                    throw new Error('This category key already exists.');
                const row = { ...values, id };
                records = records.map((existing) => (existing.id === id ? row : existing));
                return row;
            }),
    };
}
