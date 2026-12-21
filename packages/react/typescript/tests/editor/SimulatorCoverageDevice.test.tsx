import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { SimulatorAppsProvider } from '@signalsafe/simulator-react/apps/shared/SimulatorAppsHost';
import { defaultAppearance } from '@signalsafe/simulator-theme-bootstrap/appearance';
import { SimulatorPreviewDevice } from '../../src/simulators/preview/SimulatorPreviewDevice.js';
import { useSimulatorPreviewSession } from '../../src/simulators/preview/useSimulatorPreviewSession.js';
import { createSimulatorPreviewStore } from '../../src/simulators/preview/simulatorPreviewStore.js';
import { simulatorPreviewData } from '../../src/simulators/preview/simulatorPreviewData.js';

afterEach(cleanup);
afterEach(() => vi.restoreAllMocks());

it('unlocks, opens shared settings, resets preview appearance and locks again without changing authored data', async () => {
    const document = {
        simulator_json: { entry_point: { app: 'home', screen: 'home' } },
    };
    const data = simulatorPreviewData(document);
    data.lock = { salt: '0'.repeat(32), digest: '0'.repeat(64) };
    const store = createSimulatorPreviewStore(data, () => {});
    const checkLock = vi.fn().mockResolvedValue(true);
    const selected = vi.fn();
    const before = JSON.stringify(document);
    function Host() {
        const session = useSimulatorPreviewSession(document);
        const messageCompose = { ...session.messageCompose };
        delete messageCompose.onSend;
        return (
            <SimulatorAppsProvider value={{ checkLock, lockAvailable: () => true }}>
                <SimulatorPreviewDevice
                    document={document}
                    state={session.state}
                    dispatch={session.dispatch}
                    store={store}
                    contactDetails={{}}
                    messageCompose={session.messageCompose}
                    onHomePageSelect={selected}
                />
            </SimulatorAppsProvider>
        );
    }
    const view = render(<Host />);
    fireEvent.change(screen.getByLabelText('Screen password'), {
        target: { value: 'secret' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Unlock' }));
    await screen.findByRole('button', { name: 'Settings' });
    expect(checkLock).toHaveBeenCalledWith('secret', data.lock);
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    await screen.findByRole('button', { name: 'Reset appearance' });
    expect(selected).toHaveBeenCalledWith('settings');
    fireEvent.click(screen.getByRole('button', { name: 'Reset appearance' }));
    const root = view.container.querySelector('.simulator-root');
    expect(root?.getAttribute('style')).toContain(defaultAppearance.background);
    fireEvent.click(screen.getByRole('button', { name: 'Lock now' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Unlock' })).toBeInTheDocument());
    expect(JSON.stringify(document)).toBe(before);
    expect(store.data?.lock).toEqual(data.lock);
    store.updateAuthored({ ...data, lock: null });
    view.rerender(<Host />);
    expect(screen.queryByRole('button', { name: 'Unlock' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Settings' })).toBeVisible();
    store.updateAuthored(data);
    view.rerender(<Host />);
    expect(screen.getByRole('button', { name: 'Unlock' })).toBeVisible();
    expect(JSON.stringify(document)).toBe(before);
});

it.each([
    { supplied: false, country: 'US' },
    { supplied: true, country: 'US' },
    { supplied: true, country: 'ZZ' },
])(
    'accepts omitted contact data with callback $supplied and country $country',
    async ({ supplied, country }) => {
        const errors = vi.spyOn(console, 'error');
        const document = {
            simulator_json: { entry_point: { app: 'messages', screen: 'new_thread' } },
            content_json: {
                simulator_home: {
                    settings: {
                        regional: {
                            country,
                            language: 'en',
                            currency: 'USD',
                            dateFormat: 'locale',
                            timeFormat: '12',
                            timeZone: 'UTC',
                        },
                    },
                },
            },
        };
        const store = createSimulatorPreviewStore(simulatorPreviewData(document), () => {});
        const send = vi.fn();
        function Host() {
            const session = useSimulatorPreviewSession(document);
            const messageCompose = { ...session.messageCompose };
            delete messageCompose.onSend;
            return (
                <SimulatorPreviewDevice
                    document={document}
                    state={{
                        ...session.state,
                        payload: { ...session.state.payload, contacts: null },
                    }}
                    dispatch={session.dispatch}
                    store={store}
                    contactDetails={{}}
                    messageCompose={{
                        ...messageCompose,
                        ...(supplied ? { onSend: send } : {}),
                    }}
                />
            );
        }
        render(<Host />);
        fireEvent.change(await screen.findByRole('textbox', { name: 'Phone number' }), {
            target: { value: '2025550123 ext. 45' },
        });
        fireEvent.change(screen.getByRole('textbox', { name: 'Message body' }), {
            target: { value: 'Unsent optional callback' },
        });
        const sendButton = screen.getByRole('button', { name: 'Send' });
        if (supplied) expect(sendButton).toBeEnabled();
        else expect(sendButton).toBeDisabled();
        await act(async () => fireEvent.click(sendButton));
        if (supplied)
            expect(send).toHaveBeenCalledWith({
                phoneNumber: '2025550123 ext. 45',
                messageBody: 'Unsent optional callback',
            });
        else
            expect(screen.getByRole('textbox', { name: 'Message body' })).toHaveValue(
                'Unsent optional callback',
            );
        expect(errors).not.toHaveBeenCalled();
    },
);
it('follows an explicit contact target while restoring the entry point', async () => {
    const document = {
        simulator_json: {
            entry_point: { app: 'phone', screen: 'contacts' },
            contacts: [{ id: 'alice', display_name: 'Alice', number: '123' }],
        },
    };
    const store = createSimulatorPreviewStore(simulatorPreviewData(document), () => {});
    function Host() {
        const session = useSimulatorPreviewSession(document);
        const messageCompose = { ...session.messageCompose };
        delete messageCompose.onSend;
        return (
            <SimulatorPreviewDevice
                document={document}
                state={session.state}
                dispatch={session.dispatch}
                store={store}
                contactDetails={{}}
                messageCompose={session.messageCompose}
                selectedContactId="alice"
                navigationSection="entry_point"
            />
        );
    }
    render(<Host />);
    expect(await screen.findByText('Alice')).toBeInTheDocument();
});
