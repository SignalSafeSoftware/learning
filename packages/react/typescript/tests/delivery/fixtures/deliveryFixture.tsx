import { render, type RenderOptions } from '@testing-library/react';
import type { ReactElement } from 'react';
import { vi } from 'vitest';
import {
    zLessonCompletionBody,
    zLessonEntryBody,
    zRunPlaybackBody,
} from '@signalsafe/learning-core/contracts/delivery/zod';
import type {
    CourseLearningStepBody,
    CourseEnrollmentBody,
    LearnerAttemptResponse,
    LessonStudyProgressBody,
    LessonDetail,
} from '@signalsafe/learning-core/contracts/delivery/types';
import { lessonStudyTarget } from '@signalsafe/learning-core/delivery/lessonStudy';
import type { LearnerLaunch } from '@signalsafe/learning-core/delivery/learnerModel';
import type { LearningDeliveryClient } from '../../../src/delivery/ports.js';
import {
    LearningHostContext,
    type LearningHost,
    type LearningHttpFailure,
} from '../../../src/delivery/LearningHost.js';
export class DeliveryFailure extends Error implements LearningHttpFailure {
    constructor(
        readonly status: number,
        readonly code: string,
        message = code,
    ) {
        super(message);
    }
}
export const identity = {
    tenant_id: '00000000-0000-4000-8000-000000000901',
    user_id: '1',
    profile_id: '1',
};
export const lessonId = '00000000-0000-4000-8000-000000000801';
export const operationId = '00000000-0000-4000-8000-000000000802';
export const scenarioVersion = '00000000-0000-4000-8000-000000000803';
export const attemptId = '00000000-0000-4000-8000-000000000804';
export const studyTarget = lessonStudyTarget.parse({
    lesson_id: lessonId,
    source: { kind: 'lesson', lesson_id: lessonId, editing_revision: '1' },
});
export const completionReceipt = zLessonCompletionBody.parse({
    command_id: '9223372036854775807',
    operation_id: operationId,
    lesson_id: lessonId,
    profile_id: '1',
    state_id: '00000000-0000-4000-8000-000000000805',
    source: studyTarget.source,
    completed_at: '2026-10-18T00:00:00Z',
    last_seen_at: null,
    created_on: '2025-10-18T00:00:00Z',
    updated_on: '2026-10-18T00:00:00Z',
});
export const studyProgress: LessonStudyProgressBody = {
    lesson_id: lessonId,
    profile_id: '1',
    source: studyTarget.source,
    state_id: completionReceipt.state_id,
    completed_at: completionReceipt.completed_at,
    last_seen_at: null,
    requested_source_completed: true,
    last_receipt: completionReceipt,
};
export const lessonDetail: LessonDetail = {
    lesson_id: lessonId,
    key: 'local',
    title: 'Verify the sender',
    short_takeaway: 'Check independently',
    description: 'A practical lesson',
    category: 'Safety',
    is_active: true,
    summary: 'A short summary',
    content_markdown: '# Local Markdown',
    estimated_minutes: -1,
    editing_revision: '1',
    created_on: '2026-10-17T12:00:00Z',
    updated_on: '2026-10-17T12:00:00Z',
    content_updated_at: null,
    created_by_id: '9223372036854775807',
    updated_by_id: '9223372036854775807',
};
export const lessonEntry = zLessonEntryBody.parse({
    lesson_id: lessonId,
    key: 'local',
    title: lessonDetail.title,
    category: lessonDetail.category,
    is_active: true,
    editing_revision: '1',
    updated_on: lessonDetail.updated_on,
});
export const lessonStep = {
    assessment_attempt_id: null,
    step_id: '4',
    course_id: '2',
    order: 0,
    step_type: 'lesson',
    required: true,
    completion_mode: 'manual',
    name: 'Read the lesson',
    lesson_id: null,
    scenario_version_id: null,
    simulation_run_id: null,
    template_key: null,
    availability: 'ready',
    started: false,
    completed: false,
} satisfies CourseLearningStepBody;
export const enrollment: CourseEnrollmentBody = {
    enrollment_id: '3',
    course_id: '2',
    profile_id: '1',
    run_id: '5',
    name: 'Course safety',
    state: 'running',
    status: 'in_progress',
    run_status: 'in_progress',
    completed_at: null,
    baseline_scenario: null,
    final_scenario: null,
    steps: [lessonStep],
};
export const running: LearnerAttemptResponse = {
    attempt_id: attemptId,
    assignment_id: null,
    profile_id: '1',
    scenario_version_id: scenarioVersion,
    title: 'Course practice',
    variant_key: '',
    started_at: new Date(Date.now() - 5000).toISOString(),
    state: {
        status: 'running',
        sequence: 3,
        score: {
            total: -3,
            awareness: -1,
            verification: -2,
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
            prompt: 'Check this sender?',
            choices: [
                { id: 'verify', label: 'Verify' },
                { id: 'ignore', label: 'Ignore' },
            ],
            render_hints: {},
        },
    },
};
export const finished: LearnerAttemptResponse = {
    ...running,
    state: {
        ...running.state,
        status: 'finished',
        sequence: 4,
        node: null,
        final_outcome: 'safe',
        finished_at: new Date().toISOString(),
        duration_ms: 5000,
    },
};
export const launch: LearnerLaunch = {
    kind: 'course',
    id: '4',
    enrollment: {
        ...enrollment,
        steps: [
            {
                ...lessonStep,
                step_type: 'practice_scenario',
                completion_mode: 'scenario',
                scenario_version_id: scenarioVersion,
                availability: 'ready',
            },
        ],
    },
};
export function playback() {
    return zRunPlaybackBody.parse({
        run_id: '5',
        attempt_id: '9007199254740999',
        frame_hash: 'a'.repeat(64),
        chosen_variant_key: null,
        chosen_difficulty: null,
        status: 'in_progress',
        started_at: new Date().toISOString(),
        completed_at: null,
        clicked_link: false,
        reported: false,
        verified: false,
        entered_credentials: false,
        time_to_action: null,
        last_event_time_ms: null,
        payload: { schema_version: 1, entry_point: { app: 'home', screen: 'home' } },
    });
}
export function deferred<T>() {
    let resolveValue: ((value: T) => void) | undefined;
    let rejectValue: ((error: unknown) => void) | undefined;
    const promise = new Promise<T>((resolve, reject) => {
        resolveValue = resolve;
        rejectValue = reject;
    });
    return {
        promise,
        resolve(value: T) {
            if (!resolveValue) throw new Error('Uninitialized deferred');
            resolveValue(value);
        },
        reject(error: unknown) {
            if (!rejectValue) throw new Error('Uninitialized deferred');
            rejectValue(error);
        },
    };
}
export function deliveryClient() {
    const recover = vi.fn<LearningDeliveryClient['recoveryIdentity']>(() => identity);
    const courseLearning = {
        recoveryIdentity: recover,
        detail: vi
            .fn<LearningDeliveryClient['courseLearning']['detail']>()
            .mockResolvedValue(enrollment),
        complete: vi
            .fn<LearningDeliveryClient['courseLearning']['complete']>()
            .mockResolvedValue(enrollment),
        restart: vi
            .fn<LearningDeliveryClient['courseLearning']['restart']>()
            .mockResolvedValue(undefined),
        assessment: vi
            .fn<LearningDeliveryClient['courseLearning']['assessment']>()
            .mockResolvedValue(running),
        decide: vi
            .fn<LearningDeliveryClient['courseLearning']['decide']>()
            .mockImplementation(async (_enrollment, _step, _attempt, command) => ({
                event_id: command.event_id,
                attempt: finished,
                applied_delta: running.state.score,
                feedback: null,
            })),
        startSimulator: vi
            .fn<LearningDeliveryClient['courseLearning']['startSimulator']>()
            .mockResolvedValue(undefined),
        playback: vi
            .fn<LearningDeliveryClient['courseLearning']['playback']>()
            .mockImplementation(async () => playback()),
        event: vi
            .fn<LearningDeliveryClient['courseLearning']['event']>()
            .mockResolvedValue(undefined),
    };
    return {
        recoveryIdentity: recover,
        courseLearning,
        lessons: {
            page: vi
                .fn<LearningDeliveryClient['lessons']['page']>()
                .mockResolvedValue({ items: [lessonEntry], total: 1, page: 0, pageSize: 20 }),
            detail: vi
                .fn<LearningDeliveryClient['lessons']['detail']>()
                .mockResolvedValue(lessonDetail),
        },
        lessonStudy: {
            complete: vi
                .fn<LearningDeliveryClient['lessonStudy']['complete']>()
                .mockResolvedValue(completionReceipt),
            progress: vi
                .fn<LearningDeliveryClient['lessonStudy']['progress']>()
                .mockResolvedValue(studyProgress),
            checkpoint: vi
                .fn<LearningDeliveryClient['lessonStudy']['checkpoint']>()
                .mockResolvedValue(undefined),
        },
    } satisfies LearningDeliveryClient;
}
export function learningHost(): LearningHost {
    return {
        errors: {
            create: (status, code, message) => new DeliveryFailure(status, code, message),
            isHttpError: (error): error is DeliveryFailure => error instanceof DeliveryFailure,
        },
        renderAssignmentsLink: () => <span>Assignments host slot</span>,
        renderCourseEvidence: (id) => <span>Evidence for {id}</span>,
        renderLessonHistory: (id) => <span>History for {id}</span>,
        renderAssignmentAttestation: () => null,
        renderAttemptDecisions: (id) => <span>Decisions for {id}</span>,
    };
}
export function renderLearning(ui: ReactElement, host = learningHost(), options?: RenderOptions) {
    const wrap = (child: ReactElement) => (
        <LearningHostContext.Provider value={host}>{child}</LearningHostContext.Provider>
    );
    const result = render(wrap(ui), options);
    return { ...result, rerender: (child: ReactElement) => result.rerender(wrap(child)) };
}
