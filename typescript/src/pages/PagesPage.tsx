import { flushSync } from 'react-dom';
import { CategoriesSelect } from '../authoring/CategoriesSelect.js';
import type { CategoriesClient } from '../authoring/CategoriesPage.js';
import { CatalogPage, type CatalogFields } from '../authoring/CatalogPage.js';
import { PageContentWorkspace } from './PageContentWorkspace.js';
import { textColumn } from '@signalsafe/platform-react/tableColumns';
import type { TableQuery } from '@signalsafe/data-table/configuration';
import type { CollectionPage } from '@signalsafe/learning-core/content/collectionPage';
import type { PageRecord, PageValues } from '@signalsafe/learning-core/contracts/authoring/types';
import { zPageRecord, zPageValues } from '@signalsafe/learning-core/contracts/authoring/zod';

export type PagesClient = Readonly<{
    pages: (query: TableQuery, signal?: AbortSignal) => Promise<CollectionPage<PageRecord>>;
    createPage: (values: PageValues) => Promise<PageRecord>;
    updatePage: (id: string, values: PageValues) => Promise<PageRecord>;
}>;
type PageFormValues = PageValues & Pick<PageRecord, 'categories'>;
const pageFormSchema = zPageValues.required({ categories: true });
const empty: PageFormValues = { key: '', name: '', url: '', content: '', categories: [] };
const columns = [
    textColumn<PageRecord>('name', 'Name', (row) => row.name),
    textColumn<PageRecord>('url', 'URL', (row) => row.url),
    textColumn<PageRecord>('key', 'Key', (row) => row.key),
    {
        ...textColumn<PageRecord>('categories', 'Categories', (row) => row.categories.join(', ')),
        sortable: false,
        operators: [],
    },
];
function recordValues(row: PageRecord): PageFormValues {
    return {
        key: row.key,
        name: row.name,
        url: row.url,
        content: row.content,
        categories: row.categories,
    };
}
function parseValues(values: PageFormValues): PageFormValues | null {
    const result = pageFormSchema.safeParse(values);
    return result.success ? result.data : null;
}
function PageFields({
    values,
    setValues,
    busy,
    formId,
    categoryApi,
}: CatalogFields<PageFormValues> &
    Readonly<{ categoryApi: Pick<CategoriesClient, 'categories'> }>) {
    return (
        <>
            <label className="form-label d-block" htmlFor={`${formId}-url`}>
                Mocked website URL{' '}
                <input
                    id={`${formId}-url`}
                    className="form-control"
                    type="url"
                    required
                    maxLength={2048}
                    disabled={busy}
                    value={values.url}
                    onChange={(event) =>
                        setValues((current) => ({ ...current, url: event.target.value }))
                    }
                />
            </label>
            <div className="mb-3">
                <label className="form-label" htmlFor={`${formId}-categories`}>
                    Categories
                </label>
                <CategoriesSelect
                    api={categoryApi}
                    id={`${formId}-categories`}
                    value={values.categories}
                    disabled={busy}
                    onChange={(categories) => setValues((current) => ({ ...current, categories }))}
                />
            </div>
        </>
    );
}
/** Both hosts use the standard catalogue table, edit action and content editor. */
export function PagesPage({
    api,
    categoryApi,
    canEdit = true,
    onFailure,
}: Readonly<{
    api: PagesClient;
    categoryApi: Pick<CategoriesClient, 'categories'>;
    canEdit?: boolean;
    onFailure: (error: unknown) => void;
}>) {
    return (
        <CatalogPage<PageRecord, PageFormValues>
            catalog="page"
            immutableKey
            canEdit={canEdit}
            onFailure={onFailure}
            empty={empty}
            columns={columns}
            recordValues={recordValues}
            parseValues={parseValues}
            parseRow={zPageRecord.parse}
            invalidNotice="Enter a page key, name, an HTTP or HTTPS website URL, and content up to 50,000 characters."
            read={(query, signal) => api.pages(query, signal)}
            create={(values) => api.createPage(values)}
            update={(id, values) => api.updatePage(id, values)}
            renderFields={(props) => <PageFields {...props} categoryApi={categoryApi} />}
            renderContentEditor={({ values, setValues, busy, onBack, onSave }) => (
                <PageContentWorkspace
                    title={values.name}
                    content={values.content}
                    disabled={busy}
                    onChange={(content) => setValues((current) => ({ ...current, content }))}
                    onTitleChange={(name) => setValues((current) => ({ ...current, name }))}
                    onBack={onBack}
                    onSave={(content, name) => {
                        flushSync(() => setValues((current) => ({ ...current, content, name })));
                        onSave();
                    }}
                />
            )}
        />
    );
}
