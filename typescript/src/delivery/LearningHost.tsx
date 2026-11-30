import { createContext, useContext, type ReactNode } from 'react';
export interface LearningHttpFailure extends Error {
    readonly status: number;
    readonly code: string;
}
export interface LearningHost {
    readonly errors: {
        create(
            status: number,
            code: 'invalid_response' | 'conflict' | 'authentication_changed',
            message: string,
        ): LearningHttpFailure;
        isHttpError(error: unknown): error is LearningHttpFailure;
    };
    renderAssignmentsLink(): ReactNode;
    renderCourseEvidence(enrollmentId: string, onFailure: (error: unknown) => void): ReactNode;
    renderLessonHistory(lessonId: string, onFailure: (error: unknown) => void): ReactNode;
    renderAssignmentAttestation(
        assignmentId: string | undefined,
        onFailure: (error: unknown) => void,
        onMemoryBlock: (blocked: boolean) => void,
    ): ReactNode;
    renderAttemptDecisions(attemptId: string, onFailure: (error: unknown) => void): ReactNode;
}
export const LearningHostContext = createContext<LearningHost | undefined>(undefined);
export function useLearningHost(): LearningHost {
    const host = useContext(LearningHostContext);
    if (!host) throw new Error('Learning delivery requires a LearningHostContext provider.');
    return host;
}
