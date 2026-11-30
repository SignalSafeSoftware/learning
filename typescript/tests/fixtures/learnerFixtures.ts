import type { LearnerAttemptResponse } from '../../src/contracts/delivery/types.gen.js';
import type { LearnerLaunch } from '../../src/delivery/learnerModel.js';

export const courseRunning: LearnerAttemptResponse = {
    attempt_id: '00000000-0000-4000-8000-000000000995',
    scenario_version_id: '00000000-0000-0000-0000-0000000157c3',
    assignment_id: null,
    profile_id: '1',
    title: 'Course practice',
    variant_key: '',
    started_at: '2026-10-18T12:00:00Z',
    state: {
        status: 'running',
        sequence: 0,
        score: {
            total: 0,
            awareness: 0,
            verification: 0,
            impulse_control: 0,
            damage_containment: 0,
        },
        flags: {
            clicked_suspicious_link: false,
            entered_credentials: false,
            reported_phishing: false,
        },
        node: {
            id: 's',
            type: 'prompt',
            prompt: 'Inspect the sender',
            choices: [{ id: 'verify', label: 'Verify' }],
            render_hints: {},
        },
    },
};
export const courseFinished: LearnerAttemptResponse = {
    ...courseRunning,
    state: {
        ...courseRunning.state,
        status: 'finished',
        sequence: 1,
        node: null,
        final_outcome: 'safe',
        finished_at: '2026-10-18T12:00:01Z',
        duration_ms: 1000,
    },
};
export function courseDecisionReceipt(event_id: string) {
    return {
        event_id,
        attempt: courseFinished,
        applied_delta: courseFinished.state.score,
        feedback: null,
    };
}

export function courseLearnerSource(
    attempt: LearnerAttemptResponse,
    persisted = false,
): LearnerLaunch {
    return {
        kind: 'course',
        id: '4',
        enrollment: {
            enrollment_id: '3',
            course_id: '2',
            profile_id: attempt.profile_id,
            run_id: '5',
            name: 'Course safety',
            state: 'running',
            status: 'in_progress',
            run_status: 'in_progress',
            completed_at: null,
            baseline_scenario: null,
            final_scenario: null,
            steps: [
                {
                    assessment_attempt_id: persisted ? attempt.attempt_id : null,
                    step_id: '4',
                    course_id: '2',
                    order: 0,
                    step_type: 'practice_scenario',
                    required: true,
                    completion_mode: 'scenario',
                    name: 'Practice',
                    lesson_id: null,
                    scenario_version_id: attempt.scenario_version_id,
                    simulation_run_id: null,
                    template_key: null,
                    availability: 'ready',
                    started: persisted,
                    completed: false,
                },
            ],
        },
    };
}
