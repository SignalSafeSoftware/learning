import type { CollectionPage } from '@signalsafe/learning-core/content/collectionPage';
import { BOOTSTRAP_OUTCOME_COLORS } from '@signalsafe/learning-core/content/outcomes';
import type {
    OutcomeRecord,
    OutcomeValues,
} from '@signalsafe/learning-core/contracts/authoring/types';
import { zOutcomeRecord, zOutcomeValues } from '@signalsafe/learning-core/contracts/authoring/zod';
import { textColumn } from '@signalsafe/platform-react/tableColumns';
import type { TableQuery } from '@signalsafe/data-table/configuration';
import { CatalogPage } from './CatalogPage.js';
import type { CatalogFields } from './CatalogPage.js';

export type OutcomesClient = Readonly<{
    outcomes: (query: TableQuery, signal?: AbortSignal) => Promise<CollectionPage<OutcomeRecord>>;
    createOutcome: (values: OutcomeValues) => Promise<OutcomeRecord>;
    updateOutcome: (id: string, values: OutcomeValues) => Promise<OutcomeRecord>;
}>;
const empty: OutcomeValues = { key: '', name: '', color: '#198754', text_color: null, position: 0 };
const columns = [
    textColumn<OutcomeRecord>('name', 'Name', (row) => row.name),
    textColumn<OutcomeRecord>('key', 'Key', (row) => row.key),
    textColumn<OutcomeRecord>('color', 'Background color', (row) => row.color),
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
function OutcomeFields({ values, setValues, formId }: CatalogFields<OutcomeValues>) {
    return (
        <>
            <label className="form-label d-block">
                Background color{' '}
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
                Text color{' '}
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
                                !event.target.value || event.target.value.toLowerCase() === 'auto'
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
