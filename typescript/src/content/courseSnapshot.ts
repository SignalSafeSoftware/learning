import { contentCategories } from './categories.js';
/** Explicit course relationship refinements after generated transport validation. */
import type {
    StaffCoursePublish,
    StaffCourseEntry,
    StaffCoursePreview,
} from '../contracts/authoring/types.gen.js';

const MAX_COURSE_WIRE_TEXT = 1_000_000;

export function validCourseContent(
    content: Pick<
        StaffCoursePublish,
        | 'name'
        | 'description'
        | 'steps'
        | 'category'
        | 'categories'
        | 'baseline_scenario'
        | 'final_scenario'
    >,
): boolean {
    const ids = new Set<string>();
    const releases = new Map<string, string>();
    const versions = new Map<string, string>();
    let previous = -1;
    let text =
        Array.from(content.name).length +
        Array.from(content.description ?? '').length +
        Array.from(content.category ?? '').length +
        (content.categories ?? []).reduce(
            (size, category) => size + Array.from(category).length,
            0,
        );
    const assessments = [content.baseline_scenario, content.final_scenario].filter(
        (step) => step != null,
    );
    for (const step of [...content.steps, ...assessments]) {
        text +=
            Array.from(step.name).length +
            Array.from(step.description).length +
            Array.from(step.completion_mode).length;
        if (
            ids.has(step.step_id) ||
            (content.steps.includes(step) && step.order <= previous) ||
            text > MAX_COURSE_WIRE_TEXT
        )
            return false;
        ids.add(step.step_id);
        if (content.steps.includes(step)) previous = step.order;
        const reference = step.content;
        const fingerprint = JSON.stringify([
            reference.content_id,
            reference.release_id,
            reference.version,
            reference.digest,
        ]);
        const kind =
            step.step_type === 'baseline_sim' || step.step_type === 'post_sim'
                ? 'template'
                : step.step_type === 'baseline_test' ||
                    step.step_type === 'practice_scenario' ||
                    step.step_type === 'final_test'
                  ? 'scenario'
                  : step.step_type;
        const releaseKey = `${kind}:${reference.release_id}`;
        const versionKey = `${kind}:${reference.content_id}:${reference.version}`;
        for (const existing of [releases.get(releaseKey), versions.get(versionKey)]) {
            if (existing !== undefined && existing !== fingerprint) return false;
        }
        releases.set(releaseKey, fingerprint);
        versions.set(versionKey, fingerprint);
    }
    return text <= MAX_COURSE_WIRE_TEXT;
}

export function matchesCourseSnapshot(
    expected: StaffCourseEntry,
    actual: StaffCoursePreview,
): boolean {
    return (
        expected.release_id === actual.release_id &&
        expected.course_id === actual.course_id &&
        expected.version === actual.version &&
        expected.digest === actual.digest &&
        expected.name === actual.name &&
        (expected.description ?? '') === (actual.description ?? '') &&
        JSON.stringify(contentCategories(expected)) === JSON.stringify(contentCategories(actual)) &&
        expected.published_at === actual.published_at &&
        expected.step_count === actual.steps.length
    );
}

/** New publications keep optional assessments outside ordered learning steps. */
export function validCoursePublication(
    content: Pick<
        StaffCoursePublish,
        | 'name'
        | 'description'
        | 'steps'
        | 'category'
        | 'categories'
        | 'baseline_scenario'
        | 'final_scenario'
    >,
): boolean {
    if (content.steps.length === 0 || !validCourseContent(content)) return false;
    return (
        content.steps.every(
            (step) => step.step_type === 'lesson' || step.step_type === 'practice_scenario',
        ) &&
        (content.baseline_scenario == null ||
            (content.baseline_scenario.step_type === 'baseline_test' &&
                !content.baseline_scenario.required)) &&
        (content.final_scenario == null ||
            (content.final_scenario.step_type === 'final_test' && !content.final_scenario.required))
    );
}
