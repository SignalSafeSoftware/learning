import SimulatorPhoneDevice from '@signalsafe/simulator-device/phone/SimulatorPhoneDevice';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';

import SimulatorDeviceShell from '../../src/simulators/SimulatorDeviceShell.js';
import type { SimulatorNavigationHandler } from '@signalsafe/simulator-react/contract/navigation';
import type {
    SimulatorSessionState,
    SimulatorViewState,
} from '@signalsafe/simulator-react/types/session';

function CustomIncomingCall() {
    return <p>Host incoming call</p>;
}

function buildView(overrides: Partial<SimulatorViewState> = {}): SimulatorViewState {
    return {
        activeApp: 'phone',
        showPrimaryMenu: false,
        phone: { screen: 'incoming_call', stack: [], chosenIndex: null },
        email: { screen: 'list', stack: [], selectedMessageId: null },
        messages: { screen: 'threads', stack: [], visibleCount: 0 },
        internet: { screen: 'landing', stack: [] },
        home: { screen: 'home' },
        contactsPanelOpen: false,
        contactsSearchQuery: '',
        actionHistory: [],
        ...overrides,
    };
}

function buildState(): SimulatorSessionState {
    return {
        payload: {
            templateKey: 'test',
            name: 'Test',
            channel: 'phone',
            templateId: null,
            runId: null,
            attemptId: null,
            topicTags: [],
            entryPoint: { app: 'phone', screen: 'incoming_call' },
            device: null,
            email: null,
            sms: null,
            browser: null,
            phone: {
                content: {
                    transcript: 'Incoming call.',
                    choices: [],
                    caller_name: 'Alice Chen',
                    caller_title: 'Incoming call',
                    phone_number: '+1 (555) 100-2000',
                },
                chosenIndex: null,
                callHistory: [],
            },
            contacts: [{ id: 'alice', displayName: 'Alice Chen', number: '+1-555-100-2000' }],
            directory: null,
            home: null,
        },
        view: buildView(),
    };
}

describe('Simulator package incoming call', () => {
    afterEach(() => {
        cleanup();
    });

    it('renders the package call view inside the incoming-call shell', () => {
        const { container, getByRole, getByTestId, queryByRole } = render(
            <SimulatorPhoneDevice state={buildState()} dispatch={vi.fn()} />,
        );

        expect(getByTestId('simulator-device-shell').className).toContain(
            'simulator-device-shell--screen-phone-incoming-call',
        );
        expect(getByRole('region', { name: 'Current call' }).className).toContain(
            'simulator-call-view',
        );
        expect(getByRole('heading', { name: 'Alice Chen' })).toBeDefined();
        expect(container.querySelector('.simulator-caller-avatar.ringing')).not.toBeNull();
        expect(queryByRole('button', { name: 'Mute microphone' })).toBeNull();
        expect(queryByRole('button', { name: 'Dial 1' })).toBeNull();
    });

    it.each([
        {
            button: 'Answer call',
            action: { type: 'answer_call', choiceIndex: 0 },
            event: { kind: 'call_answered', metadata: { choiceIndex: 0 } },
        },
        {
            button: 'Decline call',
            action: { type: 'ignore_call' },
            event: { kind: 'call_ignored' },
        },
    ])(
        'preserves the action, event, and back navigation for $button',
        ({ button, action, event }) => {
            const dispatch = vi.fn();
            const onSimulatorEvent = vi.fn();
            const { getByRole } = render(
                <SimulatorPhoneDevice
                    state={buildState()}
                    dispatch={dispatch}
                    onSimulatorEvent={onSimulatorEvent}
                />,
            );

            fireEvent.click(getByRole('button', { name: button }));

            expect(dispatch.mock.calls).toEqual([
                [{ type: 'SIMULATOR_ACTION', action }],
                [{ type: 'BACK' }],
            ]);
            expect(onSimulatorEvent).toHaveBeenCalledExactlyOnceWith(
                expect.objectContaining({
                    ...event,
                    app: 'phone',
                    screen: 'incoming_call',
                    template_key: 'test',
                }),
            );
        },
    );

    it('honors host-handled back navigation after answering', () => {
        const dispatch = vi.fn();
        const onSimulatorEvent = vi.fn();
        const onNavigation = vi.fn<SimulatorNavigationHandler>(() => 'handled');
        const onNavigationEvent = vi.fn();
        const { getByRole } = render(
            <SimulatorPhoneDevice
                state={buildState()}
                dispatch={dispatch}
                onSimulatorEvent={onSimulatorEvent}
                onNavigation={onNavigation}
                onNavigationEvent={onNavigationEvent}
            />,
        );

        fireEvent.click(getByRole('button', { name: 'Answer call' }));

        expect(dispatch).toHaveBeenCalledExactlyOnceWith({
            type: 'SIMULATOR_ACTION',
            action: { type: 'answer_call', choiceIndex: 0 },
        });
        expect(onSimulatorEvent).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({ kind: 'call_answered' }),
        );
        expect(onNavigation).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({
                kind: 'back',
                from: { app: 'phone', screen: 'incoming_call', primaryMenu: false },
            }),
        );
        expect(onNavigationEvent).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({ kind: 'back', disposition: 'handled' }),
        );
    });

    it('renders and answers a JSON incoming call through the real device adapter', () => {
        const onSimulatorEvent = vi.fn();
        const onNavigationEvent = vi.fn();
        const { getByRole, queryByRole } = render(
            <SimulatorDeviceShell
                value={{
                    entry_point: { app: 'phone', screen: 'incoming_call' },
                    phone: {
                        incoming_call: {
                            caller_name: 'Alice Chen',
                            phone_number: '+1 (555) 100-2000',
                        },
                    },
                }}
                onSimulatorEvent={onSimulatorEvent}
                onNavigationEvent={onNavigationEvent}
            />,
        );

        expect(getByRole('heading', { name: 'Alice Chen' })).toBeDefined();
        fireEvent.click(getByRole('button', { name: 'Answer call' }));

        expect(onSimulatorEvent).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({
                kind: 'call_answered',
                app: 'phone',
                screen: 'incoming_call',
                metadata: { choiceIndex: 0 },
            }),
        );
        expect(onNavigationEvent).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({ kind: 'back', disposition: 'delegated' }),
        );
        expect(queryByRole('region', { name: 'Current call' })).toBeNull();
    });

    it('preserves an explicit host incoming-call override', () => {
        const { getByText, queryByRole } = render(
            <SimulatorPhoneDevice
                state={buildState()}
                dispatch={vi.fn()}
                screenOverrides={{ phone: { incoming_call: CustomIncomingCall } }}
            />,
        );

        expect(getByText('Host incoming call')).toBeDefined();
        expect(queryByRole('button', { name: 'Answer call' })).toBeNull();
    });

    it.each([
        { mode: 'session', message: 'No phone for this scenario.' },
        { mode: 'JSON', message: 'No incoming call for this scenario.' },
    ])('uses the package empty state for absent $mode call content', ({ mode, message }) => {
        const state = buildState();
        state.payload.phone = null;
        const { getByText, queryByRole } = render(
            mode === 'session' ? (
                <SimulatorPhoneDevice state={state} dispatch={vi.fn()} />
            ) : (
                <SimulatorDeviceShell
                    value={{
                        entry_point: { app: 'phone', screen: 'incoming_call' },
                        phone: { incoming_call: null },
                    }}
                />
            ),
        );

        expect(getByText(message)).toBeDefined();
        expect(queryByRole('button', { name: 'Answer call' })).toBeNull();
    });
});
