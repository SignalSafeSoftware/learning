import { StrictMode } from 'react';
import { render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ScenarioSimulatorStimulus } from '../../src/scenarios/ScenarioSimulatorStimulus.js';
function transcript() {
    return within(screen.getByRole('region', { name: 'Scenario stimulus transcript' }));
}
it('announces a calling stimulus without exposing unrelated call history as choices', () => {
    render(
        <ScenarioSimulatorStimulus
            value={{
                entry_point: { app: 'phone', screen: 'incoming_call' },
                phone: {
                    calls: [
                        { id: 'old', type: 'received', name: 'Earlier person', number: '111' },
                        {
                            id: 'ring',
                            type: 'calling',
                            name: 'Current caller',
                            number: '222',
                            transcript: 'Confirm this request.',
                        },
                    ],
                },
            }}
        />,
    );
    expect(transcript().getByText('Current caller 222 Confirm this request.')).toBeVisible();
    expect(transcript().queryByText(/Earlier person/)).not.toBeInTheDocument();
    expect(transcript().queryByRole('button')).not.toBeInTheDocument();
});
it('announces voicemail metadata and transcript from the exact voicemail record', () => {
    render(
        <ScenarioSimulatorStimulus
            value={{
                entry_point: { app: 'phone', screen: 'voicemail' },
                phone: {
                    calls: [
                        { id: 'ring', type: 'incoming', name: 'Other call' },
                        {
                            id: 'voice',
                            type: 'voicemail',
                            name: 'Authored voice',
                            number: '333',
                            timestamp: '2026-01-01T12:00:00Z',
                            transcript: 'Retained voicemail.',
                        },
                    ],
                },
            }}
        />,
    );
    expect(
        transcript().getByText('Authored voice 333 2026-01-01T12:00:00Z Retained voicemail.'),
    ).toBeVisible();
});
it.each([undefined, 'actual@example.test'])(
    'retains the authored email address using from_addr=%s',
    (address) => {
        render(
            <ScenarioSimulatorStimulus
                value={{
                    entry_point: { app: 'email', screen: 'detail' },
                    email: {
                        detail: {
                            id: 'mail',
                            subject: 'Review the sender',
                            from: 'Display fallback',
                            ...(address === undefined ? {} : { from_addr: address }),
                            from_display_name: 'Authored sender',
                            body: 'Immutable email body.',
                        },
                    },
                }}
            />,
        );
        expect(
            transcript().getByText(`Authored sender ${address ?? 'Display fallback'}`),
        ).toBeVisible();
        expect(transcript().getByText('Review the sender')).toBeVisible();
        expect(transcript().getByText('Immutable email body.')).toBeVisible();
    },
);
it('announces already-visible own messages and attachment labels with and without message IDs', async () => {
    render(
        <ScenarioSimulatorStimulus
            value={{
                entry_point: { app: 'messages', screen: 'thread_detail' },
                messages: {
                    thread_detail: {
                        sender_display_name: 'Exact sender',
                        sender_number: '444',
                        messages: [
                            {
                                id: 'own',
                                from: 'me',
                                text: 'Already sent',
                                attachment: { label: 'Evidence.pdf' },
                            },
                            { from: 'them', text: 'Their reply' },
                        ],
                    },
                },
            }}
        />,
    );
    expect(
        await transcript().findByText('You: Already sent Attachment: Evidence.pdf'),
    ).toBeVisible();
    expect(transcript().getByText('Their reply')).toBeVisible();
});
it('keeps a neutral device without an entry transcript and observes a new payload after rerender', () => {
    const view = render(
        <ScenarioSimulatorStimulus value={{ entry_point: { app: 'home', screen: 'home' } }} />,
    );
    expect(
        screen.getByRole('region', { name: 'Scenario stimulus transcript' }),
    ).toBeEmptyDOMElement();
    view.rerender(
        <ScenarioSimulatorStimulus
            value={{ entry_point: { app: 'phone', screen: 'history' }, phone: { calls: [] } }}
        />,
    );
    expect(
        screen.getByRole('region', { name: 'Scenario stimulus transcript' }),
    ).toBeEmptyDOMElement();
});

it('disconnects every transcript observer across StrictMode, payload replacement and unmount', () => {
    const observe = vi.fn(),
        disconnect = vi.fn();
    class TranscriptObserver implements MutationObserver {
        constructor(_callback: MutationCallback) {}
        observe(target: Node, options?: MutationObserverInit) {
            observe(target, options);
        }
        disconnect() {
            disconnect();
        }
        takeRecords(): MutationRecord[] {
            return [];
        }
    }
    const original = globalThis.MutationObserver;
    vi.stubGlobal('MutationObserver', TranscriptObserver);
    try {
        const view = render(
            <StrictMode>
                <ScenarioSimulatorStimulus
                    value={{
                        entry_point: { app: 'email', screen: 'list' },
                        email: { messages: [] },
                    }}
                />
            </StrictMode>,
        );
        expect(observe).toHaveBeenCalled();
        const started = observe.mock.calls.length;
        view.rerender(
            <StrictMode>
                <ScenarioSimulatorStimulus
                    value={{
                        entry_point: { app: 'phone', screen: 'history' },
                        phone: { calls: [] },
                    }}
                />
            </StrictMode>,
        );
        expect(disconnect.mock.calls.length).toBeGreaterThan(0);
        expect(observe.mock.calls.length).toBeGreaterThan(started);
        view.unmount();
        expect(disconnect.mock.calls).toHaveLength(observe.mock.calls.length);
    } finally {
        vi.stubGlobal('MutationObserver', original);
    }
});
