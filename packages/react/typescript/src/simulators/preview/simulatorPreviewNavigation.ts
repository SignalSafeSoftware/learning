import { SimulatorApp } from '@signalsafe/simulator-core/simulatorApp';
import {
    SimulatorPhoneScreenId,
    SimulatorMessagesScreenId,
    SimulatorEmailScreenId,
    SimulatorInternetScreenId,
    SimulatorHomeScreenId,
} from '@signalsafe/simulator-core/devicePayload';
import { SimulatorDispatchActionType } from '@signalsafe/simulator-react/state/simulatorDispatchActions';
import { getInitialSessionState } from '@signalsafe/simulator-react/state/simulatorSessionInitialState';
import { simulatorSessionReducer } from '@signalsafe/simulator-react/state/simulatorSessionReducer';
import type { SimulatorSessionState } from '@signalsafe/simulator-react/types/session';

export interface SimulatorPreviewNavigation {
    itemId?: string;
    section: string;
    revision: number;
}
const routes: Readonly<Record<string, readonly [SimulatorApp, string]>> = {
    messages: [SimulatorApp.Messages, SimulatorMessagesScreenId.Threads],
    'messages.thread_detail': [SimulatorApp.Messages, SimulatorMessagesScreenId.ThreadDetail],
    email: [SimulatorApp.Email, SimulatorEmailScreenId.List],
    'email.detail': [SimulatorApp.Email, SimulatorEmailScreenId.Detail],
    contacts: [SimulatorApp.Phone, SimulatorPhoneScreenId.Contacts],
    phone: [SimulatorApp.Phone, SimulatorPhoneScreenId.History],
    internet: [SimulatorApp.Internet, SimulatorInternetScreenId.Pages],
    'internet.page': [SimulatorApp.Internet, SimulatorInternetScreenId.Pages],
    home: [SimulatorApp.Home, SimulatorHomeScreenId.Home],
    vault: [SimulatorApp.Home, SimulatorHomeScreenId.Home],
    photos: [SimulatorApp.Home, SimulatorHomeScreenId.Home],
    settings: [SimulatorApp.Home, SimulatorHomeScreenId.Settings],
    'home.settings': [SimulatorApp.Home, SimulatorHomeScreenId.Settings],
    'home.vault': [SimulatorApp.Home, SimulatorHomeScreenId.Home],
    'home.photos': [SimulatorApp.Home, SimulatorHomeScreenId.Home],
};
/** Sidebar navigation changes the preview session, never the authored starting screen. */
export function navigateSimulatorPreview(
    state: SimulatorSessionState,
    section: string,
    itemId?: string,
): SimulatorSessionState {
    if (section === 'entry_point') return getInitialSessionState(state.payload);
    const route = routes[section];
    if (!route) return state;
    const [app, defaultScreen] = route;
    const screen = section === 'internet.page' ? (itemId ?? defaultScreen) : defaultScreen;
    const switched = simulatorSessionReducer(state, {
        type: SimulatorDispatchActionType.SwitchApp,
        app,
    });
    return simulatorSessionReducer(switched, {
        type: SimulatorDispatchActionType.NavLocal,
        app,
        screen,
    });
}

/** Map nested simulator pages back to their top-level authoring shortcut. */
export function simulatorPreviewShortcut(state: SimulatorSessionState): string | undefined {
    const { activeApp, phone, home } = state.view;
    if (activeApp === SimulatorApp.Home)
        return home.screen === SimulatorHomeScreenId.Settings ? 'settings' : 'home';
    if (activeApp === SimulatorApp.Phone)
        return phone.screen === SimulatorPhoneScreenId.Contacts ||
            phone.screen === SimulatorPhoneScreenId.AddContact
            ? 'contacts'
            : 'phone';
    return Object.entries(routes).find(
        ([section, [app]]) => section !== 'contacts' && app === activeApp,
    )?.[0];
}
