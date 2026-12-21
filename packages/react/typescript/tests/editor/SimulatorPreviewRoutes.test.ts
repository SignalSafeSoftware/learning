// @vitest-environment node
import { expect, it } from 'vitest';
import { SimulatorApp } from '@signalsafe/simulator-core/simulatorApp';
import {
    createSimulatorDatasource,
    simulatorDatasourceToPayload,
} from '@signalsafe/simulator-react/datasource/datasource';
import { getInitialSessionState } from '@signalsafe/simulator-react/state/simulatorSessionInitialState';
import { getCurrentScreenForApp } from '@signalsafe/simulator-react/types/session';
import {
    navigateSimulatorPreview,
    simulatorPreviewShortcut,
} from '../../src/simulators/preview/simulatorPreviewNavigation.js';
import { simulatorStartingPosition } from '../../src/simulators/preview/simulatorStartingPosition.js';

function initial() {
    return getInitialSessionState(
        simulatorDatasourceToPayload(
            createSimulatorDatasource({ entry_point: { app: 'home', screen: 'home' } }),
        ),
    );
}
it('keeps every authoring shortcut on the shared reducer route and retains unsupported shortcuts', () => {
    const state = initial();
    const routes = [
        ['messages', SimulatorApp.Messages, 'threads'],
        ['messages.thread_detail', SimulatorApp.Messages, 'thread_detail'],
        ['email', SimulatorApp.Email, 'list'],
        ['email.detail', SimulatorApp.Email, 'detail'],
        ['contacts', SimulatorApp.Phone, 'contacts'],
        ['phone', SimulatorApp.Phone, 'history'],
        ['internet', SimulatorApp.Internet, 'pages'],
        ['internet.page', SimulatorApp.Internet, 'saved-page'],
        ['home', SimulatorApp.Home, 'home'],
        ['vault', SimulatorApp.Home, 'home'],
        ['photos', SimulatorApp.Home, 'home'],
        ['settings', SimulatorApp.Home, 'settings'],
        ['home.settings', SimulatorApp.Home, 'settings'],
        ['home.vault', SimulatorApp.Home, 'home'],
        ['home.photos', SimulatorApp.Home, 'home'],
    ] as const;
    for (const [section, app, screen] of routes) {
        const next = navigateSimulatorPreview(state, section, 'saved-page');
        expect(next.view.activeApp).toBe(app);
        expect(getCurrentScreenForApp(next.view)).toBe(screen);
    }
    expect(navigateSimulatorPreview(state, 'unknown')).toBe(state);
    expect(getCurrentScreenForApp(navigateSimulatorPreview(state, 'internet.page').view)).toBe(
        'pages',
    );
    const navigated = navigateSimulatorPreview(state, 'email');
    expect(navigateSimulatorPreview(navigated, 'entry_point')).toEqual(initial());
    expect(state.view.activeApp).toBe(SimulatorApp.Home);
});
it('maps current shared screens back to their authoring shortcut without using an item ID', () => {
    const state = initial();
    for (const [section, expected] of [
        ['home', 'home'],
        ['settings', 'settings'],
        ['contacts', 'contacts'],
        ['phone', 'phone'],
        ['email.detail', 'email'],
        ['messages.thread_detail', 'messages'],
        ['internet.page', 'internet'],
    ] as const)
        expect(simulatorPreviewShortcut(navigateSimulatorPreview(state, section))).toBe(expected);
    const contacts = navigateSimulatorPreview(state, 'contacts');
    expect(
        simulatorPreviewShortcut({
            ...contacts,
            view: { ...contacts.view, phone: { ...contacts.view.phone, screen: 'add_contact' } },
        }),
    ).toBe('contacts');
});
it('captures only available stable targets while retaining each app screen', () => {
    const state = initial();
    const selection = { homePage: null } as const;
    expect(simulatorStartingPosition(state, selection)).toEqual({ app: 'home', screen: 'home' });
    expect(
        simulatorStartingPosition(state, { homePage: 'vault', vaultId: 'secret' }).target,
    ).toEqual({ kind: 'vault-entry', id: 'secret' });
    expect(
        simulatorStartingPosition(state, { homePage: 'vault', vaultFolder: 'folder' }).target,
    ).toEqual({ kind: 'vault-folder', folder: 'folder' });
    expect(simulatorStartingPosition(state, { homePage: 'vault' }).target).toEqual({
        kind: 'vault-folder',
        folder: null,
    });
    expect(
        simulatorStartingPosition(state, { homePage: 'photos', photoId: 'photo' }).target,
    ).toEqual({ kind: 'photo', id: 'photo' });
    expect(simulatorStartingPosition(state, { homePage: 'photos' })).not.toHaveProperty('target');
    const contacts = navigateSimulatorPreview(state, 'contacts');
    expect(
        simulatorStartingPosition(contacts, { ...selection, contactId: 'contact' }).target,
    ).toEqual({ kind: 'contact', id: 'contact' });
    expect(simulatorStartingPosition(contacts, selection)).not.toHaveProperty('target');
    const phone = navigateSimulatorPreview(state, 'phone');
    expect(
        simulatorStartingPosition(
            {
                ...phone,
                view: {
                    ...phone.view,
                    phone: { ...phone.view.phone, selectedHistoryEntryId: 'call' },
                },
            },
            selection,
        ).target,
    ).toEqual({ kind: 'call', id: 'call' });
    expect(simulatorStartingPosition(phone, selection)).not.toHaveProperty('target');
    const messages = navigateSimulatorPreview(state, 'messages.thread_detail');
    expect(
        simulatorStartingPosition(messages, { ...selection, conversationId: 'conversation' })
            .target,
    ).toEqual({ kind: 'conversation', id: 'conversation' });
    expect(simulatorStartingPosition(messages, selection)).not.toHaveProperty('target');
    const email = navigateSimulatorPreview(state, 'email');
    expect(simulatorStartingPosition(email, { ...selection, emailId: 'mail' })).toEqual({
        app: 'email',
        screen: 'detail',
        target: { kind: 'email', id: 'mail' },
    });
    expect(simulatorStartingPosition(email, selection)).not.toHaveProperty('target');
    expect(
        simulatorStartingPosition(navigateSimulatorPreview(state, 'settings'), {
            homePage: 'photos',
            photoId: 'ignored',
        }),
    ).not.toHaveProperty('target');
});
