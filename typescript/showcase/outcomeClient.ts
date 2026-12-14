import { DEFAULT_OUTCOMES } from '@signalsafe/learning-core/content/outcomes';
import type { OutcomesClient } from '@signalsafe/learning-react/authoring/OutcomesPage';
import type {
    OutcomeRecord,
    OutcomeValues,
} from '@signalsafe/learning-core/contracts/authoring/types';
import { createCatalogClient } from './catalogClient.js';

export function createOutcomeClient(): OutcomesClient {
    const records: OutcomeRecord[] = DEFAULT_OUTCOMES.map((row, index) => ({
        ...row,
        id: String(index + 1),
    }));
    function field(row: OutcomeRecord, key: string): string {
        if (key === 'name' || key === 'key' || key === 'color') return row[key];
        throw new Error(`Unknown outcome column: ${key}`);
    }
    const client = createCatalogClient<OutcomeRecord, OutcomeValues>(
        records,
        'Outcome',
        field,
        (values, id) => ({ ...values, id }),
    );
    return {
        outcomes: client.read,
        createOutcome: client.create,
        updateOutcome: client.update,
    };
}
