import type { TableQuery } from '@signalsafe/data-table/configuration';
import type {
    CourseEnrollmentBody,
    LearnerAttemptResponse,
    LearnerDecisionRequest,
    LearnerDecisionResponse,
    RunPlaybackBody,
    RunEventBody,
    LessonDetail,
    LessonEntryBody,
    LessonCompletionBody,
    LessonStudyProgressBody,
    LessonSelfCheckRequest,
} from '@signalsafe/learning-core/contracts/delivery/types';
import type { LessonStudyTarget } from '@signalsafe/learning-core/delivery/lessonStudy';
export interface LearningIdentity {
    readonly tenant_id: string;
    readonly user_id: string;
    readonly profile_id: string;
}
export interface CourseLearningPort {
    recoveryIdentity(): LearningIdentity;
    detail(enrollment: string, signal?: AbortSignal): Promise<CourseEnrollmentBody>;
    complete(
        enrollment: CourseEnrollmentBody,
        stepId: string,
        signal?: AbortSignal,
    ): Promise<CourseEnrollmentBody>;
    restart(enrollment: CourseEnrollmentBody, signal?: AbortSignal): Promise<unknown>;
    assessment(
        enrollment: CourseEnrollmentBody,
        stepId: string,
        attemptId?: string,
        signal?: AbortSignal,
    ): Promise<LearnerAttemptResponse>;
    decide(
        enrollment: CourseEnrollmentBody,
        stepId: string,
        attemptId: string,
        command: Omit<
            LearnerDecisionRequest,
            'attempt_id' | 'enrollment_id' | 'run_id' | 'step_id'
        >,
        signal?: AbortSignal,
    ): Promise<LearnerDecisionResponse>;
    startSimulator(
        enrollment: CourseEnrollmentBody,
        stepId: string,
        signal?: AbortSignal,
    ): Promise<unknown>;
    playback(
        enrollment: CourseEnrollmentBody,
        stepId: string,
        signal?: AbortSignal,
    ): Promise<RunPlaybackBody>;
    event(
        enrollment: CourseEnrollmentBody,
        stepId: string,
        attemptId: string,
        command: Omit<RunEventBody, 'attempt_id' | 'enrollment_id' | 'run_id' | 'step_id'>,
        signal?: AbortSignal,
    ): Promise<unknown>;
}
export interface LearningDeliveryClient {
    recoveryIdentity(): LearningIdentity;
    readonly courseLearning: CourseLearningPort;
    readonly lessons: {
        page(
            query: TableQuery,
            signal?: AbortSignal,
        ): Promise<{ items: LessonEntryBody[]; total: number; page: number; pageSize: number }>;
        detail(id: string, signal?: AbortSignal): Promise<LessonDetail>;
    };
    readonly lessonStudy: {
        complete(target: LessonStudyTarget, signal?: AbortSignal): Promise<LessonCompletionBody>;
        progress(target: LessonStudyTarget, signal?: AbortSignal): Promise<LessonStudyProgressBody>;
        checkpoint(
            target: LessonStudyTarget,
            command: Omit<LessonSelfCheckRequest, 'lesson_id' | 'source_revision'>,
            signal?: AbortSignal,
        ): Promise<unknown>;
    };
}
