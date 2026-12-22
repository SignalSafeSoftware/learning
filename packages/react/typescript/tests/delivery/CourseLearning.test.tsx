import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { CourseEnrollmentBody } from '@signalsafe/learning-core/contracts/delivery/types';
import { CourseLearning } from '../../src/delivery/CourseLearning.js';
import {
    deferred,
    attemptId,
    learningHost,
    running,
    deliveryClient,
    DeliveryFailure,
    enrollment,
    launch,
    lessonId,
    lessonStep,
    renderLearning,
    scenarioVersion,
} from './fixtures/deliveryFixture.js';
function setup(detail: CourseEnrollmentBody = enrollment) {
    const api = deliveryClient(),
        onFailure = vi.fn();
    api.courseLearning.detail.mockResolvedValue(detail);
    return { api, onFailure, enrollmentId: '3' };
}
function finalAssessment(availability: 'ready' | 'locked' | 'completed' = 'locked') {
    return {
        ...lessonStep,
        step_id: '6',
        step_type: 'final_test',
        order: 1,
        required: false,
        scenario_version_id: scenarioVersion,
        availability,
    };
}
describe('course delivery through typed host ports', () => {
    it('reviews a manual lesson completion, keeps assessment prerequisites locked and reloads exact progress', async () => {
        const final = finalAssessment(),
            props = setup({ ...enrollment, final_scenario: final });
        props.api.courseLearning.complete.mockResolvedValue({
            ...enrollment,
            steps: [{ ...lessonStep, availability: 'completed', completed: true }],
            final_scenario: { ...final, availability: 'ready' },
        });
        renderLearning(<CourseLearning {...props} />);
        expect(
            await screen.findByRole('button', { name: 'Open final-test scenario' }),
        ).toBeDisabled();
        expect(
            within(screen.getByRole('list', { name: 'course steps' })).queryByText('Final test'),
        ).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Review lesson completion' }));
        expect(props.api.courseLearning.complete).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: 'Confirm lesson complete' }));
        await screen.findByText('Lesson completion recorded.');
        expect(props.api.courseLearning.complete).toHaveBeenCalledWith(
            expect.objectContaining({ enrollment_id: '3', run_id: '5' }),
            '4',
            expect.any(AbortSignal),
        );
        expect(screen.getByRole('button', { name: 'Open final-test scenario' })).toBeEnabled();
        expect(screen.getByText('Evidence for 3')).toBeVisible();
        expect(screen.getByText('Assignments host slot')).toBeVisible();
    });
    it('cancels a completion review without writing', async () => {
        const props = setup();
        await act(async () => {
            renderLearning(<CourseLearning {...props} />);
        });
        fireEvent.click(await screen.findByRole('button', { name: 'Review lesson completion' }));
        fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
        expect(
            screen.queryByRole('button', { name: 'Confirm lesson complete' }),
        ).not.toBeInTheDocument();
        expect(props.api.courseLearning.complete).not.toHaveBeenCalled();
    });
    it('reports an unconfirmed completion and permits explicit course reload', async () => {
        const props = setup(),
            error = new Error('reply lost');
        props.api.courseLearning.complete.mockRejectedValue(error);
        await act(async () => {
            renderLearning(<CourseLearning {...props} />);
        });
        fireEvent.click(await screen.findByRole('button', { name: 'Review lesson completion' }));
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Confirm lesson complete' }));
        });
        await screen.findByText(
            'Completion was not confirmed. Reload the course before continuing.',
        );
        expect(props.onFailure).toHaveBeenCalledWith(error);
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Reload course' }));
        });
        await waitFor(() => expect(props.api.courseLearning.detail).toHaveBeenCalledTimes(2));
        expect(props.api.courseLearning.complete).toHaveBeenCalledOnce();
    });
    it.each([true, false])(
        'confirms or cancels a completed course restart: %s',
        async (confirm) => {
            const props = setup({
                ...enrollment,
                status: 'completed',
                run_status: 'completed',
                completed_at: '2026-10-24T00:00:00Z',
            });
            await act(async () => {
                renderLearning(<CourseLearning {...props} />);
            });
            const restart = await screen.findByRole('button', { name: 'Restart course' });
            await act(async () => {
                fireEvent.click(restart);
            });
            expect(props.api.courseLearning.restart).not.toHaveBeenCalled();
            await act(async () => {
                fireEvent.click(
                    screen.getByRole('button', {
                        name: confirm ? 'Confirm course restart' : 'Cancel',
                    }),
                );
            });
            if (confirm) {
                await screen.findByText('Course restart confirmed.');
                expect(props.api.courseLearning.restart).toHaveBeenCalledWith(
                    expect.objectContaining({ run_id: '5' }),
                    expect.any(AbortSignal),
                );
                await waitFor(() =>
                    expect(props.api.courseLearning.detail).toHaveBeenCalledTimes(2),
                );
            } else {
                expect(props.api.courseLearning.restart).not.toHaveBeenCalled();
                expect(
                    screen.queryByRole('button', { name: 'Confirm course restart' }),
                ).not.toBeInTheDocument();
            }
        },
    );
    it('does not replay a restart whose response was lost after remount', async () => {
        const props = setup({
            ...enrollment,
            status: 'completed',
            run_status: 'completed',
            completed_at: '2026-10-24T00:00:00Z',
        });
        props.api.courseLearning.restart.mockRejectedValue(new Error('reply lost'));
        const view = renderLearning(<CourseLearning {...props} />);
        const restart = await screen.findByRole('button', { name: 'Restart course' });
        await act(async () => {
            fireEvent.click(restart);
        });
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Confirm course restart' }));
        });
        await screen.findByText(
            'Restart was not confirmed. Reload the course before submitting another request.',
        );
        view.unmount();
        await act(async () => {
            renderLearning(<CourseLearning {...props} />);
        });
        await screen.findByRole('heading', { name: enrollment.name });
        expect(props.api.courseLearning.restart).toHaveBeenCalledOnce();
        expect(sessionStorage).toHaveLength(0);
    });
    it.each([new DeliveryFailure(404, 'not_found'), new Error('offline')])(
        'handles unavailable and failed detail loads separately: %s',
        async (error) => {
            const props = setup();
            props.api.courseLearning.detail.mockRejectedValue(error);
            renderLearning(<CourseLearning {...props} />);
            await screen.findByText(
                error instanceof DeliveryFailure
                    ? 'Your course is unavailable.'
                    : 'course could not be loaded. Reload to check your current access.',
            );
            expect(props.onFailure).toHaveBeenCalledTimes(error instanceof DeliveryFailure ? 0 : 1);
        },
    );
    it('hides the course when the account has no recoverable identity', () => {
        const props = setup();
        props.api.recoveryIdentity.mockImplementation(() => {
            throw new Error('signed out');
        });
        renderLearning(<CourseLearning {...props} />);
        expect(screen.queryByRole('heading')).not.toBeInTheDocument();
        expect(props.api.courseLearning.detail).not.toHaveBeenCalled();
    });
    it('ignores an enrollment reply after switching enrollment identifiers', async () => {
        const props = setup(),
            pending = deferred<CourseEnrollmentBody>();
        props.api.courseLearning.detail.mockReturnValueOnce(pending.promise);
        const view = renderLearning(<CourseLearning {...props} />);
        const signal = props.api.courseLearning.detail.mock.calls[0]?.[1];
        view.rerender(<CourseLearning {...props} enrollmentId="9" />);
        await screen.findByRole('heading', { name: enrollment.name });
        await act(async () => pending.resolve({ ...enrollment, name: 'Private previous course' }));
        expect(signal?.aborted).toBe(true);
        expect(screen.queryByText('Private previous course')).not.toBeInTheDocument();
    });
    it.each(['complete', 'restart'] as const)(
        'aborts pending %s mutations after leaving',
        async (method) => {
            const props = setup(
                method === 'restart' ? { ...enrollment, status: 'completed' } : enrollment,
            );
            const completion = deferred<CourseEnrollmentBody>(),
                restart = deferred<unknown>();
            props.api.courseLearning.complete.mockReturnValue(completion.promise);
            props.api.courseLearning.restart.mockReturnValue(restart.promise);
            const view = renderLearning(<CourseLearning {...props} />);
            fireEvent.click(
                await screen.findByRole('button', {
                    name: method === 'complete' ? 'Review lesson completion' : 'Restart course',
                }),
            );
            fireEvent.click(
                screen.getByRole('button', {
                    name:
                        method === 'complete'
                            ? 'Confirm lesson complete'
                            : 'Confirm course restart',
                }),
            );
            const signal =
                method === 'complete'
                    ? props.api.courseLearning.complete.mock.calls[0]?.[2]
                    : props.api.courseLearning.restart.mock.calls[0]?.[1];
            view.unmount();
            await act(async () => {
                completion.resolve(enrollment);
                restart.resolve(undefined);
            });
            expect(signal?.aborted).toBe(true);
            expect(props.onFailure).not.toHaveBeenCalled();
        },
    );
    it('opens a practice assessment and reads current enrollment again on return', async () => {
        const props = setup(launch.enrollment);
        renderLearning(<CourseLearning {...props} />);
        fireEvent.click(await screen.findByRole('button', { name: 'Open practice scenario' }));
        await screen.findByText('Check this sender?');
        expect(props.api.courseLearning.assessment).toHaveBeenCalledWith(
            launch.enrollment,
            '4',
            undefined,
            expect.any(AbortSignal),
        );
        fireEvent.click(screen.getByRole('button', { name: 'Back to learning' }));
        await screen.findByRole('heading', { name: enrollment.name });
        expect(props.api.courseLearning.detail).toHaveBeenCalledTimes(2);
    });
    it.each(['baseline_test', 'final_test'])(
        'opens an optional %s in the maintained learner',
        async (type) => {
            const assessment = { ...finalAssessment('ready'), step_type: type };
            const props = setup({
                ...enrollment,
                baseline_scenario: type === 'baseline_test' ? assessment : null,
                final_scenario: type === 'final_test' ? assessment : null,
            });
            renderLearning(<CourseLearning {...props} />);
            fireEvent.click(
                await screen.findByRole('button', {
                    name:
                        type === 'baseline_test'
                            ? 'Open baseline scenario'
                            : 'Open final-test scenario',
                }),
            );
            await screen.findByText('Check this sender?');
            expect(props.api.courseLearning.assessment).toHaveBeenCalledWith(
                expect.any(Object),
                '6',
                undefined,
                expect.any(AbortSignal),
            );
        },
    );
    it('opens a lesson from its native id and refreshes progress on return', async () => {
        const props = setup({
            ...enrollment,
            steps: [{ ...lessonStep, lesson_id: lessonId }],
        });
        renderLearning(<CourseLearning {...props} />);
        fireEvent.click(await screen.findByRole('button', { name: 'Open lesson' }));
        await screen.findByText('Local Markdown');
        fireEvent.click(screen.getByRole('button', { name: 'Back to lessons' }));
        await screen.findByRole('heading', { name: enrollment.name });
        expect(props.api.courseLearning.detail).toHaveBeenCalledTimes(2);
    });
    it('browses independent lessons and returns to the course', async () => {
        const props = setup();
        renderLearning(<CourseLearning {...props} />);
        await screen.findByRole('heading', { name: enrollment.name });
        fireEvent.click(screen.getByRole('button', { name: 'Study a lesson' }));
        await screen.findByRole('heading', { name: 'Study a lesson' });
        await waitFor(() => expect(props.api.lessons.page).toHaveBeenCalled());
        fireEvent.click(screen.getByRole('button', { name: 'Back to your course' }));
        await screen.findByRole('heading', { name: enrollment.name });
    });
    it('keeps completed assessment without retained attempt and courses without runs disabled', async () => {
        const props = setup({
            ...enrollment,
            run_id: null,
            final_scenario: finalAssessment('completed'),
            steps: [
                {
                    ...launch.enrollment.steps[0],
                    ...lessonStep,
                    step_type: 'practice_scenario',
                    availability: 'completed',
                    assessment_attempt_id: null,
                },
            ],
        });
        renderLearning(<CourseLearning {...props} />);
        expect(
            await screen.findByRole('button', { name: 'Open final-test scenario' }),
        ).toBeDisabled();
        expect(screen.getByRole('button', { name: 'Open practice scenario' })).toBeDisabled();
    });
    it('uses authored fallback step labels and retains nonmanual completion workflows', async () => {
        const props = setup({
            ...enrollment,
            steps: [{ ...lessonStep, name: '', completion_mode: 'checkpoint' }],
        });
        renderLearning(<CourseLearning {...props} />);
        await screen.findByRole('heading', { name: 'lesson' });
        expect(
            screen.getByText('This step requires its authored completion workflow.'),
        ).toBeVisible();
        expect(screen.getByText('No assessments selected.')).toBeVisible();
    });
});
describe('course evidence and retained delivery states', () => {
    it.each(['awaiting_baseline', 'awaiting_final', 'not_comparable', 'complete'] as const)(
        'renders server-owned knowledge evidence for %s',
        async (state) => {
            const score = {
                total: 3,
                awareness: 1,
                verification: 1,
                impulse_control: 1,
                damage_containment: 0,
            };
            const evidence = {
                attempt_id: '00000000-0000-4000-8000-000000000811',
                scenario_version_id: scenarioVersion,
                score,
            };
            const props = setup({
                ...enrollment,
                knowledge_lift: {
                    state,
                    baseline: state === 'awaiting_baseline' ? null : evidence,
                    final: state === 'not_comparable' || state === 'complete' ? evidence : null,
                    lift: state === 'complete' ? score : null,
                    rubric_digest: state === 'complete' ? 'a'.repeat(64) : null,
                    rubric_version: 'scenario-decision-scoring-v1',
                },
            });
            renderLearning(<CourseLearning {...props} />);
            const panel = await screen.findByRole('region', {
                name: 'Knowledge gained',
            });
            if (state === 'awaiting_baseline')
                expect(panel).toHaveTextContent('Complete the baseline scenario');
            if (state === 'awaiting_final')
                expect(panel).toHaveTextContent('Complete the final-test scenario');
            if (state === 'not_comparable')
                expect(panel).toHaveTextContent(
                    'These assessments do not use a comparable scoring rubric.',
                );
            if (state === 'complete') expect(panel).toHaveTextContent('+3 points');
        },
    );
    it('preserves negative score changes without a positive prefix', async () => {
        const score = {
                total: -2,
                awareness: -2,
                verification: 0,
                impulse_control: 0,
                damage_containment: 0,
            },
            evidence = {
                attempt_id: '00000000-0000-4000-8000-000000000811',
                scenario_version_id: scenarioVersion,
                score,
            };
        const props = setup({
            ...enrollment,
            knowledge_lift: {
                state: 'complete',
                baseline: evidence,
                final: evidence,
                lift: score,
                rubric_digest: 'a'.repeat(64),
                rubric_version: 'scenario-decision-scoring-v1',
            },
        });
        renderLearning(<CourseLearning {...props} />);
        expect(await screen.findByRole('region', { name: 'Knowledge gained' })).toHaveTextContent(
            '-2 points',
        );
    });
    it.each(['baseline_sim', 'post_sim'])(
        'opens the retained %s workflow and returns to current progress',
        async (type) => {
            const props = setup({
                ...enrollment,
                steps: [{ ...lessonStep, step_type: type }],
            });
            renderLearning(<CourseLearning {...props} />);
            fireEvent.click(await screen.findByRole('button', { name: 'Open simulation' }));
            await screen.findByRole('region', { name: 'course simulation' });
            fireEvent.click(screen.getByRole('button', { name: 'Back to course' }));
            await screen.findByRole('heading', { name: enrollment.name });
            expect(props.api.courseLearning.detail).toHaveBeenCalledTimes(2);
        },
    );
    it('disables a completed practice step with no retained assessment even when a run exists', async () => {
        const props = setup({
            ...launch.enrollment,
            steps: launch.enrollment.steps.map((item) => ({
                ...item,
                availability: 'completed',
                assessment_attempt_id: null,
            })),
        });
        renderLearning(<CourseLearning {...props} />);
        expect(
            await screen.findByRole('button', { name: 'Open practice scenario' }),
        ).toBeDisabled();
    });
    it('uses a plain lesson fallback in completion confirmation for a missing authored name', async () => {
        const props = setup({
            ...enrollment,
            steps: [{ ...lessonStep, name: '' }],
        });
        await act(async () => {
            renderLearning(<CourseLearning {...props} />);
        });
        fireEvent.click(screen.getByRole('button', { name: 'Review lesson completion' }));
        expect(screen.getByText('Confirm that you have completed this lesson.')).toBeVisible();
    });
    it('does not report a detail rejection after leaving', async () => {
        const props = setup(),
            pending = deferred<CourseEnrollmentBody>();
        props.api.courseLearning.detail.mockReturnValue(pending.promise);
        const view = renderLearning(<CourseLearning {...props} />);
        view.unmount();
        await act(async () => pending.reject(new Error('aborted')));
        expect(props.onFailure).not.toHaveBeenCalled();
    });
    it.each(['complete', 'restart'] as const)(
        'does not report an aborted %s mutation failure',
        async (method) => {
            const props = setup(
                    method === 'restart' ? { ...enrollment, status: 'completed' } : enrollment,
                ),
                completion = deferred<CourseEnrollmentBody>(),
                restart = deferred<unknown>();
            props.api.courseLearning.complete.mockReturnValue(completion.promise);
            props.api.courseLearning.restart.mockReturnValue(restart.promise);
            const view = renderLearning(<CourseLearning {...props} />);
            fireEvent.click(
                await screen.findByRole('button', {
                    name: method === 'complete' ? 'Review lesson completion' : 'Restart course',
                }),
            );
            fireEvent.click(
                screen.getByRole('button', {
                    name:
                        method === 'complete'
                            ? 'Confirm lesson complete'
                            : 'Confirm course restart',
                }),
            );
            view.unmount();
            await act(async () => {
                if (method === 'complete') completion.reject(new Error('aborted'));
                else restart.reject(new Error('aborted'));
            });
            expect(props.onFailure).not.toHaveBeenCalled();
        },
    );
});
it('keeps completed optional assessments without retained attempts unavailable even in an existing run', async () => {
    const props = setup({
        ...enrollment,
        final_scenario: finalAssessment('completed'),
        steps: [{ ...lessonStep, required: false }],
    });
    renderLearning(<CourseLearning {...props} />);
    expect(await screen.findByRole('button', { name: 'Open final-test scenario' })).toBeDisabled();
    expect(
        within(screen.getByRole('list', { name: 'course steps' })).getByText(/Optional/),
    ).toBeVisible();
});

