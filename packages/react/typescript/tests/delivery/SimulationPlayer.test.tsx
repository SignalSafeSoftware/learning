import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { RunPlaybackBody } from '@signalsafe/learning-core/contracts/delivery/types';
import type { SimulatorDeviceShellProps } from '../../src/simulators/SimulatorDeviceShell.js';
import { SimulationPlayer, type SimulationSession } from '../../src/delivery/SimulationPlayer.js';
import { CourseSimulation } from '../../src/delivery/CourseSimulation.js';
import {
    deferred,
    deliveryClient,
    DeliveryFailure,
    enrollment,
    lessonStep,
    playback,
    renderLearning,
} from './fixtures/deliveryFixture.js';
vi.mock('../../src/simulators/SimulatorDeviceShell.js', () => ({
    default: ({ onSimulatorEvent }: SimulatorDeviceShellProps) => (
        <div aria-label="Shared device">
            <button
                onClick={() =>
                    onSimulatorEvent?.({
                        kind: 'link_clicked',
                        app: 'internet',
                        screen: 'web',
                        timestamp: new Date().toISOString(),
                        metadata: {
                            link_index: 2,
                            password: 'private text',
                            other: 'text',
                            verified: true,
                        },
                    })
                }
            >
                Follow authored link
            </button>
            <button
                onClick={() =>
                    onSimulatorEvent?.({
                        kind: 'screen_viewed',
                        app: 'home',
                        screen: 'home',
                        timestamp: new Date().toISOString(),
                    })
                }
            >
                View device screen
            </button>
            <button
                onClick={() =>
                    onSimulatorEvent?.({
                        kind: 'settings_opened',
                        app: 'home',
                        screen: 'home',
                        timestamp: new Date().toISOString(),
                    })
                }
            >
                Open untracked settings
            </button>
        </div>
    ),
}));
function setup(value = playback()) {
    const session = {
        load: vi.fn<SimulationSession<RunPlaybackBody>['load']>().mockResolvedValue(value),
        event: vi
            .fn<SimulationSession<RunPlaybackBody>['event']>()
            .mockResolvedValue({ simulation: value }),
    };
    return {
        session,
        title: 'Safety practice',
        label: 'Practice simulator',
        backLabel: 'Back to course',
        canStart: true,
        onBack: vi.fn(),
        onFailure: vi.fn(),
    };
}
describe('simulation orchestration through typed sessions', () => {
    it.each([true, false])(
        'loads explicit start/resume only after the user requests it: start=%s',
        async (start) => {
            const props = setup();
            renderLearning(<SimulationPlayer {...props} />);
            expect(props.session.load).not.toHaveBeenCalled();
            fireEvent.click(
                screen.getByRole('button', {
                    name: start ? 'Start simulation' : 'Resume simulation',
                }),
            );
            await screen.findByLabelText('Shared device');
            expect(props.session.load).toHaveBeenCalledExactlyOnceWith(
                !start,
                expect.any(AbortSignal),
            );
            fireEvent.click(screen.getByRole('button', { name: 'Back to course' }));
            expect(props.onBack).toHaveBeenCalledOnce();
        },
    );
    it('honors explicit start and resume capabilities', () => {
        renderLearning(<SimulationPlayer {...setup()} canStart={false} canResume={false} />);
        expect(screen.queryByRole('button', { name: 'Start simulation' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Resume simulation' })).not.toBeInTheDocument();
    });
    it('keeps a completed retained simulation read-only', async () => {
        const active = playback(),
            props = setup({
                ...active,
                status: 'completed',
                completed_at: active.started_at,
                time_to_action: 0,
                last_event_time_ms: 0,
            });
        renderLearning(<SimulationPlayer {...props} canStart={false} />);
        fireEvent.click(screen.getByRole('button', { name: 'Resume simulation' }));
        await screen.findByText('Simulation completed. Your result has been recorded.');
        expect(screen.queryByRole('button', { name: 'Finish simulation' })).not.toBeInTheDocument();
        expect(props.session.event).not.toHaveBeenCalled();
    });
    it('sanitizes interaction metadata and ignores presentation-only actions', async () => {
        const props = setup();
        renderLearning(<SimulationPlayer {...props} />);
        fireEvent.click(screen.getByRole('button', { name: 'Start simulation' }));
        await screen.findByLabelText('Shared device');
        fireEvent.click(screen.getByRole('button', { name: 'Open untracked settings' }));
        expect(props.session.event).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: 'Follow authored link' }));
        await waitFor(() => expect(props.session.event).toHaveBeenCalledOnce());
        expect(props.session.event.mock.calls[0]?.[1]).toEqual({
            kind: 'click',
            metadata: { link_index: 2, password: true, verified: true },
            time_from_start_ms: expect.any(Number),
        });
        await waitFor(() =>
            expect(screen.getByRole('button', { name: 'Finish simulation' })).toBeEnabled(),
        );
        fireEvent.click(screen.getByRole('button', { name: 'View device screen' }));
        await waitFor(() => expect(props.session.event).toHaveBeenCalledTimes(2));
        expect(props.session.event.mock.calls[1]?.[1].metadata).toEqual({});
    });
    it('serializes queued actions and prevents leaving with an unconfirmed action', async () => {
        const props = setup(),
            pending = deferred<{ simulation: RunPlaybackBody }>();
        props.session.event.mockReturnValueOnce(pending.promise);
        renderLearning(<SimulationPlayer {...props} />);
        fireEvent.click(screen.getByRole('button', { name: 'Start simulation' }));
        await screen.findByLabelText('Shared device');
        fireEvent.click(screen.getByRole('button', { name: 'Follow authored link' }));
        fireEvent.click(screen.getByRole('button', { name: 'View device screen' }));
        expect(props.session.event).toHaveBeenCalledOnce();
        const before = new Event('beforeunload', { cancelable: true });
        window.dispatchEvent(before);
        expect(before.defaultPrevented).toBe(true);
        expect(screen.getByRole('button', { name: 'Back to course' })).toBeDisabled();
        await act(async () => pending.resolve({ simulation: playback() }));
        await waitFor(() => expect(props.session.event).toHaveBeenCalledTimes(2));
        await waitFor(() =>
            expect(screen.getByRole('button', { name: 'Back to course' })).toBeEnabled(),
        );
        const after = new Event('beforeunload', { cancelable: true });
        window.dispatchEvent(after);
        expect(after.defaultPrevented).toBe(false);
        expect(props.session.event.mock.calls[1]?.[1].time_from_start_ms).toBeGreaterThanOrEqual(
            props.session.event.mock.calls[0]?.[1].time_from_start_ms ?? 0,
        );
    });
    it('drops queued actions after a committed terminal response', async () => {
        const value = playback(),
            props = setup(value),
            pending = deferred<{ simulation: RunPlaybackBody }>();
        props.session.event.mockReturnValue(pending.promise);
        renderLearning(<SimulationPlayer {...props} />);
        fireEvent.click(screen.getByRole('button', { name: 'Start simulation' }));
        await screen.findByLabelText('Shared device');
        fireEvent.click(screen.getByRole('button', { name: 'Follow authored link' }));
        fireEvent.click(screen.getByRole('button', { name: 'View device screen' }));
        await act(async () =>
            pending.resolve({
                simulation: { ...value, status: 'completed', completed_at: value.started_at },
            }),
        );
        await screen.findByText('Simulation completed. Your result has been recorded.');
        expect(props.session.event).toHaveBeenCalledOnce();
    });
    it('requires an explicit state read after an event reply is lost and never repeats that event', async () => {
        const props = setup(),
            error = new Error('reply lost');
        props.session.event.mockRejectedValue(error);
        renderLearning(<SimulationPlayer {...props} />);
        fireEvent.click(screen.getByRole('button', { name: 'Resume simulation' }));
        await screen.findByLabelText('Shared device');
        fireEvent.click(screen.getByRole('button', { name: 'Finish simulation' }));
        await screen.findByRole('button', { name: 'Reload access' });
        expect(props.onFailure).toHaveBeenCalledWith(error);
        expect(
            screen.queryByRole('button', { name: 'Retry recording action' }),
        ).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Reload access' }));
        await screen.findByLabelText('Shared device');
        expect(props.session.load).toHaveBeenCalledTimes(2);
        expect(props.session.load.mock.calls[1]?.[0]).toBe(true);
        expect(props.session.event).toHaveBeenCalledOnce();
    });
    it('allows leaving an uncertain outcome without claiming it was committed', async () => {
        const props = setup();
        props.session.event.mockRejectedValue(new Error('offline'));
        renderLearning(<SimulationPlayer {...props} />);
        fireEvent.click(screen.getByRole('button', { name: 'Resume simulation' }));
        await screen.findByLabelText('Shared device');
        fireEvent.click(screen.getByRole('button', { name: 'Finish simulation' }));
        fireEvent.click(
            await screen.findByRole('button', { name: 'Leave without confirming action' }),
        );
        expect(props.onBack).toHaveBeenCalledOnce();
    });
    it.each([401, 403, 404])('revokes simulator access on a %s load denial', async (status) => {
        const props = setup();
        props.session.load.mockRejectedValue(new DeliveryFailure(status, 'unavailable'));
        renderLearning(<SimulationPlayer {...props} />);
        fireEvent.click(screen.getByRole('button', { name: 'Resume simulation' }));
        await screen.findByText('This simulation is unavailable.');
        expect(screen.queryByRole('button', { name: 'Start simulation' })).not.toBeInTheDocument();
        expect(screen.queryByLabelText('Shared device')).not.toBeInTheDocument();
        expect(props.onFailure).toHaveBeenCalledOnce();
    });
    it('removes device text on an authorization failure during an event', async () => {
        const props = setup();
        props.session.event.mockRejectedValue(new DeliveryFailure(403, 'forbidden'));
        renderLearning(<SimulationPlayer {...props} />);
        fireEvent.click(screen.getByRole('button', { name: 'Resume simulation' }));
        await screen.findByLabelText('Shared device');
        fireEvent.click(screen.getByRole('button', { name: 'Finish simulation' }));
        await screen.findByText('This simulation is unavailable.');
        expect(screen.queryByLabelText('Shared device')).not.toBeInTheDocument();
    });
    it('permits an explicit retry of a failed non-authorization load', async () => {
        const props = setup();
        props.session.load.mockRejectedValueOnce(new Error('offline'));
        renderLearning(<SimulationPlayer {...props} />);
        fireEvent.click(screen.getByRole('button', { name: 'Resume simulation' }));
        await screen.findByText(/The simulation could not be loaded/);
        fireEvent.click(screen.getByRole('button', { name: 'Resume simulation' }));
        await screen.findByLabelText('Shared device');
        expect(props.session.load).toHaveBeenCalledTimes(2);
    });
    it('bounds elapsed event times and preserves an already-recorded minimum', async () => {
        const value = playback(),
            props = setup({
                ...value,
                started_at: '2020-01-01T00:00:00Z',
                last_event_time_ms: 604799999,
            });
        renderLearning(<SimulationPlayer {...props} />);
        fireEvent.click(screen.getByRole('button', { name: 'Resume simulation' }));
        await screen.findByLabelText('Shared device');
        fireEvent.click(screen.getByRole('button', { name: 'Finish simulation' }));
        await waitFor(() => expect(props.session.event).toHaveBeenCalledOnce());
        expect(props.session.event.mock.calls[0]?.[1].time_from_start_ms).toBe(604800000);
    });
    it.each(['resolve', 'reject'] as const)(
        'ignores a late load %s after unmount',
        async (outcome) => {
            const props = setup(),
                pending = deferred<RunPlaybackBody>();
            props.session.load.mockReturnValue(pending.promise);
            const view = renderLearning(<SimulationPlayer {...props} />);
            fireEvent.click(screen.getByRole('button', { name: 'Start simulation' }));
            const signal = props.session.load.mock.calls[0]?.[1];
            view.unmount();
            await act(async () =>
                outcome === 'resolve'
                    ? pending.resolve(playback())
                    : pending.reject(new Error('aborted')),
            );
            expect(signal?.aborted).toBe(true);
            expect(props.onFailure).not.toHaveBeenCalled();
        },
    );
    it.each(['resolve', 'reject'] as const)(
        'ignores a late event %s after unmount',
        async (outcome) => {
            const props = setup(),
                pending = deferred<{ simulation: RunPlaybackBody }>();
            props.session.event.mockReturnValue(pending.promise);
            const view = renderLearning(<SimulationPlayer {...props} />);
            fireEvent.click(screen.getByRole('button', { name: 'Start simulation' }));
            await screen.findByLabelText('Shared device');
            fireEvent.click(screen.getByRole('button', { name: 'Finish simulation' }));
            const signal = props.session.event.mock.calls[0]?.[2];
            view.unmount();
            await act(async () =>
                outcome === 'resolve'
                    ? pending.resolve({ simulation: playback() })
                    : pending.reject(new Error('aborted')),
            );
            expect(signal?.aborted).toBe(true);
            expect(props.onFailure).not.toHaveBeenCalled();
        },
    );
});
describe('course simulator scope adapter', () => {
    it('starts a simulator with the exact enrollment and step, then records only validated events', async () => {
        const api = deliveryClient().courseLearning,
            detail = { ...enrollment, steps: [{ ...lessonStep, step_type: 'baseline_sim' }] };
        renderLearning(
            <CourseSimulation
                api={api}
                enrollment={detail}
                stepId="4"
                onBack={vi.fn()}
                onFailure={vi.fn()}
            />,
        );
        fireEvent.click(screen.getByRole('button', { name: 'Start simulation' }));
        await screen.findByLabelText('Shared device');
        expect(api.startSimulator).toHaveBeenCalledWith(detail, '4', expect.any(AbortSignal));
        fireEvent.click(screen.getByRole('button', { name: 'Finish simulation' }));
        await waitFor(() => expect(api.event).toHaveBeenCalledOnce());
        expect(api.event).toHaveBeenCalledWith(
            detail,
            '4',
            '9007199254740999',
            expect.objectContaining({ kind: 'dismiss', metadata: {} }),
            expect.any(AbortSignal),
        );
        expect(api.playback).toHaveBeenCalledTimes(2);
    });
    it('resumes a retained completed step without creating another simulation', async () => {
        const api = deliveryClient().courseLearning,
            detail = {
                ...enrollment,
                steps: [{ ...lessonStep, availability: 'completed' as const }],
            };
        renderLearning(
            <CourseSimulation
                api={api}
                enrollment={detail}
                stepId="4"
                onBack={vi.fn()}
                onFailure={vi.fn()}
            />,
        );
        expect(screen.queryByRole('button', { name: 'Start simulation' })).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Resume simulation' }));
        await screen.findByLabelText('Shared device');
        expect(api.startSimulator).not.toHaveBeenCalled();
    });
    it('uses an explicit fallback title for retained steps absent from the current course', () => {
        const api = deliveryClient().courseLearning;
        renderLearning(
            <CourseSimulation
                api={api}
                enrollment={enrollment}
                stepId="99"
                onBack={vi.fn()}
                onFailure={vi.fn()}
            />,
        );
        expect(screen.getByRole('heading', { name: 'Course simulation' })).toBeVisible();
    });
    it('hides simulation controls if the account identity cannot be recovered', () => {
        const api = deliveryClient().courseLearning;
        api.recoveryIdentity.mockImplementation(() => {
            throw new Error('signed out');
        });
        renderLearning(
            <CourseSimulation
                api={api}
                enrollment={enrollment}
                stepId="4"
                onBack={vi.fn()}
                onFailure={vi.fn()}
            />,
        );
        expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    });
});
