import type { CollectionPage } from '@signalsafe/learning-core/content/collectionPage';
import type {
    OutcomeRecord,
    OutcomeValues,
} from '@signalsafe/learning-core/contracts/authoring/types';
import { zOutcomeRecord, zOutcomeValues } from '@signalsafe/learning-core/contracts/authoring/zod';
import { textColumn } from '@signalsafe/platform-react/tableColumns';
import type { TableQuery } from '@signalsafe/data-table/configuration';
import { OutcomeColorPreview } from './outcomeColorPresentation.js';
import { OutcomeColorSelect } from './OutcomeColorSelect.js';
import { CatalogPage } from './CatalogPage.js';
import type { CatalogFields } from './CatalogPage.js';

export type OutcomesClient = Readonly<{
    outcomes: (query: TableQuery, signal?: AbortSignal) => Promise<CollectionPage<OutcomeRecord>>;
    createOutcome: (values: OutcomeValues) => Promise<OutcomeRecord>;
    updateOutcome: (id: string, values: OutcomeValues) => Promise<OutcomeRecord>;
}>;
const empty: OutcomeValues = { key: '', name: '', color: 'success', text_color: null, position: 0 };
const columns = [
    textColumn<OutcomeRecord>('name', 'Name', (row) => row.name),
    textColumn<OutcomeRecord>('key', 'Key', (row) => row.key),
    {
        ...textColumn<OutcomeRecord>('color', 'Background color', (row) => row.color),
        render: (row: OutcomeRecord) => <OutcomeColorPreview value={row.color} />,
    },
    {
        ...textColumn<OutcomeRecord>(
            'text_color',
            'Foreground color',
            (row) => row.text_color ?? null,
        ),
        sortable: false,
        operators: [],
        render: (row: OutcomeRecord) => <OutcomeColorPreview value={row.text_color ?? null} />,
    },
];
function recordValues(outcome: OutcomeRecord): OutcomeValues {
    return {
        key: outcome.key,
        name: outcome.name,
        color: outcome.color,
        text_color: outcome.text_color ?? null,
        position: outcome.position,
    };
}
function parseValues(values: OutcomeValues): OutcomeValues | null {
    const result = zOutcomeValues.safeParse(values);
    return result.success ? result.data : null;
}
function OutcomeFields({ values, setValues, formId, busy }: CatalogFields<OutcomeValues>) {
    return (
        <>
            <OutcomeColorSelect
                id={`${formId}-color`}
                disabled={busy}
                label="Background color"
                value={values.color}
                onChange={(color) => setValues((value) => ({ ...value, color }))}
            />
            <OutcomeColorSelect
                id={`${formId}-text-color`}
                disabled={busy}
                label="Text color"
                value={values.text_color ?? null}
                allowAuto
                onChange={(text_color) => setValues((value) => ({ ...value, text_color }))}
            />
            <label className="form-label d-block">
                Order{' '}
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
        </>
    );
}
export function OutcomesPage({
    api,
    onFailure,
    canEdit = true,
}: Readonly<{
    api: OutcomesClient;
    canEdit?: boolean;
    onFailure: (error: unknown) => void;
}>) {
    return (
        <CatalogPage<OutcomeRecord, OutcomeValues>
            catalog="outcome"
            immutableKey
            canEdit={canEdit}
            onFailure={onFailure}
            empty={empty}
            columns={columns}
            recordValues={recordValues}
            parseValues={parseValues}
            parseRow={zOutcomeRecord.parse}
            invalidNotice="Enter a lowercase outcome key, a name, a Bootstrap color name or hex color, and an order between 0 and 10,000."
            read={(query, signal) => api.outcomes(query, signal)}
            create={(values) => api.createOutcome(values)}
            update={(id, values) => api.updateOutcome(id, values)}
            renderFields={(props) => <OutcomeFields {...props} />}
        />
    );
}
