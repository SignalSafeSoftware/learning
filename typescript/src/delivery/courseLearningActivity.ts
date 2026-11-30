import type { CourseEnrollmentBody } from '../contracts/delivery/types.gen.js';

/** Resolve an exact activity identity without mixing assessments into ordered learning steps. */
export function courseLearningActivity(enrollment: CourseEnrollmentBody, identity: string) {
    return [enrollment.baseline_scenario, enrollment.final_scenario, ...enrollment.steps].find(
        (activity) => activity?.step_id === identity,
    );
}