it('shows acknowledgement and existing scenario decisions on course details, not in the test', async () => {
    const final = {
        ...finalAssessment('ready'),
        assessment_attempt_id: attemptId,
    };
    const props = setup({ ...enrollment, final_scenario: final });
    const host = learningHost();
    const assignmentId = '00000000-0000-4000-8000-000000000999';
    props.api.courseLearning.assessment.mockResolvedValue({
        ...running,
        assignment_id: assignmentId,
    });
    host.renderAssignmentAttestation = (id) => <button>Acknowledge assignment {id}</button>;
    renderLearning(<CourseLearning {...props} />, host);
    expect(
        await screen.findByRole('button', {
            name: `Acknowledge assignment ${assignmentId}`,
        }),
    ).toBeVisible();
    expect(screen.getByText(`Decisions for ${attemptId}`)).toBeVisible();
    expect(props.api.courseLearning.assessment).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ enrollment_id: '3' }),
        '6',
        attemptId,
        expect.any(AbortSignal),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Open final-test scenario' }));
    await screen.findByRole('button', { name: 'Verify' });
    expect(
        screen.queryByRole('button', { name: /Acknowledge assignment/ }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(`Decisions for ${attemptId}`)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back to learning' }));
    expect(await screen.findByText(`Decisions for ${attemptId}`)).toBeVisible();
    expect(await screen.findByRole('button', { name: /Acknowledge assignment/ })).toBeVisible();
});
it('never starts an assessment just to show course records', async () => {
    const props = setup(),
        host = learningHost();
    host.renderAssignmentAttestation = () => <button>Acknowledge assignment</button>;
    renderLearning(<CourseLearning {...props} />, host);
    await screen.findByRole('button', { name: 'Acknowledge assignment' });
    expect(props.api.courseLearning.assessment).not.toHaveBeenCalled();
});

