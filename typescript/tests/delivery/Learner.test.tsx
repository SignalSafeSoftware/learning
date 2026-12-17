import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type {
    LearnerAttemptResponse,
    LearnerDecisionResponse,
} from '@signalsafe/learning-core/contracts/delivery/types';
import { Learner } from '../../src/delivery/Learner.js';
import {
    attemptId,
    deferred,
    deliveryClient,
    DeliveryFailure,
    finished,
    launch,
    learningHost,
    renderLearning,
    running,
} from './fixtures/deliveryFixture.js';
function setup() {
    return {
        api: deliveryClient(),
        source: launch,
        profileId: '1',
        onBack: vi.fn(),
        onFailure: vi.fn(),
    };
}
function runningNode(type: string): LearnerAttemptResponse {
    if (running.state.status !== 'running') throw new Error('Expected running fixture');
    return {
        ...running,
        state: { ...running.state, node: { ...running.state.node, type } },
    };
}
function decision(
    attempt = finished,
    feedback: LearnerDecisionResponse['feedback'] = null,
): LearnerDecisionResponse {
    return {
        event_id: attemptId,
        attempt,
        applied_delta: running.state.score,
        feedback,
    };
}
describe('maintained learner and host integrations', () => {
    it('starts a scoped assessment and renders shared choices without exposing authoring details', async () => {
        const props = setup();
        renderLearning(<Learner {...props} />);
        expect(await screen.findByRole('button', { name: 'Verify' })).toBeVisible();
        expect(document.querySelector('.tree-spec-decision-view')).toBeInTheDocument();
        expect(screen.queryByText(/render_hints|variant/i)).not.toBeInTheDocument();
        expect(props.api.courseLearning.assessment).toHaveBeenCalledExactlyOnceWith(
            launch.enrollment,
            '4',
            undefined,
            expect.any(AbortSignal),
        );
        expect(screen.queryByText(`Decisions for ${attemptId}`)).not.toBeInTheDocument();
    });
    it('submits the authored choice and displays server scores, feedback and keyboard focus', async () => {
        const props = setup();
        props.api.courseLearning.decide.mockResolvedValue(
            decision(finished, {
                key: 'verify',
                title: 'Good check',
                body: 'You checked first.',
                red_flags: ['Urgency'],
                takeaway: 'Verify independently',
            }),
        );
        renderLearning(<Learner {...props} />);
        fireEvent.click(await screen.findByRole('button', { name: 'Verify' }));
        await screen.findByText('Safe');
        expect(screen.getByText('Good check')).toBeVisible();
        expect(screen.getByRole('region', { name: 'Attempt score' })).toHaveTextContent('-3');
        expect(props.api.courseLearning.decide).toHaveBeenCalledWith(
            launch.enrollment,
            '4',
            attemptId,
            expect.objectContaining({
                expected_sequence: 3,
                node_id: 's',
                choice_id: 'verify',
                presented: { sender: '', domain: '', channel: 'prompt' },
            }),
            expect.any(AbortSignal),
        );
        expect(screen.getByRole('heading', { name: running.title })).toHaveFocus();
        fireEvent.click(screen.getByRole('button', { name: /Close/i }));
        await waitFor(() => expect(screen.queryByText('Good check')).not.toBeInTheDocument());
    });
    it('continues with the server-projected next node', async () => {
        const props = setup();
        if (running.state.status !== 'running') throw new Error('Expected running fixture');
        const next = {
            ...running,
            state: {
                ...running.state,
                sequence: 4,
                node: {
                    ...running.state.node,
                    id: 'next',
                    prompt: 'Next question',
                    choices: [{ id: 'next', label: 'Continue' }],
                },
            },
        };
        props.api.courseLearning.decide.mockResolvedValue(decision(next));
        renderLearning(<Learner {...props} />);
        fireEvent.click(await screen.findByRole('button', { name: 'Verify' }));
        expect(await screen.findByText('Next question')).toBeVisible();
        expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled();
    });
    it.each(['sms', 'call', 'email', 'web', 'reveal', 'calendar'])(
        'presents authored %s content and exact channel to the decision port',
        async (type) => {
            const props = setup();
            props.api.courseLearning.assessment.mockResolvedValue(runningNode(type));
            renderLearning(<Learner {...props} />);
            await screen.findByText('Check this sender?');
            fireEvent.click(screen.getByRole('button', { name: 'Verify' }));
            await screen.findByText('Safe');
            expect(props.api.courseLearning.decide).toHaveBeenCalledWith(
                expect.any(Object),
                '4',
                attemptId,
                expect.objectContaining({
                    presented: { sender: '', domain: '', channel: type },
                }),
                expect.any(AbortSignal),
            );
        },
    );
    it('resumes the retained assessment id and reuses it when explicitly reloading', async () => {
        const props = setup();
        props.source = {
            ...launch,
            enrollment: {
                ...launch.enrollment,
                steps: launch.enrollment.steps.map((step) => ({
                    ...step,
                    assessment_attempt_id: attemptId,
                })),
            },
        };
        renderLearning(<Learner {...props} />);
        await screen.findByRole('button', { name: 'Verify' });
        expect(props.api.courseLearning.assessment).toHaveBeenCalledWith(
            props.source.enrollment,
            '4',
            attemptId,
            expect.any(AbortSignal),
        );
        fireEvent.click(screen.getByRole('button', { name: 'Reload attempt' }));
        await waitFor(() => expect(props.api.courseLearning.assessment).toHaveBeenCalledTimes(2));
        expect(props.api.courseLearning.assessment.mock.calls[1]?.[2]).toBe(attemptId);
    });
    it.each([
        new DeliveryFailure(403, 'forbidden'),
        new DeliveryFailure(404, 'not_found'),
        new DeliveryFailure(409, 'conflict'),
    ])('reloads persisted state explicitly after an unconfirmed decision: %s', async (error) => {
        const props = setup();
        props.api.courseLearning.decide.mockRejectedValue(error);
        props.api.courseLearning.assessment
            .mockResolvedValueOnce(running)
            .mockResolvedValue(finished);
        renderLearning(<Learner {...props} />);
        fireEvent.click(await screen.findByRole('button', { name: 'Verify' }));
        await screen.findByText(/Reload the attempt before choosing again/);
        expect(screen.queryByRole('button', { name: 'Verify' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Retry decision' })).not.toBeInTheDocument();
        expect(props.onFailure).toHaveBeenCalledWith(error);
        fireEvent.click(screen.getByRole('button', { name: 'Reload attempt' }));
        await screen.findByText('Safe');
        expect(props.api.courseLearning.decide).toHaveBeenCalledOnce();
        expect(props.api.courseLearning.assessment.mock.calls[1]?.[2]).toBe(attemptId);
    });
    it('blocks duplicate decisions and reloads while a command is pending', async () => {
        const props = setup(),
            pending = deferred<LearnerDecisionResponse>();
        props.api.courseLearning.decide.mockReturnValue(pending.promise);
        renderLearning(<Learner {...props} />);
        fireEvent.click(await screen.findByRole('button', { name: 'Verify' }));
        expect(screen.getByRole('button', { name: 'Verify' })).toBeDisabled();
        expect(screen.getByRole('button', { name: 'Reload attempt' })).toBeDisabled();
        fireEvent.click(screen.getByRole('button', { name: 'Ignore' }));
        expect(props.api.courseLearning.decide).toHaveBeenCalledOnce();
        await act(async () => pending.resolve(decision()));
        await screen.findByText('Safe');
    });
    it('reports a failed assessment load and allows a current state read', async () => {
        const props = setup();
        props.api.courseLearning.assessment.mockRejectedValueOnce(new Error('offline'));
        renderLearning(<Learner {...props} />);
        await screen.findByText(/The attempt could not be loaded/);
        expect(props.onFailure).toHaveBeenCalledOnce();
        fireEvent.click(screen.getByRole('button', { name: 'Reload attempt' }));
        await screen.findByRole('button', { name: 'Verify' });
    });
    it.each([{ profile_id: '2' }, { scenario_version_id: '00000000-0000-4000-8000-000000000999' }])(
        'rejects a loaded assessment outside course scope: %j',
        async (change) => {
            const props = setup();
            props.api.courseLearning.assessment.mockResolvedValue({
                ...running,
                ...change,
            });
            renderLearning(<Learner {...props} />);
            await waitFor(() =>
                expect(props.onFailure).toHaveBeenCalledWith(
                    expect.objectContaining({ code: 'invalid_response' }),
                ),
            );
            expect(screen.queryByText('Check this sender?')).not.toBeInTheDocument();
        },
    );
    it.each([
        { profile_id: '2' },
        { assignment_id: '00000000-0000-4000-8000-000000000999' },
        { scenario_version_id: '00000000-0000-4000-8000-000000000999' },
    ])('rejects a decision that changes retained scope: %j', async (change) => {
        const props = setup();
        props.api.courseLearning.decide.mockResolvedValue(decision({ ...finished, ...change }));
        renderLearning(<Learner {...props} />);
        fireEvent.click(await screen.findByRole('button', { name: 'Verify' }));
        await waitFor(() =>
            expect(props.onFailure).toHaveBeenCalledWith(
                expect.objectContaining({ code: 'invalid_response' }),
            ),
        );
        expect(screen.queryByText('Safe')).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Reload attempt' })).toBeEnabled();
    });
    it('retains progress for unsupported stimuli without exposing unseen choices', async () => {
        const props = setup();
        props.api.courseLearning.assessment.mockResolvedValue(runningNode('unrecognized'));
        renderLearning(<Learner {...props} />);
        await screen.findByText(/not available here yet/);
        expect(screen.queryByRole('button', { name: 'Verify' })).not.toBeInTheDocument();
    });
    it('does not downgrade a retained simulator reference to a text-only stimulus', async () => {
        const props = setup();
        if (running.state.status !== 'running') throw new Error('Expected running fixture');
        props.api.courseLearning.assessment.mockResolvedValue({
            ...running,
            state: {
                ...running.state,
                node: {
                    ...running.state.node,
                    render_hints: { simulator: { template_key: 'retained' } },
                },
            },
        });
        renderLearning(<Learner {...props} />);
        await screen.findByText(/not available here yet/);
        expect(screen.queryByText('Check this sender?')).not.toBeInTheDocument();
    });
    it('handles a decision preparation timing failure without dispatching it', async () => {
        const props = setup();
        props.api.courseLearning.assessment.mockResolvedValue({
            ...running,
            started_at: '2020-01-01T00:00:00Z',
        });
        renderLearning(<Learner {...props} />);
        fireEvent.click(await screen.findByRole('button', { name: 'Verify' }));
        await screen.findByText('The decision could not be prepared. Your progress is saved.');
        expect(props.api.courseLearning.decide).not.toHaveBeenCalled();
        expect(props.onFailure).toHaveBeenCalledOnce();
    });
    it.each(['resolve', 'reject'] as const)(
        'ignores an assessment %s after leaving and aborts the read',
        async (outcome) => {
            const props = setup(),
                pending = deferred<LearnerAttemptResponse>();
            props.api.courseLearning.assessment.mockReturnValue(pending.promise);
            const view = renderLearning(<Learner {...props} />);
            fireEvent.click(screen.getByRole('button', { name: 'Back to learning' }));
            expect(props.onBack).toHaveBeenCalledOnce();
            const signal = props.api.courseLearning.assessment.mock.calls[0]?.[3];
            view.unmount();
            await act(async () =>
                outcome === 'resolve'
                    ? pending.resolve(running)
                    : pending.reject(new Error('aborted')),
            );
            expect(signal?.aborted).toBe(true);
            expect(props.onFailure).not.toHaveBeenCalled();
        },
    );
    it.each(['resolve', 'reject'] as const)(
        'ignores a decision %s after navigation',
        async (outcome) => {
            const props = setup(),
                pending = deferred<LearnerDecisionResponse>();
            props.api.courseLearning.decide.mockReturnValue(pending.promise);
            const view = renderLearning(<Learner {...props} />);
            fireEvent.click(await screen.findByRole('button', { name: 'Verify' }));
            const signal = props.api.courseLearning.decide.mock.calls[0]?.[4];
            view.unmount();
            await act(async () =>
                outcome === 'resolve'
                    ? pending.resolve(decision())
                    : pending.reject(new Error('aborted')),
            );
            expect(signal?.aborted).toBe(true);
            expect(props.onFailure).not.toHaveBeenCalled();
        },
    );
    it('hides the prior learner when an account identity cannot be recovered', () => {
        const props = setup();
        props.api.recoveryIdentity.mockImplementation(() => {
            throw new Error('signed out');
        });
        renderLearning(<Learner {...props} />);
        expect(screen.queryByRole('heading')).not.toBeInTheDocument();
        expect(props.api.courseLearning.assessment).not.toHaveBeenCalled();
    });
    it('keeps course acknowledgement and history controls out of the active assessment', async () => {
        const props = setup(),
            host = learningHost();
        host.renderAssignmentAttestation = () => <button>Acknowledge assignment</button>;
        renderLearning(<Learner {...props} />, host);
        await screen.findByRole('button', { name: 'Verify' });
        expect(
            screen.queryByRole('button', { name: 'Acknowledge assignment' }),
        ).not.toBeInTheDocument();
        expect(screen.queryByText(`Decisions for ${attemptId}`)).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Back to learning' })).toBeEnabled();
    });
});
it('renders sparse server feedback without inventing optional copy', async () => {
    const props = setup();
    props.api.courseLearning.decide.mockResolvedValue(
        decision(finished, {
            key: 'verify',
            title: null,
            body: null,
            red_flags: null,
            takeaway: null,
        }),
    );
    renderLearning(<Learner {...props} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Verify' }));
    await screen.findByText('Safe');
    expect(props.onFailure).not.toHaveBeenCalled();
});
it('presents an authored simulator snapshot alongside the shared decision view', async () => {
    const props = setup();
    if (running.state.status !== 'running') throw new Error('Expected running fixture');
    props.api.courseLearning.assessment.mockResolvedValue({
        ...running,
        state: {
            ...running.state,
            node: {
                ...running.state.node,
                simulator: {
                    channel: 'sms',
                    device_contract: '1',
                    digest: 'a'.repeat(64),
                    payload: {
                        schema_version: 1,
                        entry_point: { app: 'home', screen: 'home' },
                    },
                    snapshot_format: 'scenario-template-v1',
                    template_id: '00000000-0000-4000-8000-000000000807',
                    template_release_id: '00000000-0000-4000-8000-000000000808',
                    variant_key: null,
                    version: 1,
                },
            },
        },
    });
    renderLearning(<Learner {...props} />);
    await screen.findByRole('region', { name: 'Scenario stimulus transcript' });
    expect(screen.getByRole('button', { name: 'Verify' })).toBeEnabled();
});
it('guards same-tick duplicate assessment decisions synchronously', async () => {
    const props = setup(),
        pending = deferred<LearnerDecisionResponse>();
    props.api.courseLearning.decide.mockReturnValue(pending.promise);
    renderLearning(<Learner {...props} />);
    const button = await screen.findByRole('button', { name: 'Verify' });
    act(() => {
        fireEvent.click(button);
        fireEvent.click(button);
    });
    expect(props.api.courseLearning.decide).toHaveBeenCalledOnce();
    await act(async () => pending.resolve(decision()));
    await screen.findByText('Safe');
});

it.each([
    { color: 'success', text_color: 'light', background: '#198754', foreground: '#f8f9fa' },
    { color: '#123456', text_color: '#fedcba', background: '#123456', foreground: '#fedcba' },
])(
    'renders pinned outcome presentation after completion: $color',
    async ({ color, text_color, background, foreground }) => {
        const props = setup();
        props.api.courseLearning.assessment.mockResolvedValue({
            ...finished,
            outcome: { key: 'safe', name: 'Pinned outcome', color, text_color, position: 0 },
        });
        renderLearning(<Learner {...props} />);
        const result = await screen.findByText('Pinned outcome');
        expect(result).toHaveClass('badge');
        expect(result).toHaveStyle({ backgroundColor: background, color: foreground });
    },
);
