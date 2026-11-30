import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { SimulatorPreviewDevice } from '../../src/simulators/preview/SimulatorPreviewDevice.js';
import { useSimulatorPreviewSession } from '../../src/simulators/preview/useSimulatorPreviewSession.js';
import { createSimulatorPreviewStore } from '../../src/simulators/preview/simulatorPreviewStore.js';
import { simulatorPreviewData } from '../../src/simulators/preview/simulatorPreviewData.js';
import { readHomeContent } from '@signalsafe/simulator-editor-react/simulatorHomeContent';
import {
    SimulatorDispatchActionType,
    type SimulatorDispatchAction,
} from '@signalsafe/simulator-react/state/simulatorDispatchActions';
import { SimulatorApp } from '@signalsafe/simulator-core/simulatorApp';
import {
    SimulatorPhoneScreenId,
    SimulatorMessagesScreenId,
} from '@signalsafe/simulator-core/devicePayload';
afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});
function fixture() {
    return {
        simulator_json: {
            entry_point: { app: 'phone', screen: 'contacts' },
            contacts: [{ id: 'alice', display_name: 'Alice Example', number: '+15550000001' }],
        },
    };
}
type Additional = Pick<
    Parameters<typeof SimulatorPreviewDevice>[0],
    'vaultNavigation' | 'photoNavigation' | 'navigationKey' | 'navigationSection'
>;
function setup(document: Record<string, unknown> = fixture(), initialOptions: Additional = {}) {
    let options = initialOptions;
    const before = JSON.stringify(document),
        store = createSimulatorPreviewStore(simulatorPreviewData(document), () => {}),
        send = vi.fn(),
        dispatched = vi.fn(),
        details = {},
        position = vi.fn();
    let dispatch: (action: SimulatorDispatchAction) => void = () => {
        throw new Error('Session not mounted');
    };
    function Host() {
        const session = useSimulatorPreviewSession(document);
        dispatch = session.dispatch;
        return (
            <SimulatorPreviewDevice
                {...options}
                document={document}
                state={session.state}
                dispatch={(action) => {
                    dispatched(action);
                    session.dispatch(action);
                }}
                store={store}
                contactDetails={details}
                messageCompose={{
                    ...session.messageCompose,
                    onSend: (draft) => {
                        send(draft);
                        return session.messageCompose.onSend?.(draft);
                    },
                }}
                onStartingPositionChange={position}
            />
        );
    }
    const view = render(<Host />);
    return {
        view,
        send,
        dispatched,
        position,
        store,
        replaceOptions: (next: Additional) => {
            options = next;
            view.rerender(<Host />);
        },
        dispatch: (action: SimulatorDispatchAction) => act(() => dispatch(action)),
        unchanged: () => expect(JSON.stringify(document)).toBe(before),
    };
}
it('adds a preview-only contact through the shared form and returns to the authored primary screen', async () => {
    const host = setup();
    host.dispatch({
        type: SimulatorDispatchActionType.NavLocal,
        app: SimulatorApp.Phone,
        screen: SimulatorPhoneScreenId.AddContact,
    });
    fireEvent.change(await screen.findByLabelText('First name'), { target: { value: 'New' } });
    fireEvent.change(screen.getByLabelText('Last name'), { target: { value: 'Preview' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save contact' }));
    await waitFor(() => expect(screen.queryByLabelText('First name')).not.toBeInTheDocument());
    host.dispatch({ type: SimulatorDispatchActionType.SwitchApp, app: SimulatorApp.Phone });
    host.dispatch({
        type: SimulatorDispatchActionType.NavLocal,
        app: SimulatorApp.Phone,
        screen: SimulatorPhoneScreenId.Contacts,
    });
    expect(await screen.findByText('New Preview')).toBeInTheDocument();
    host.unchanged();
});
it('opens a saved contact, saves its session edit and deletes only the session copy', async () => {
    const host = setup();
    fireEvent.click(await screen.findByRole('button', { name: /Alice Example/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit contact' }));
    fireEvent.change(await screen.findByLabelText('First name'), { target: { value: 'Updated' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save contact' }));
    await waitFor(() => expect(screen.queryByLabelText('First name')).not.toBeInTheDocument());
    host.dispatch({ type: SimulatorDispatchActionType.SwitchApp, app: SimulatorApp.Phone });
    host.dispatch({
        type: SimulatorDispatchActionType.NavLocal,
        app: SimulatorApp.Phone,
        screen: SimulatorPhoneScreenId.Contacts,
    });
    fireEvent.click(await screen.findByRole('button', { name: /Updated Example/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete contact' }));
    await waitFor(() => expect(screen.queryByText('Updated Example')).not.toBeInTheDocument());
    host.unchanged();
});
it('normalizes a valid local recipient before delegating sends and preserves unparseable recipient text', async () => {
    const host = setup();
    host.dispatch({ type: SimulatorDispatchActionType.SwitchApp, app: SimulatorApp.Messages });
    host.dispatch({
        type: SimulatorDispatchActionType.NavLocal,
        app: SimulatorApp.Messages,
        screen: SimulatorMessagesScreenId.NewThread,
    });
    fireEvent.change(await screen.findByRole('textbox', { name: 'Phone number' }), {
        target: { value: '2025550123' },
    });
    fireEvent.change(screen.getByRole('textbox', { name: 'Message body' }), {
        target: { value: 'Preview message' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    await waitFor(() =>
        expect(host.send).toHaveBeenCalledWith({
            phoneNumber: '+12025550123',
            messageBody: 'Preview message',
        }),
    );
    host.dispatch({
        type: SimulatorDispatchActionType.NavLocal,
        app: SimulatorApp.Messages,
        screen: SimulatorMessagesScreenId.NewThread,
    });
    fireEvent.change(await screen.findByRole('textbox', { name: 'Phone number' }), {
        target: { value: ' Service Desk ' },
    });
    fireEvent.change(screen.getByRole('textbox', { name: 'Message body' }), {
        target: { value: 'Second' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    await waitFor(() =>
        expect(host.send).toHaveBeenLastCalledWith({
            phoneNumber: 'Service Desk',
            messageBody: 'Second',
        }),
    );
    host.unchanged();
});
it('applies stored appearance and regional preferences without changing authored settings', () => {
    const home = readHomeContent({});
    home.settings.appearance = { background: '#112233', accent: '#abcdef' };
    home.settings.regional = {
        country: 'GB',
        language: 'en',
        currency: 'GBP',
        dateFormat: 'locale',
        timeFormat: '24',
        timeZone: 'Europe/London',
    };
    const source = { ...fixture(), content_json: { simulator_home: home } },
        host = setup(source);
    expect(host.view.container.querySelector('[style*="#112233"]')).not.toBeNull();
    host.unchanged();
});
it('consumes explicit vault and photo navigation requests once and preserves the authored entry point', async () => {
    const host = setup();
    const request = { revision: 1, folder: null };
    host.replaceOptions({ vaultNavigation: request });
    await waitFor(() =>
        expect(host.position).toHaveBeenLastCalledWith(
            expect.objectContaining({
                app: SimulatorApp.Home,
                target: { kind: 'vault-folder', folder: null },
            }),
        ),
    );
    const count = host.dispatched.mock.calls.length;
    host.replaceOptions({ vaultNavigation: request });
    expect(host.dispatched).toHaveBeenCalledTimes(count);
    host.replaceOptions({ photoNavigation: { revision: 2, photo: null } });
    expect(await screen.findByText(/No photos/i)).toBeInTheDocument();
    host.unchanged();
});
