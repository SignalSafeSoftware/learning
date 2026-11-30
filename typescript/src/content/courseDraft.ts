import { contentCategories } from './categories.js';
import { operationId } from '@signalsafe/platform-core/operationId';
/** Local authoring state; immutable publication identities are allocated only on review. */
import { zStaffCoursePublish } from '../contracts/authoring/zod.gen.js';
import type {
    StaffCoursePublish,
    StaffCoursePreview,
    StaffCourseStep,
} from '../contracts/authoring/types.gen.js';
import { validCoursePublication } from './courseSnapshot.js';

export interface CourseDraft {
    courseId: string;
    version: string;
    name: string;
    description: string;
    categories: string[];
    baselineScenario: StaffCourseStep | null;
    finalScenario: StaffCourseStep | null;
    steps: StaffCourseStep[];
}

/** Recover retained drafts into the current field layout without losing activity identities. */
export function separateCourseActivities(
    content: Pick<StaffCoursePreview, 'steps' | 'baseline_scenario' | 'final_scenario'>,
) {
    const baseline =
        content.baseline_scenario ??
        content.steps.find((step) => step.step_type === 'baseline_test');
    const final =
        content.final_scenario ?? content.steps.find((step) => step.step_type === 'final_test');
    return {
        baselineScenario: baseline
            ? { ...baseline, required: false, content: { ...baseline.content } }
            : null,
        finalScenario: final ? { ...final, required: false, content: { ...final.content } } : null,
        steps: content.steps
            .filter((step) => step.step_type !== 'baseline_test' && step.step_type !== 'final_test')
            .map((step) => ({ ...step, content: { ...step.content } })),
    };
}

export function newCourseDraft(original?: StaffCoursePreview): CourseDraft {
    if (original !== undefined && original.version >= 2 ** 31 - 1)
        throw new Error('The course version limit has been reached.');
    return {
        courseId: original?.course_id ?? operationId(),
        version: String(original === undefined ? 1 : original.version + 1),
        name: original?.name ?? '',
        description: original?.description ?? '',
        categories: contentCategories(original ?? {}),
        ...separateCourseActivities(original ?? { steps: [] }),
    };
}

export function prepareCoursePublication(
    draft: CourseDraft,
    publishedAt: string,
    releaseId: string,
): StaffCoursePublish {
    if (!/^[1-9][0-9]*$/.test(draft.version))
        throw new Error('Enter an exact positive course version.');
    const value = zStaffCoursePublish.safeParse({
        release_id: releaseId,
        course_id: draft.courseId,
        version: Number(draft.version),
        name: draft.name,
        description: draft.description,
        categories: draft.categories,
        published_at: publishedAt,
        baseline_scenario: draft.baselineScenario,
        final_scenario: draft.finalScenario,
        steps: draft.steps,
    });
    if (!value.success || !validCoursePublication(value.data))
        throw new Error('Check the course name, version, ordered steps and published references.');
    return value.data;
}

export function moveCourseStep(
    steps: readonly StaffCourseStep[],
    identity: string,
    direction: -1 | 1,
): StaffCourseStep[] {
    const index = steps.findIndex((step) => step.step_id === identity);
    const destination = index + direction;
    if (index < 0 || destination < 0 || destination >= steps.length) return [...steps];
    const moved = [...steps];
    const first = moved[index];
    const second = moved[destination];
    if (first === undefined || second === undefined) return [...steps];
    moved[index] = second;
    moved[destination] = first;
    return moved.map((step, order) => ({ ...step, order: order * 10 }));
}

export function appendCourseStep(
    steps: readonly StaffCourseStep[],
    step: StaffCourseStep,
): StaffCourseStep[] {
    if (steps.length >= 1000) throw new Error('A course supports at most 1,000 steps.');
    const order = (steps[steps.length - 1]?.order ?? -1) + 1;
    if (order > 32767) throw new Error('Reorder the existing steps before adding another step.');
    return [...steps, { ...step, order, content: { ...step.content } }];
}
