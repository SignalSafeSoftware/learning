import { useEffect, useState } from 'react';
import type { CourseEnrollmentBody } from '@signalsafe/learning-core/contracts/delivery/types';
import type { CourseLearningPort } from './ports.js';
import { useLearningHost } from './LearningHost.js';

/** Course records stay outside the assessment workspace; reading never starts an attempt. */
export function CourseLearningRecords({
    api,
    enrollment,
    onFailure,
    onMemoryBlock,
}: Readonly<{
    api: CourseLearningPort;
    enrollment: CourseEnrollmentBody;
    onFailure: (error: unknown) => void;
    onMemoryBlock: (blocked: boolean) => void;
}>) {
    const host = useLearningHost();
    const activities = [
        enrollment.baseline_scenario,
        ...enrollment.steps,
        enrollment.final_scenario,
    ];
    const attempts = activities.flatMap((activity) =>
        activity?.assessment_attempt_id
            ? [
                  {
                      stepId: activity.step_id,
                      attemptId: activity.assessment_attempt_id,
                      name: activity.name,
                  },
              ]
            : [],
    );
    const [assignments, setAssignments] = useState<readonly string[]>();
    useEffect(() => {
        const controller = new AbortController();
        const existing = [
            enrollment.baseline_scenario,
            ...enrollment.steps,
            enrollment.final_scenario,
        ];
        void Promise.all(
            existing.flatMap((activity) =>
                activity?.assessment_attempt_id
                    ? [
                          api.assessment(
                              enrollment,
                              activity.step_id,
                              activity.assessment_attempt_id,
                              controller.signal,
                          ),
                      ]
                    : [],
            ),
        )
            .then((values) => {
                if (!controller.signal.aborted)
                    setAssignments([
                        ...new Set(
                            values.flatMap((value) =>
                                value.assignment_id ? [value.assignment_id] : [],
                            ),
                        ),
                    ]);
            })
            .catch((error: unknown) => {
                if (!controller.signal.aborted) onFailure(error);
            });
        return () => controller.abort();
    }, [api, enrollment, onFailure]);
    return (
        <section aria-label="Course acknowledgements and decisions">
            {assignments &&
                (assignments.length > 0 ? assignments : [undefined]).map((id) => (
                    <div key={id ?? 'unassigned'}>
                        {host.renderAssignmentAttestation(id, onFailure, onMemoryBlock)}
                    </div>
                ))}
            {attempts.map((attempt) => (
                <section key={attempt.attemptId} aria-label={attempt.name || 'Scenario attempt'}>
                    <h3>{attempt.name || 'Scenario attempt'}</h3>
                    {host.renderAttemptDecisions(attempt.attemptId, onFailure)}
                </section>
            ))}
        </section>
    );
}
