import type { SimulatorEntryPoint } from '@signalsafe/simulator-core/devicePayload';
import { SimulatorApp } from '@signalsafe/simulator-core/simulatorApp';
import type { SimulatorSessionState } from '@signalsafe/simulator-react/types/session';
import { getCurrentScreenForApp } from '@signalsafe/simulator-react/types/session';

interface StartingSelection {
    homePage: 'vault' | 'photos' | null;
    conversationId?: string;
    contactId?: string;
    emailId?: string;
    vaultId?: string;
    vaultFolder?: string | null;
    photoId?: string;
}
function phoneStartingTarget(
    state: SimulatorSessionState,
    selection: StartingSelection,
    screen: string,
): SimulatorEntryPoint['target'] {
    if (screen === 'contacts' && selection.contactId)
        return { kind: 'contact', id: selection.contactId };
    if (screen === 'history' && state.view.phone.selectedHistoryEntryId)
        return { kind: 'call', id: state.view.phone.selectedHistoryEntryId };
    return undefined;
}
function homeStartingTarget(selection: StartingSelection): SimulatorEntryPoint['target'] {
    if (selection.homePage === 'vault')
        return selection.vaultId
            ? { kind: 'vault-entry', id: selection.vaultId }
            : { kind: 'vault-folder', folder: selection.vaultFolder ?? null };
    if (selection.homePage === 'photos' && selection.photoId)
        return { kind: 'photo', id: selection.photoId };
    return undefined;
}
/** Capture navigation only, never preview mutations or unsaved field values. */
export function simulatorStartingPosition(
    state: SimulatorSessionState,
    selection: StartingSelection,
): SimulatorEntryPoint {
    const app = state.view.activeApp;
    const screen = getCurrentScreenForApp(state.view);
    const result: SimulatorEntryPoint = { app, screen };
    switch (app) {
        case SimulatorApp.Home:
            if (screen === 'home') {
                const target = homeStartingTarget(selection);
                if (target) result.target = target;
            }
            break;
        case SimulatorApp.Phone: {
            const target = phoneStartingTarget(state, selection, screen);
            if (target) result.target = target;
            break;
        }
        case SimulatorApp.Messages:
            if (screen === 'thread_detail' && selection.conversationId)
                result.target = { kind: 'conversation', id: selection.conversationId };
            break;
        case SimulatorApp.Email:
            if (selection.emailId) {
                result.screen = 'detail';
                result.target = { kind: 'email', id: selection.emailId };
            }
            break;
    }
    return result;
}
