import type { CollectionPage } from '@signalsafe/learning-core/content/collectionPage';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { Dispatch, ReactNode, SetStateAction, SyntheticEvent } from 'react';
import type { TableConfig, TableQuery } from '@signalsafe/data-table/configuration';
import { NativePagedTable } from '@signalsafe/platform-react/NativePagedTable';
import { DialogFooter } from '@signalsafe/platform-react/DialogFooter';
import { useTableActionFocus } from '@signalsafe/platform-react/useTableActionFocus';
import { CatalogIdentityFields } from './CatalogIdentityFields.js';

const LABELS = {
    page: { id: 'pages', title: 'Pages', kind: 'Page' },
    category: { id: 'categories', title: 'Categories', kind: 'Category' },
    outcome: { id: 'outcomes', title: 'Outcomes', kind: 'Outcome' },
} as const;

type Identity = Readonly<{ key: string; name: string }>;
type CatalogRecord = Identity & Readonly<{ id: string }>;
export type CatalogFields<Values> = Readonly<{
    values: Values;
    setValues: Dispatch<SetStateAction<Values>>;
    busy: boolean;
    formId: string;
}>;

export type CatalogContentEditor<Values> = CatalogFields<Values> &
    Readonly<{
        onBack: () => void;
        onSave: () => void;
    }>;

type Props<Row extends CatalogRecord, Values extends Identity> = Readonly<{
    catalog: keyof typeof LABELS;
    canEdit?: boolean;
    immutableKey?: boolean;
    onFailure: (error: unknown) => void;
    empty: Values;
    recordValues: (record: Row) => Values;
    parseValues: (values: Values) => Values | null;
    invalidNotice: string;
    parseRow: (value: unknown) => Row;
    read: (query: TableQuery, signal: AbortSignal) => Promise<CollectionPage<Row>>;
    create: (values: Values) => Promise<Row>;
    update: (id: string, values: Values) => Promise<Row>;
    columns: TableConfig<Row>['columns'];
    renderFields: (fields: CatalogFields<Values>) => ReactNode;
    renderContentEditor?: (fields: CatalogContentEditor<Values>) => ReactNode;
}>;

/** One catalog workflow owns loading, saving, lifetime guards and focus restoration. */
export function CatalogPage<Row extends CatalogRecord, Values extends Identity>({
    catalog,
    canEdit = true,
    immutableKey = false,
    onFailure,
    empty,
    recordValues,
    parseValues,
    invalidNotice,
    parseRow,
    read,
    create,
    update,
    columns,
    renderFields,
    renderContentEditor,
}: Props<Row, Values>) {
    const labels = LABELS[catalog];
    const formId = useId();
    const [editing, setEditing] = useState<Row | 'new'>();
    const [contentOpen, setContentOpen] = useState(false);
    const [values, setValues] = useState<Values>(empty);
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
        if (editing !== undefined && !contentOpen) editorHeading.current?.focus();
    }, [editing, contentOpen]);
    useTableActionFocus(
        root,
        () => (!editing ? restore.current : undefined),
        () => {
            restore.current = undefined;
        },
    );
    const edit = useCallback(
        (record: Row | 'new') => {
            restore.current = record === 'new' ? `Create ${catalog}` : `Edit ${record.name}`;
            setValues(record === 'new' ? empty : recordValues(record));
            setNotice('');
            setContentOpen(false);
            setEditing(record);
        },
        [catalog, empty, recordValues],
    );
    const config = useMemo<TableConfig<Row>>(
        () => ({
            id: labels.id,
            caption: labels.title,
            getRowId: (row) => row.id,
            pageSize: 50,
            pageSizes: [10, 20, 50, 100],
            defaultSort: [{ column: 'name', direction: 'asc' }],
            columns,
            toolbar: canEdit
                ? [
                      {
                          id: `create-${catalog}`,
                          label: `Create ${catalog}`,
                          icon: 'add',
                          enabled: !busy && !loading,
                          run: () => edit('new'),
                      },
                  ]
                : [],
            actions: canEdit
                ? [
                      {
                          id: `edit-${catalog}`,
                          label: (row) => `Edit ${row.name}`,
                          icon: 'edit',
                          permission: () => ({ visible: true, enabled: !busy && !loading }),
                          run: edit,
                      },
                  ]
                : [],
        }),
        [labels, catalog, columns, canEdit, busy, loading, edit],
    );
    async function save(event: SyntheticEvent<HTMLFormElement>, record: Row | 'new') {
        event.preventDefault();
        const parsed = parseValues(values);
        if (parsed === null) {
            setNotice(invalidNotice);
            return;
        }
        if (pending.current || !canEdit) return;
        pending.current = true;
        setBusy(true);
        setNotice('');
        try {
            if (record === 'new') await create(parsed);
            else await update(record.id, parsed);
            if (!active.current) return;
            setEditing(undefined);
            setReload((value) => value + 1);
        } catch (error) {
            if (active.current) {
                setNotice(`${labels.kind} could not be saved.`);
                onFailure(error);
            }
        } finally {
            pending.current = false;
            if (active.current) setBusy(false);
        }
    }
    const heading = editing === 'new' ? `Create ${catalog}` : `Edit ${catalog}`;
    return (
        <section ref={root} tabIndex={-1} aria-label={labels.title}>
            <div hidden={editing !== undefined}>
                <NativePagedTable
                    config={config}
                    queryControls
                    refreshKey={reload}
                    disabled={editing !== undefined}
                    read={read}
                    parseRow={parseRow}
                    onLoading={setLoading}
                    onFailure={onFailure}
                />
            </div>
            {editing && (
                <section aria-label={heading}>
                    <h2 ref={editorHeading} tabIndex={-1} hidden={contentOpen}>
                        {heading}
                    </h2>
                    <form id={formId} onSubmit={(event) => void save(event, editing)}>
                        {notice && <p role="alert">{notice}</p>}
                        {contentOpen && renderContentEditor ? (
                            renderContentEditor({
                                values,
                                setValues,
                                busy,
                                formId,
                                onBack: () => {
                                    setContentOpen(false);
                                },
                                onSave: () => {
                                    const form = root.current?.querySelector('form');
                                    form?.requestSubmit();
                                },
                            })
                        ) : (
                            <fieldset disabled={busy}>
                                <CatalogIdentityFields
                                    kind={labels.kind}
                                    values={values}
                                    keyDisabled={immutableKey && editing !== 'new'}
                                    onChange={(field, value) =>
                                        setValues((previous) => ({ ...previous, [field]: value }))
                                    }
                                />
                                {renderFields({ values, setValues, busy, formId })}
                                {renderContentEditor && (
                                    <button
                                        type="button"
                                        className="btn btn-outline-primary"
                                        disabled={busy}
                                        onClick={() => setContentOpen(true)}
                                    >
                                        Edit content
                                    </button>
                                )}
                            </fieldset>
                        )}
                        {!contentOpen && (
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
                                    <button
                                        type="submit"
                                        className="btn btn-primary"
                                        disabled={busy}
                                    >
                                        Save {catalog}
                                    </button>
                                </DialogFooter>
                            </div>
                        )}
                    </form>
                </section>
            )}
        </section>
    );
}
