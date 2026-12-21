import { courseLearningActivity } from './courseLearningActivity.js';
import type {
    CourseEnrollmentBody,
    LearnerAttemptResponse,
    LearnerDecisionRequest,
} from '../contracts/delivery/types.gen.js';
import { operationId } from '@signalsafe/platform-core/operationId';
export type LearnerLaunch = Readonly<{
    kind: 'course';
    id: string;
    enrollment: CourseEnrollmentBody;
}>;
const MAX_EVENT_TIME_MS = 2 ** 31 - 1;
export function validateLearnerScope(
    attempt: LearnerAttemptResponse,
    profileId: string,
    source: LearnerLaunch,
    invalid: () => Error,
) {
    if (
        attempt.profile_id !== profileId ||
        attempt.profile_id !== source.enrollment.profile_id ||
        attempt.scenario_version_id !==
            courseLearningActivity(source.enrollment, source.id)?.scenario_version_id
    ) {
        throw invalid();
    }
}
const NODE_CAPTIONS: Readonly<Record<string, string | undefined>> = {
    prompt: undefined,
    email: 'Email',
    sms: 'Text message',
    call: 'Call',
    web: 'Web',
    reveal: 'Inspect',
    calendar: 'Calendar',
};
export function nodePresentationCaption(type: string) {
    return NODE_CAPTIONS[type];
}
export function canPresentNode(attempt: LearnerAttemptResponse): boolean {
    return (
        attempt.state.status === 'running' &&
        Object.hasOwn(NODE_CAPTIONS, attempt.state.node.type) &&
        !Object.hasOwn(attempt.state.node.render_hints, 'simulator')
    );
}
export function nodeDecision(
    attempt: LearnerAttemptResponse,
    choiceId: string,
    enteredAt: number,
): Omit<LearnerDecisionRequest, 'attempt_id' | 'enrollment_id' | 'run_id' | 'step_id'> {
    if (
        attempt.state.status !== 'running' ||
        !canPresentNode(attempt) ||
        !attempt.state.node.choices.some((choice) => choice.id === choiceId)
    )
        throw new Error('This decision is unavailable. Reload the attempt.');
    const started = Date.parse(attempt.started_at);
    const elapsed = Math.max(0, Date.now() - started);
    const dwell = Math.max(0, Math.floor(performance.now() - enteredAt));
    if (
        !Number.isSafeInteger(elapsed) ||
        elapsed > MAX_EVENT_TIME_MS ||
        !Number.isSafeInteger(dwell) ||
        dwell > MAX_EVENT_TIME_MS
    )
        throw new Error('The attempt timing is unavailable. Your progress is saved.');
    return {
        event_id: operationId(),
        expected_sequence: attempt.state.sequence,
        node_id: attempt.state.node.id,
        choice_id: choiceId,
        time_from_start_ms: elapsed,
        dwell_time_ms: dwell,
        presented: {
            sender: '',
            domain: '',
            channel: attempt.state.node.simulator?.channel ?? attempt.state.node.type,
        },
    };
}
export const LEARNER_OUTCOME_LABELS = {
    safe: 'Safe',
    at_risk: 'At risk',
    compromised: 'Compromised',
    abandoned: 'Abandoned',
};
