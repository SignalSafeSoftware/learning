import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { RunPlaybackBody } from '@signalsafe/learning-core/contracts/delivery/types';
import type { SimulatorDeviceShellProps } from '../../src/simulators/SimulatorDeviceShell.js';
import { SimulationPlayer, type SimulationSession } from '../../src/delivery/SimulationPlayer.js';
import { playback, renderLearning } from './fixtures/deliveryFixture.js';
let pendingInteraction: SimulatorDeviceShellProps['onSimulatorEvent'];
vi.mock('../../src/simulators/SimulatorDeviceShell.js', () => ({
    default: ({ onSimulatorEvent }: SimulatorDeviceShellProps) => {
        pendingInteraction = onSimulatorEvent;
        return <div aria-label="Delayed device" />;
    },
}));
function emitLateEvent() {
    if (!pendingInteraction) throw new Error('Expected mounted device interaction callback');
    pendingInteraction({
        kind: 'link_clicked',
        app: 'internet',
        screen: 'web',
        timestamp: new Date().toISOString(),
    });
}
it.each(['completed', 'unmounted'] as const)(
    'ignores delayed device interactions after the simulation is %s',
    async (state) => {
        const value = playback(),
            session = {
                load: vi.fn<SimulationSession<RunPlaybackBody>['load']>().mockResolvedValue(value),
                event: vi.fn<SimulationSession<RunPlaybackBody>['event']>().mockResolvedValue({
                    simulation: {
                        ...value,
                        status: 'completed',
                        completed_at: value.started_at,
                    },
                }),
            };
        const view = renderLearning(
            <SimulationPlayer
                session={session}
                title="Delayed safety"
                label="Delayed simulation"
                backLabel="Back"
                canStart
                onBack={vi.fn()}
                onFailure={vi.fn()}
            />,
        );
        fireEvent.click(screen.getByRole('button', { name: 'Start simulation' }));
        await screen.findByLabelText('Delayed device');
        if (state === 'completed') {
            fireEvent.click(screen.getByRole('button', { name: 'Finish simulation' }));
            await screen.findByText('Simulation completed. Your result has been recorded.');
        } else view.unmount();
        const count = session.event.mock.calls.length;
        act(emitLateEvent);
        await waitFor(() => expect(session.event).toHaveBeenCalledTimes(count));
    },
);
