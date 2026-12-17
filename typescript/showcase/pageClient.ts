import type { PagesClient } from '@signalsafe/learning-react/pages/PagesPage';
import type { PageRecord, PageValues } from '@signalsafe/learning-core/contracts/authoring/types';
import { createCatalogClient } from './catalogClient.js';

/** Volatile examples use the same catalog and content editor as authenticated hosts. */
export function createPageClient(): PagesClient {
    const records: PageRecord[] = [
        {
            id: '1',
            key: 'welcome',
            name: 'Welcome page',
            url: 'https://example.test/welcome',
            content: '# Welcome\n\nEdit this fictional page with the content editor.',
            categories: ['security'],
        },
        {
            id: '2',
            key: 'verification-guide',
            name: 'Verification guide',
            url: 'https://example.test/verify',
            content: '# Verify independently\n\nUse a trusted contact method before responding.',
            categories: ['reporting'],
        },
    ];
    function field(row: PageRecord, key: string): string {
        if (key === 'name' || key === 'key' || key === 'url' || key === 'content') return row[key];
        if (key === 'categories') return row.categories.join(', ');
        throw new Error(`Unknown page column: ${key}`);
    }
    const client = createCatalogClient<PageRecord, PageValues>(
        records,
        'Page',
        field,
        (values, id, previous) => ({
            ...values,
            id,
            categories: values.categories ?? previous?.categories ?? [],
        }),
    );
    return { pages: client.read, createPage: client.create, updatePage: client.update };
}
