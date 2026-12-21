import type { CollectionPage } from '@signalsafe/learning-core/content/collectionPage';
import type {
    CategoryRecord,
    CategoryValues,
} from '@signalsafe/learning-core/contracts/authoring/types';
import {
    zCategoryRecord,
    zCategoryValues,
} from '@signalsafe/learning-core/contracts/authoring/zod';
import { MarkdownEditor } from '@signalsafe/content-editor-react/MarkdownEditor';
import { textColumn } from '@signalsafe/platform-react/tableColumns';
import type { TableQuery } from '@signalsafe/data-table/configuration';
import { CatalogPage } from './CatalogPage.js';
import type { CatalogFields } from './CatalogPage.js';

export type CategoriesClient = Readonly<{
    categories: (
        query: TableQuery,
        signal?: AbortSignal,
    ) => Promise<CollectionPage<CategoryRecord>>;
    createCategory: (values: CategoryValues) => Promise<CategoryRecord>;
    updateCategory: (id: string, values: CategoryValues) => Promise<CategoryRecord>;
}>;
const empty: CategoryValues = { key: '', name: '', description: '' };
const columns = [
    textColumn<CategoryRecord>('name', 'Name', (row) => row.name),
    textColumn<CategoryRecord>('key', 'Key', (row) => row.key),
    textColumn<CategoryRecord>('description', 'Description', (row) => row.description),
];
function recordValues(category: CategoryRecord): CategoryValues {
    return { key: category.key, name: category.name, description: category.description };
}
function parseValues(values: CategoryValues): CategoryValues | null {
    const result = zCategoryValues.safeParse(values);
    return result.success ? result.data : null;
}
function CategoryFields({ values, setValues, busy }: CatalogFields<CategoryValues>) {
    return (
        <MarkdownEditor
            label="Category description"
            markdown={values.description}
            disabled={busy}
            onChange={(description) => setValues((value) => ({ ...value, description }))}
        />
    );
}
export function CategoriesPage({
    api,
    onFailure,
    canEdit = true,
}: Readonly<{
    api: CategoriesClient;
    canEdit?: boolean;
    onFailure: (error: unknown) => void;
}>) {
    return (
        <CatalogPage<CategoryRecord, CategoryValues>
            catalog="category"
            canEdit={canEdit}
            onFailure={onFailure}
            empty={empty}
            columns={columns}
            recordValues={recordValues}
            parseValues={parseValues}
            parseRow={zCategoryRecord.parse}
            invalidNotice="Enter a category key and name, and keep the description within 16,000 characters."
            read={(query, signal) => api.categories(query, signal)}
            create={(values) => api.createCategory(values)}
            update={(id, values) => api.updateCategory(id, values)}
            renderFields={(props) => <CategoryFields {...props} />}
        />
    );
}
