import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import type { SimulatorDevicePayload } from '@signalsafe/simulator-core/devicePayload';
import { ScenarioSimulatorStimulus } from '../../src/scenarios/ScenarioSimulatorStimulus.js';

const payload: SimulatorDevicePayload = {
    entry_point: { app: 'messages', screen: 'thread_detail' },
    messages: {
        thread_detail: {
            sender_display_name: 'Delivery service',
            sender_number: '+1-202-555-0110',
            messages: [
                { from: 'them', text: 'Inspect the exact message and example.test URL.' },
                {
                    from: 'them',
                    text: 'Inspect the exact message and example.test URL.',
                    delay_seconds: 3600,
                    attachment: { label: 'Future attachment evidence' },
                },
                { from: 'them', text: 'exact message', delay_seconds: 3600 },
            ],
        },
    },
};
afterEach(cleanup);
it('exposes currently rendered SMS data alongside the interactive package device without revealing delayed data', async () => {
    const view = render(<ScenarioSimulatorStimulus value={payload} />);
    const transcript = screen.getByRole('region', { name: 'Scenario stimulus transcript' });
    expect(
        await within(transcript).findByText('Inspect the exact message and example.test URL.'),
    ).toBeInTheDocument();
    expect(within(transcript).getByText('Delivery service')).toBeInTheDocument();
    expect(within(transcript).getByText('+1-202-555-0110')).toBeInTheDocument();
    expect(
        within(transcript).getAllByText('Inspect the exact message and example.test URL.'),
    ).toHaveLength(1);
    expect(within(transcript).queryByText(/Future attachment evidence/)).toBeNull();
    expect(within(transcript).queryByText('exact message', { exact: true })).toBeNull();
    expect(transcript.closest('[inert]')).toBeNull();
    expect(document.querySelector('.simulator-host-device')).not.toHaveAttribute('inert');
    expect(within(transcript).queryByRole('link')).toBeNull();
    expect(within(transcript).queryByRole('button')).toBeNull();
    view.rerender(
        <ScenarioSimulatorStimulus
            value={{
                ...payload,
                messages: {
                    thread_detail: {
                        sender_display_name: 'Next stimulus',
                        messages: [
                            {
                                from: 'them',
                                text: 'New delayed-only message.',
                                delay_seconds: 3600,
                            },
                        ],
                    },
                },
            }}
        />,
    );
    expect(within(transcript).getByText('Next stimulus')).toBeInTheDocument();
    expect(within(transcript).queryByText('New delayed-only message.')).toBeNull();
    expect(
        within(transcript).queryByText('Inspect the exact message and example.test URL.'),
    ).toBeNull();
});

it('keeps scenario phone navigation available without submitting an assessment response', async () => {
    render(<ScenarioSimulatorStimulus value={payload} />);
    const back = screen.getByRole('button', { name: 'Back' });
    expect(back.closest('[inert]')).toBeNull();
    fireEvent.click(back);
    expect(await screen.findByRole('button', { name: 'New thread' })).toBeInTheDocument();
});
