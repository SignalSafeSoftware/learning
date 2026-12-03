import { BOOTSTRAP_OUTCOME_COLORS } from '@signalsafe/learning-core/content/outcomes';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { TableConfig } from '@signalsafe/data-table/configuration';
import type {
    OutcomeRecord,
    OutcomeValues,
} from '@signalsafe/learning-core/contracts/authoring/types';
import { zOutcomeRecord, zOutcomeValues } from '@signalsafe/learning-core/contracts/authoring/zod';
import { NativePagedTable } from '@signalsafe/platform-react/NativePagedTable';
import { DialogFooter } from '@signalsafe/platform-react/DialogFooter';
import { textColumn } from '@signalsafe/platform-react/tableColumns';
import { useTableActionFocus } from '@signalsafe/platform-react/useTableActionFocus';
import type { TableQuery } from '@signalsafe/data-table/configuration';
import type { OutcomePage } from '@signalsafe/learning-core/contracts/authoring/types';

export type OutcomesClient = Readonly<{
    outcomes: (query: TableQuery, signal?: AbortSignal) => Promise<OutcomePage>;
    createOutcome: (values: OutcomeValues) => Promise<OutcomeRecord>;
    updateOutcome: (id: string, values: OutcomeValues) => Promise<OutcomeRecord>;
}>;

const empty: OutcomeValues = { key: '', name: '', color: '#198754', text_color: null, position: 0 };
export function OutcomesPage({
    api,
    onFailure,
    canEdit = true,
}: Readonly<{ api: OutcomesClient; canEdit?: boolean; onFailure: (error: unknown) => void }>) {
    const formId = useId();
    const [editing, setEditing] = useState<OutcomeRecord | 'new'>();
    const [values, setValues] = useState<OutcomeValues>(empty);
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
    function edit(outcome: OutcomeRecord | 'new') {
        restore.current = outcome === 'new' ? 'Create outcome' : `Edit ${outcome.name}`;
        setValues(
            outcome === 'new'
                ? empty
                : {
                      key: outcome.key,
                      name: outcome.name,
                      color: outcome.color,
                      text_color: outcome.text_color ?? null,
                      position: outcome.position,
                  },
        );
        setNotice('');
        setEditing(outcome);
    }
    const config = useMemo<TableConfig<OutcomeRecord>>(
        () => ({
            id: 'outcomes',
            caption: 'Outcomes',
            getRowId: (row) => row.id,
            pageSize: 50,
            pageSizes: [10, 20, 50, 100],
            defaultSort: [{ column: 'name', direction: 'asc' }],
            columns: [
                textColumn<OutcomeRecord>('name', 'Name', (row) => row.name),
                textColumn<OutcomeRecord>('key', 'Key', (row) => row.key),
                textColumn<OutcomeRecord>('color', 'Background color', (row) => row.color),
            ],
            toolbar: canEdit
                ? [
                      {
                          id: 'create-outcome',
                          label: 'Create outcome',
                          icon: 'add',
                          enabled: !busy && !loading,
                          run: () => edit('new'),
                      },
                  ]
                : [],
            actions: canEdit
                ? [
                      {
                          id: 'edit-outcome',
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
    async function save(event: FormEvent, outcome: OutcomeRecord | 'new') {
        event.preventDefault();
        const parsed = zOutcomeValues.safeParse(values);
        if (!parsed.success) {
            setNotice(
                'Enter a lowercase outcome key, a name, a Bootstrap color name or hex color, and an order between 0 and 10,000.',
            );
            return;
        }
        if (pending.current || !canEdit) return;
        pending.current = true;
        setBusy(true);
        setNotice('');
        try {
            if (outcome === 'new') await api.createOutcome(parsed.data);
            else await api.updateOutcome(outcome.id, parsed.data);
            if (!active.current) return;
            setEditing(undefined);
            setReload((value) => value + 1);
        } catch (error) {
            if (active.current) {
                setNotice('Outcome could not be saved.');
                onFailure(error);
            }
        } finally {
            pending.current = false;
            if (active.current) setBusy(false);
        }
    }
    return (
        <section ref={root} tabIndex={-1} aria-label="Outcomes">
            <div hidden={editing !== undefined}>
                <NativePagedTable
                    config={config}
                    queryControls
                    refreshKey={reload}
                    disabled={editing !== undefined}
                    read={(query, signal) => api.outcomes(query, signal)}
                    parseRow={zOutcomeRecord.parse}
                    onLoading={setLoading}
                    onFailure={onFailure}
                />
            </div>
            {editing && (
                <section aria-label={editing === 'new' ? 'Create outcome' : 'Edit outcome'}>
                    <h2 ref={editorHeading} tabIndex={-1}>
                        {editing === 'new' ? 'Create outcome' : 'Edit outcome'}
                    </h2>
                    <form id={formId} onSubmit={(event) => void save(event, editing)}>
                        {notice && <p role="alert">{notice}</p>}
                        <fieldset disabled={busy}>
                            <label className="form-label d-block">
                                Outcome key
                                <input
                                    className="form-control"
                                    required
                                    maxLength={64}
                                    disabled={editing !== 'new'}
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
                                Outcome name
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
                            <label className="form-label d-block">
                                Background color
                                <input
                                    className="form-control"
                                    type="text"
                                    list={`${formId}-colors`}
                                    placeholder="success or #198754"
                                    value={values.color}
                                    onChange={(event) =>
                                        setValues((value) => ({
                                            ...value,
                                            color: event.target.value,
                                        }))
                                    }
                                />
                            </label>
                            <label className="form-label d-block">
                                Text color
                                <input
                                    className="form-control"
                                    type="text"
                                    list={`${formId}-text-colors`}
                                    placeholder="Auto"
                                    value={values.text_color ?? ''}
                                    onChange={(event) =>
                                        setValues((value) => ({
                                            ...value,
                                            text_color:
                                                !event.target.value ||
                                                event.target.value.toLowerCase() === 'auto'
                                                    ? null
                                                    : event.target.value,
                                        }))
                                    }
                                />
                            </label>
                            <datalist id={`${formId}-text-colors`}>
                                <option value="auto">Auto</option>
                                {Object.keys(BOOTSTRAP_OUTCOME_COLORS).map((name) => (
                                    <option key={name} value={name} />
                                ))}
                            </datalist>
                            <datalist id={`${formId}-colors`}>
                                {Object.keys(BOOTSTRAP_OUTCOME_COLORS).map((name) => (
                                    <option key={name} value={name} />
                                ))}
                            </datalist>
                            <label className="form-label d-block">
                                Order
                                <input
                                    className="form-control"
                                    type="number"
                                    required
                                    min={0}
                                    max={10000}
                                    value={values.position}
                                    onChange={(event) =>
                                        setValues((value) => ({
                                            ...value,
                                            position: event.target.valueAsNumber,
                                        }))
                                    }
                                />
                            </label>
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
                                    Save outcome
                                </button>
                            </DialogFooter>
                        </div>
                    </form>
                </section>
            )}
        </section>
    );
}
