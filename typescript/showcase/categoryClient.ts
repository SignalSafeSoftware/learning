import type { CategoriesClient } from '@signalsafe/learning-react/authoring/CategoriesPage';
import type {
    CategoryRecord,
    CategoryValues,
} from '@signalsafe/learning-core/contracts/authoring/types';
import { createCatalogClient } from './catalogClient.js';

export function createCategoryClient(): CategoriesClient {
    const records: CategoryRecord[] = [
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
    const client = createCatalogClient<CategoryRecord, CategoryValues>(
        records,
        'Category',
        field,
        (values, id) => ({ ...values, id }),
    );
    return {
        categories: client.read,
        createCategory: client.create,
        updateCategory: client.update,
    };
}