it('reports current course-record failures and ignores results and failures after departure', async () => {
    const detail = {
        ...enrollment,
        final_scenario: { ...finalAssessment('ready'), name: '', assessment_attempt_id: attemptId },
    };
    const props = setup(detail);
    const failure = new Error('Records unavailable');
    props.api.courseLearning.assessment.mockRejectedValueOnce(failure);
    const view = renderLearning(<CourseLearning {...props} />);
    await waitFor(() => expect(props.onFailure).toHaveBeenCalledWith(failure));
    expect(screen.getByRole('region', { name: 'Scenario attempt' })).toBeVisible();
    view.unmount();
    props.onFailure.mockClear();
    const pending = deferred<typeof running>();
    props.api.courseLearning.assessment.mockReturnValueOnce(pending.promise);
    const next = renderLearning(<CourseLearning {...props} />);
    await waitFor(() => expect(props.api.courseLearning.assessment).toHaveBeenCalledTimes(2));
    next.unmount();
    await act(async () => pending.resolve(running));
    const rejected = deferred<typeof running>();
    props.api.courseLearning.assessment.mockReturnValueOnce(rejected.promise);
    const last = renderLearning(<CourseLearning {...props} />);
    await waitFor(() => expect(props.api.courseLearning.assessment).toHaveBeenCalledTimes(3));
    last.unmount();
    await act(async () => rejected.reject(failure));
    expect(props.onFailure).not.toHaveBeenCalled();
});

it('shows unassigned course acknowledgements when retained assessment results have no assignment', async () => {
    const props = setup({
        ...enrollment,
        final_scenario: { ...finalAssessment('ready'), assessment_attempt_id: attemptId },
    });
    props.api.courseLearning.assessment.mockResolvedValue({ ...running, assignment_id: null });
    const host = learningHost();
    host.renderAssignmentAttestation = (id) => <output>Assignment {id ?? 'none'}</output>;
    renderLearning(<CourseLearning {...props} />, host);
    expect(await screen.findByText('Assignment none')).toBeVisible();
});
