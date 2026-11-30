import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { TableConfig } from '@signalsafe/data-table/configuration';
import type {
    CategoryRecord,
    CategoryValues,
} from '@signalsafe/learning-core/contracts/authoring/types';
import {
    zCategoryRecord,
    zCategoryValues,
} from '@signalsafe/learning-core/contracts/authoring/zod';
import { NativePagedTable } from '@signalsafe/platform-react/NativePagedTable';
import { DialogFooter } from '@signalsafe/platform-react/DialogFooter';
import { MarkdownEditor } from '@signalsafe/content-editor-react/MarkdownEditor';
import { textColumn } from '@signalsafe/platform-react/tableColumns';
import { useTableActionFocus } from '@signalsafe/platform-react/useTableActionFocus';
import type { TableQuery } from '@signalsafe/data-table/configuration';
import type { CategoryPage } from '@signalsafe/learning-core/contracts/authoring/types';

export type CategoriesClient = Readonly<{
    categories: (query: TableQuery, signal?: AbortSignal) => Promise<CategoryPage>;
    createCategory: (values: CategoryValues) => Promise<CategoryRecord>;
    updateCategory: (id: string, values: CategoryValues) => Promise<CategoryRecord>;
}>;

const empty: CategoryValues = { key: '', name: '', description: '' };
export function CategoriesPage({
    api,
    onFailure,
    canEdit = true,
}: Readonly<{ api: CategoriesClient; canEdit?: boolean; onFailure: (error: unknown) => void }>) {
    const formId = useId();
    const [editing, setEditing] = useState<CategoryRecord | 'new'>();
    const [values, setValues] = useState<CategoryValues>(empty);
    const [busy, setBusy] = useState(false);
    const pending = useRef(false);
    const active = useRef(true);
    useEffect(() => {
        active.current = true;
        return () => {
            active.current = false;
        };
    }, []);
    const [loading, setLoading] = useState(true);
    const [reload, setReload] = useState(0);
    const [notice, setNotice] = useState('');
    const restore = useRef<string | undefined>(undefined);
    const root = useRef<HTMLElement>(null);
    const editorHeading = useRef<HTMLHeadingElement>(null);
    useEffect(() => {
        if (editing !== undefined) editorHeading.current?.focus();
    }, [editing]);
    useTableActionFocus(
        root,
        () => (!editing ? restore.current : undefined),
        () => {
            restore.current = undefined;
        },
    );
    function edit(category: CategoryRecord | 'new') {
        restore.current = category === 'new' ? 'Create category' : `Edit ${category.name}`;
        setValues(
            category === 'new'
                ? empty
                : { key: category.key, name: category.name, description: category.description },
        );
        setNotice('');
        setEditing(category);
    }
    const config = useMemo<TableConfig<CategoryRecord>>(
        () => ({
            id: 'categories',
            caption: 'Categories',
            getRowId: (row) => row.id,
            pageSize: 50,
            pageSizes: [10, 20, 50, 100],
            defaultSort: [{ column: 'name', direction: 'asc' }],
            columns: [
                textColumn<CategoryRecord>('name', 'Name', (row) => row.name),
                textColumn<CategoryRecord>('key', 'Key', (row) => row.key),
                textColumn<CategoryRecord>('description', 'Description', (row) => row.description),
            ],
            toolbar: canEdit
                ? [
                      {
                          id: 'create-category',
                          label: 'Create category',
                          icon: 'add',
                          enabled: !busy && !loading,
                          run: () => edit('new'),
                      },
                  ]
                : [],
            actions: canEdit
                ? [
                      {
                          id: 'edit-category',
                          label: (row) => `Edit ${row.name}`,
                          icon: 'edit',
                          permission: () => ({ visible: true, enabled: !busy && !loading }),
                          run: edit,
                      },
                  ]
                : [],
        }),
        [busy, loading, canEdit],
    );
    async function save(event: FormEvent, category: CategoryRecord | 'new') {
        event.preventDefault();
        const parsed = zCategoryValues.safeParse(values);
        if (!parsed.success) {
            setNotice(
                'Enter a category key and name, and keep the description within 16,000 characters.',
            );
            return;
        }
        if (pending.current || !canEdit) return;
        pending.current = true;
        setBusy(true);
        setNotice('');
        try {
            if (category === 'new') await api.createCategory(parsed.data);
            else await api.updateCategory(category.id, parsed.data);
            if (!active.current) return;
            setEditing(undefined);
            setReload((value) => value + 1);
        } catch (error) {
            if (active.current) {
                setNotice('Category could not be saved.');
                onFailure(error);
            }
        } finally {
            pending.current = false;
            if (active.current) setBusy(false);
        }
    }
    return (
        <section ref={root} tabIndex={-1} aria-label="Categories">
            <div hidden={editing !== undefined}>
                <NativePagedTable
                    config={config}
                    queryControls
                    refreshKey={reload}
                    disabled={editing !== undefined}
                    read={(query, signal) => api.categories(query, signal)}
                    parseRow={zCategoryRecord.parse}
                    onLoading={setLoading}
                    onFailure={onFailure}
                />
            </div>
            {editing && (
                <section aria-label={editing === 'new' ? 'Create category' : 'Edit category'}>
                    <h2 ref={editorHeading} tabIndex={-1}>
                        {editing === 'new' ? 'Create category' : 'Edit category'}
                    </h2>
                    <form id={formId} onSubmit={(event) => void save(event, editing)}>
                        {notice && <p role="alert">{notice}</p>}
                        <fieldset disabled={busy}>
                            <label className="form-label d-block">
                                Category key
                                <input
                                    className="form-control"
                                    required
                                    maxLength={64}
                                    value={values.key}
                                    onChange={(event) =>
                                        setValues((value) => ({
                                            ...value,
                                            key: event.target.value,
                                        }))
                                    }
                                />
                            </label>
                            <label className="form-label d-block">
                                Category name
                                <input
                                    className="form-control"
                                    required
                                    maxLength={120}
                                    value={values.name}
                                    onChange={(event) =>
                                        setValues((value) => ({
                                            ...value,
                                            name: event.target.value,
                                        }))
                                    }
                                />
                            </label>
                            <MarkdownEditor
                                label="Category description"
                                markdown={values.description}
                                disabled={busy}
                                onChange={(description) =>
                                    setValues((value) => ({ ...value, description }))
                                }
                            />
                        </fieldset>
                        <div className="pt-3 mt-4">
                            <DialogFooter formId={formId}>
                                <button
                                    type="button"
                                    className="btn btn-outline-secondary"
                                    disabled={busy}
                                    onClick={() => setEditing(undefined)}
                                >
                                    Cancel
                                </button>
                                <button type="submit" className="btn btn-primary" disabled={busy}>
                                    Save category
                                </button>
                            </DialogFooter>
                        </div>
                    </form>
                </section>
            )}
        </section>
    );
}
