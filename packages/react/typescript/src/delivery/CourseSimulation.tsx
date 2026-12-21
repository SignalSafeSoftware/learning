/** Course scope adapter; shared simulator screens, composition and theme remain the owners. */
import { useMemo } from 'react';
import type {
    CourseEnrollmentBody,
    RunPlaybackBody,
} from '@signalsafe/learning-core/contracts/delivery/types';
import { SimulationPlayer, type SimulationSession } from './SimulationPlayer.js';
import { simulationEventBodySchema } from '@signalsafe/learning-core/delivery/simulationValidation';
import type { CourseLearningPort } from './ports.js';
export function CourseSimulation({
    api,
    enrollment,
    stepId,
    onBack,
    onFailure,
}: Readonly<{
    api: CourseLearningPort;
    enrollment: CourseEnrollmentBody;
    stepId: string;
    onBack: () => void;
    onFailure: (error: unknown) => void;
}>) {
    let scope = '';
    try {
        scope = JSON.stringify([
            api.recoveryIdentity(),
            enrollment.enrollment_id,
            enrollment.run_id,
            stepId,
        ]);
    } catch {
        /* Hide prior-account playback. */
    }
    const session = useMemo<SimulationSession<RunPlaybackBody>>(
        () => ({
            async load(resume, signal) {
                if (!resume) await api.startSimulator(enrollment, stepId, signal);
                signal.throwIfAborted();
                return api.playback(enrollment, stepId, signal);
            },
            async event(current, body, signal) {
                await api.event(
                    enrollment,
                    stepId,
                    current.attempt_id,
                    simulationEventBodySchema.parse(body),
                    signal,
                );
                signal.throwIfAborted();
                return { simulation: await api.playback(enrollment, stepId, signal) };
            },
        }),
        [api, enrollment, stepId],
    );
    return scope ? (
        <SimulationPlayer
            key={scope}
            session={session}
            title={
                enrollment.steps.find((step) => step.step_id === stepId)?.name ??
                'Course simulation'
            }
            label="course simulation"
            backLabel="Back to course"
            canStart={
                enrollment.steps.find((step) => step.step_id === stepId)?.availability !==
                'completed'
            }
            onBack={onBack}
            onFailure={onFailure}
        />
    ) : null;
}
