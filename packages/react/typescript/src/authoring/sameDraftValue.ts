import { sameJsonValue } from '@signalsafe/api-philosophy/runtime';
import type {
    StaffDraftFreeze,
    StaffDraftRecord,
    StaffDraftSave,
} from '@signalsafe/learning-core/contracts/authoring/types';

type DraftValue =
    | StaffDraftSave['document']
    | StaffDraftRecord['document']
    | StaffDraftFreeze['command']
    | StaffDraftRecord['command'];

const metadata = { category: '', categories: [] };
const lesson = { ...metadata, content_json: null };
const scenario = { ...metadata, description: '' };
const course = { ...scenario, baseline_scenario: null, final_scenario: null };

function comparable(value: DraftValue) {
    switch (value?.kind) {
        case 'lesson':
            return { ...lesson, content_json_text: null, ...value };
        case 'scenario':
            return { ...scenario, ...value };
        case 'course':
            return { ...course, ...value };
        case 'lesson_publish':
            return { ...value, body: { ...lesson, ...value.body } };
        case 'scenario_publish':
            return { ...value, body: { ...scenario, ...value.body } };
        case 'course_publish':
            return { ...value, body: { ...course, ...value.body } };
        default:
            return value;
    }
}

/** Compare validated authoring values across retention, allowing only omitted or materialized wire defaults. */
export function sameDraftValue(left: DraftValue, right: DraftValue): boolean {
    return sameJsonValue(comparable(left), comparable(right));
}
