import { courseLearningActivity } from '@signalsafe/learning-core/delivery/courseLearningActivity';
import { CourseStepType } from '../courses/CourseStepType.js';
import {
    DetailActionGroup,
    DetailActionButton,
} from '@signalsafe/platform-react/DetailActionGroup';
import { PropertyTable, PropertyRow } from '@signalsafe/platform-react/PropertyTable';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CourseEnrollmentBody } from '@signalsafe/learning-core/contracts/delivery/types';
import type { LearningDeliveryClient } from './ports.js';
import { useLearningHost } from './LearningHost.js';
import { Learner } from './Learner.js';
import { CourseLearningRecords } from './CourseLearningRecords.js';
import { CourseSimulation } from './CourseSimulation.js';
import { LessonStudy } from './LessonStudy.js';
import { LessonReader } from './LessonReader.js';
import type { LearnerLaunch } from '@signalsafe/learning-core/delivery/learnerModel';
function signedScore(total: number): string {
    return `${total > 0 ? '+' : ''}${total} points`;
}

export function CourseLearning(
    props: Readonly<{
        api: LearningDeliveryClient;
        onFailure: (error: unknown) => void;
        enrollmentId: string;
    }>,
) {
    let scope = '';
    try {
        scope = JSON.stringify(props.api.recoveryIdentity());
    } catch {
        /* Never expose a previous account's enrollment. */
    }
    return scope ? (
        <CourseLearningSession key={JSON.stringify([scope, props.enrollmentId])} {...props} />
    ) : null;
}
function CourseLearningSession({
    api,
    onFailure,
    enrollmentId,
}: Readonly<{
    api: LearningDeliveryClient;
    enrollmentId: string;
    onFailure: (error: unknown) => void;
}>) {
    const [detail, setDetail] = useState<CourseEnrollmentBody>();
    const [studyingLesson, setStudyingLesson] = useState(false);
    const [selectedLessonId, setSelectedLessonId] = useState<string>();
    const [reload, setReload] = useState(0);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [attestationMemory, setAttestationMemory] = useState(false);
    const blocked = busy || attestationMemory;
    const [message, setMessage] = useState('');
    const [selected, setSelected] = useState<string>();
    const [confirmRestart, setConfirmRestart] = useState(false);
    const host = useLearningHost();
    const client = api.courseLearning;
    const mutation = useRef<AbortController | undefined>(undefined);
    useEffect(() => () => mutation.current?.abort(), []);
    const refresh = useCallback(() => {
        setSelected(undefined);
        setConfirmRestart(false);
        setDetail(undefined);
        setReload((value) => value + 1);
    }, []);
    const requestInputs1 = [client, onFailure, enrollmentId, reload, host.errors] as const;
    const [previousRequestInputs1, setPreviousRequestInputs1] = useState<typeof requestInputs1>();
    if (
        !previousRequestInputs1 ||
        requestInputs1.some((value, index) => !Object.is(value, previousRequestInputs1[index]))
    ) {
        setPreviousRequestInputs1(requestInputs1);
        setLoading(true);
        setDetail(undefined);
    }
    useEffect(() => {
        const controller = new AbortController();

        void client
            .detail(enrollmentId, controller.signal)
            .then((value) => {
                if (!controller.signal.aborted) setDetail(value);
            })
            .catch((error: unknown) => {
                if (controller.signal.aborted) return;
                if (host.errors.isHttpError(error) && error.status === 404)
                    setMessage('Your course is unavailable.');
                else {
                    setMessage('course could not be loaded. Reload to check your current access.');
                    onFailure(error);
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, [client, onFailure, enrollmentId, reload, host.errors]);
    const knowledgeLift = detail?.knowledge_lift;
    const step = detail && selected ? courseLearningActivity(detail, selected) : undefined;
    const source = useMemo<LearnerLaunch | undefined>(
        () =>
            detail &&
            (step?.step_type === 'baseline_test' ||
                step?.step_type === 'practice_scenario' ||
                step?.step_type === 'final_test')
                ? { kind: 'course', id: step.step_id, enrollment: detail }
                : undefined,
        [detail, step],
    );
    async function restart() {
        if (mutation.current || detail?.status !== 'completed' || detail.run_id === null) return;
        const controller = new AbortController();
        mutation.current = controller;
        setBusy(true);
        try {
            await client.restart(detail, controller.signal);
            if (controller.signal.aborted) return;
            setConfirmRestart(false);
            setMessage('Course restart confirmed.');
            refresh();
        } catch (error) {
            if (controller.signal.aborted) return;
            setMessage(
                'Restart was not confirmed. Reload the course before submitting another request.',
            );
            onFailure(error);
        } finally {
            mutation.current = undefined;
            if (!controller.signal.aborted) setBusy(false);
        }
    }
    async function complete() {
        if (mutation.current || !detail || !step) return;
        const controller = new AbortController();
        mutation.current = controller;
        setBusy(true);
        try {
            const value = await client.complete(detail, step.step_id, controller.signal);
            if (controller.signal.aborted) return;
            setDetail(value);
            setMessage('Lesson completion recorded.');
        } catch (error) {
            if (controller.signal.aborted) return;
            setMessage('Completion was not confirmed. Reload the course before continuing.');
            onFailure(error);
        } finally {
            mutation.current = undefined;
            if (!controller.signal.aborted) setBusy(false);
        }
    }
    if (selectedLessonId)
        return (
            <LessonReader
                api={api}
                entry={{ lesson_id: selectedLessonId }}
                onBack={() => {
                    setSelectedLessonId(undefined);
                    refresh();
                }}
                onFailure={onFailure}
            />
        );
    if (studyingLesson)
        return (
            <LessonStudy api={api} onBack={() => setStudyingLesson(false)} onFailure={onFailure} />
        );
    if (detail && step && source)
        return (
            <Learner
                key={`${detail.enrollment_id}:${detail.run_id}:${step.step_id}`}
                api={api}
                source={source}
                profileId={detail.profile_id}
                onFailure={onFailure}
                onBack={refresh}
            />
        );
    if (detail && step && (step.step_type === 'baseline_sim' || step.step_type === 'post_sim'))
        return (
            <CourseSimulation
                api={client}
                enrollment={detail}
                stepId={step.step_id}
                onBack={refresh}
                onFailure={onFailure}
            />
        );
    return (
        <section aria-labelledby="learning-title" aria-busy={loading || busy}>
            <h2 id="learning-title">{detail?.name ?? 'Your course'}</h2>
            <button
                className="btn btn-outline-primary mb-3"
                disabled={blocked}
                onClick={() => setStudyingLesson(true)}
            >
                Study a lesson
            </button>
            <div className="d-flex flex-wrap gap-2 mb-3">
                <PropertyTable
                    className="w-100"
                    title="learning properties"
                    headerActions={
                        <DetailActionGroup label="learning properties actions">
                            <DetailActionButton
                                icon="refresh"
                                label={'Reload course'}
                                disabled={blocked}
                                onClick={refresh}
                            />
                        </DetailActionGroup>
                    }
                >
                    <PropertyRow label="Course">{detail?.name ?? 'Not loaded'}</PropertyRow>
                </PropertyTable>
            </div>
            {host.renderAssignmentsLink()}
            {loading && (
                <p>
                    <output>Loading course…</output>
                </p>
            )}
            {message && (
                <p>
                    <output>{message}</output>
                </p>
            )}
            {detail && (
                <>
                    <p>Status: {detail.status.replaceAll('_', ' ')}</p>
                    {knowledgeLift && (
                        <section className="card mb-3" aria-label="Knowledge gained">
                            <div className="card-body">
                                <h3 className="h5">Knowledge gained</h3>
                                <dl className="row mb-0">
                                    <dt className="col-sm-4">Baseline score</dt>
                                    <dd className="col-sm-8">
                                        {knowledgeLift.baseline?.score.total ?? 'Not available'}
                                    </dd>
                                    <dt className="col-sm-4">Final-test score</dt>
                                    <dd className="col-sm-8">
                                        {knowledgeLift.final?.score.total ?? 'Not available'}
                                    </dd>
                                    <dt className="col-sm-4">Change in score</dt>
                                    <dd className="col-sm-8">
                                        {knowledgeLift.state === 'complete' && knowledgeLift.lift
                                            ? signedScore(knowledgeLift.lift.total)
                                            : 'Not available'}
                                    </dd>
                                </dl>
                                {knowledgeLift.state === 'awaiting_baseline' && (
                                    <p className="mb-0">
                                        Complete the baseline scenario to establish your starting
                                        score.
                                    </p>
                                )}
                                {knowledgeLift.state === 'awaiting_final' && (
                                    <p className="mb-0">
                                        Complete the final-test scenario to measure your change in
                                        knowledge.
                                    </p>
                                )}
                                {knowledgeLift.state === 'not_comparable' && (
                                    <p className="mb-0">
                                        These assessments do not use a comparable scoring rubric.
                                    </p>
                                )}
                            </div>
                        </section>
                    )}
                    <section aria-label="Course assessments" className="mb-3">
                        <h3>Course assessments</h3>
                        {[detail.baseline_scenario, detail.final_scenario].map(
                            (assessment) =>
                                assessment && (
                                    <div className="card mb-3" key={assessment.step_id}>
                                        <div className="card-body">
                                            <h4 className="h5">
                                                <CourseStepType type={assessment.step_type} />
                                            </h4>
                                            <p>
                                                {assessment.name} · {assessment.availability} ·
                                                Optional
                                            </p>
                                            <button
                                                className="btn btn-outline-primary"
                                                disabled={
                                                    blocked ||
                                                    assessment.availability === 'locked' ||
                                                    detail.run_id === null ||
                                                    (assessment.availability === 'completed' &&
                                                        assessment.assessment_attempt_id === null)
                                                }
                                                onClick={() => setSelected(assessment.step_id)}
                                            >
                                                Open{' '}
                                                {assessment.step_type === 'baseline_test'
                                                    ? 'baseline scenario'
                                                    : 'final-test scenario'}
                                            </button>
                                        </div>
                                    </div>
                                ),
                        )}
                        {!detail.baseline_scenario && !detail.final_scenario && (
                            <p>No assessments selected.</p>
                        )}
                    </section>
                    <ol className="list-unstyled" aria-label="course steps">
                        {detail.steps.map((item) => {
                            const hasRun = detail.run_id !== null;
                            const lessonId = item.lesson_id;
                            function renderStepAction() {
                                if (
                                    item.step_type === 'lesson' &&
                                    item.completion_mode === 'manual'
                                )
                                    return (
                                        <button
                                            className="btn btn-outline-primary"
                                            disabled={blocked || item.availability !== 'ready'}
                                            onClick={() => setSelected(item.step_id)}
                                        >
                                            Review lesson completion
                                        </button>
                                    );
                                if (
                                    ['practice_scenario', 'baseline_sim', 'post_sim'].includes(
                                        item.step_type,
                                    )
                                )
                                    return (
                                        <button
                                            className="btn btn-outline-primary"
                                            disabled={
                                                blocked ||
                                                item.availability === 'locked' ||
                                                !hasRun ||
                                                (item.step_type === 'practice_scenario' &&
                                                    item.availability === 'completed' &&
                                                    item.assessment_attempt_id === null)
                                            }
                                            onClick={() => setSelected(item.step_id)}
                                        >
                                            Open{' '}
                                            {item.step_type === 'practice_scenario'
                                                ? 'practice scenario'
                                                : 'simulation'}
                                        </button>
                                    );
                                return <p>This step requires its authored completion workflow.</p>;
                            }
                            return (
                                <li className="card mb-3" key={item.step_id}>
                                    <div className="card-body">
                                        <h3 className="h5">
                                            {item.name || item.step_type.replaceAll('_', ' ')}
                                        </h3>
                                        <p>
                                            <CourseStepType type={item.step_type} /> ·{' '}
                                            {item.availability} ·{' '}
                                            {item.required ? 'Required' : 'Optional'}
                                        </p>
                                        {item.step_type === 'lesson' && lessonId !== null && (
                                            <button
                                                className="btn btn-outline-primary me-2"
                                                disabled={blocked}
                                                onClick={() => setSelectedLessonId(lessonId)}
                                            >
                                                Open lesson
                                            </button>
                                        )}
                                        {renderStepAction()}
                                    </div>
                                </li>
                            );
                        })}
                    </ol>
                    {step?.step_type === 'lesson' && (
                        <div className="card mb-3">
                            <div className="card-body">
                                <h3 className="h5">Confirm lesson completion</h3>
                                <p>Confirm that you have completed {step.name || 'this lesson'}.</p>
                                <button
                                    className="btn btn-primary"
                                    disabled={blocked || step.availability !== 'ready'}
                                    onClick={() => void complete()}
                                >
                                    Confirm lesson complete
                                </button>
                                <button
                                    className="btn btn-outline-secondary ms-2"
                                    disabled={blocked}
                                    onClick={() => setSelected(undefined)}
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    )}
                    {detail.status === 'completed' && detail.run_id !== null && !confirmRestart && (
                        <button
                            className="btn btn-outline-primary"
                            disabled={blocked}
                            onClick={() => setConfirmRestart(true)}
                        >
                            Restart course
                        </button>
                    )}
                    {confirmRestart && detail.status === 'completed' && detail.run_id !== null && (
                        <div className="card">
                            <div className="card-body">
                                <p>
                                    Start a new run of this completed course? Existing learning
                                    history will be retained.
                                </p>
                                <button
                                    className="btn btn-primary"
                                    disabled={blocked}
                                    onClick={() => void restart()}
                                >
                                    Confirm course restart
                                </button>
                                <button
                                    className="btn btn-outline-secondary ms-2"
                                    disabled={blocked}
                                    onClick={() => setConfirmRestart(false)}
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    )}
                    <CourseLearningRecords
                        api={client}
                        enrollment={detail}
                        onFailure={onFailure}
                        onMemoryBlock={setAttestationMemory}
                    />
                    {host.renderCourseEvidence(detail.enrollment_id, onFailure)}
                </>
            )}
        </section>
    );
}
