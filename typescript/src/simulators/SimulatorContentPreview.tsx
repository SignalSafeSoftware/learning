import { useCommittedCallback } from '@signalsafe/platform-react/useCommittedCallback';
import type { PhotoNavigation } from '@signalsafe/simulator-react/apps/photos/Photos';
import type { VaultNavigation } from '@signalsafe/simulator-react/apps/vault/Vault';
import type { Photo, Secret } from '@signalsafe/simulator-core/apps/contracts';
import type { SimulatorEntryPoint } from '@signalsafe/simulator-core/devicePayload';
import { useSimulatorCallSelection } from './useSimulatorCallSelection.js';
import { readConversations } from './preview/simulatorConversationsAdapter.js';
import { SimulatorActionType } from '@signalsafe/simulator-react/utils/telemetry/simulatorActionTaxonomy';
import { simulatorSessionReducer } from '@signalsafe/simulator-react/state/simulatorSessionReducer';
import {
    SimulatorDispatchActionType,
    type SimulatorDispatchAction,
} from '@signalsafe/simulator-react/state/simulatorDispatchActions';
import { getCurrentScreenForApp } from '@signalsafe/simulator-react/types/session';
import {
    simulatorPreviewShortcut,
    type SimulatorPreviewNavigation,
} from './preview/simulatorPreviewNavigation.js';
import { useEffect, useReducer, useRef, useState } from 'react';
import { readContactDetails } from './preview/authoredContacts.js';
import { SimulatorPreviewDevice } from './preview/SimulatorPreviewDevice.js';
import { useSimulatorPreviewSession } from './preview/useSimulatorPreviewSession.js';
import { createSimulatorPreviewStore } from './preview/simulatorPreviewStore.js';
import { simulatorPreviewData } from './preview/simulatorPreviewData.js';

export function SimulatorContentPreview({
    onStartingPositionChange,
    document,
    onHomePageSelect,
    selectedId,
    navigation,
    onShortcutChange,
    onSectionNavigate,
    onPhotoSave,
    onPhotoRemove,
    onVaultSecretSave,
    onVaultSecretRemove,
    onVaultFolderChange,
    onVaultFolderSelect,
    photoNavigation,
    onPhotoSelect,
    vaultNavigation,
    vaultSecretDraft,
    onVaultSecretDraftChange,
    onVaultSecretSelect,
    onEmailSelect,
    onConversationSelect,
    selectedCallId,
    onCallSelect,
}: Readonly<{
    document: Record<string, unknown>;
    onStartingPositionChange?: (position: SimulatorEntryPoint) => void;
    onHomePageSelect?: (page: 'settings' | 'vault' | 'photos') => void;
    selectedId?: string;
    onPhotoSave?: (photo: Photo) => void;
    onPhotoRemove?: (id: string) => void;
    onVaultSecretSave?: (secret: Secret) => void;
    onVaultSecretRemove?: (id: string) => void;
    onVaultFolderChange?: (from: string | null, to: string | null, destination: string) => void;
    onVaultFolderSelect?: (folder: string | null) => void;
    photoNavigation?: PhotoNavigation;
    onPhotoSelect?: (id: string | undefined) => void;
    vaultNavigation?: VaultNavigation;
    vaultSecretDraft?: Secret | null;
    onVaultSecretDraftChange?: (draft: Secret | null) => void;
    onVaultSecretSelect?: (id: string) => void;
    onEmailSelect?: (id: string | undefined) => void;
    onConversationSelect?: (id: string | undefined) => void;
    selectedCallId?: string;
    onCallSelect?: (id: string | undefined) => void;
    navigation?: SimulatorPreviewNavigation;
    onShortcutChange?: (section: string | undefined) => void;
    onSectionNavigate?: (section: string | undefined) => void;
}>) {
    const { state, dispatch, messageCompose, selectedConversationId } = useSimulatorPreviewSession(
        document,
        selectedId,
        navigation,
    );
    useSimulatorCallSelection(state, dispatch, selectedCallId);
    const [homePage, setHomePage] = useState<'settings' | 'vault' | 'photos' | undefined>(() =>
        navigation?.section === 'settings' ||
        navigation?.section === 'vault' ||
        navigation?.section === 'photos'
            ? navigation.section
            : undefined,
    );
    const [previousNavigation, setPreviousNavigation] = useState<typeof navigation>();
    if (previousNavigation !== navigation) {
        setPreviousNavigation(navigation);
        if (
            navigation?.section === 'vault' ||
            navigation?.section === 'photos' ||
            navigation?.section === 'settings'
        )
            setHomePage(navigation.section);
        else setHomePage(undefined);
    }
    const mappedShortcut = simulatorPreviewShortcut(state);
    const shortcut = mappedShortcut === 'home' ? homePage : mappedShortcut;
    const screen = getCurrentScreenForApp(state.view);
    const primaryMenu = state.view.showPrimaryMenu;
    const initialSectionReported = useRef(false);
    useEffect(() => {
        onShortcutChange?.(shortcut);
        if (!initialSectionReported.current) {
            initialSectionReported.current = true;
            if (!navigation) onSectionNavigate?.(shortcut);
        }
    }, [shortcut, screen, primaryMenu, navigation, onShortcutChange, onSectionNavigate]);
    const [, refresh] = useReducer((revision: number) => revision + 1, 0);
    const folderChanged = useCommittedCallback(
        (...args: Parameters<NonNullable<typeof onVaultFolderChange>>) =>
            onVaultFolderChange?.(...args),
    );
    const secretSaved = useCommittedCallback(
        (...args: Parameters<NonNullable<typeof onVaultSecretSave>>) =>
            onVaultSecretSave?.(...args),
    );
    const secretRemoved = useCommittedCallback(
        (...args: Parameters<NonNullable<typeof onVaultSecretRemove>>) =>
            onVaultSecretRemove?.(...args),
    );
    const photoSaved = useCommittedCallback(
        (...args: Parameters<NonNullable<typeof onPhotoSave>>) => onPhotoSave?.(...args),
    );
    const photoRemoved = useCommittedCallback(
        (...args: Parameters<NonNullable<typeof onPhotoRemove>>) => onPhotoRemove?.(...args),
    );
    const [store] = useState(() =>
        createSimulatorPreviewStore(
            simulatorPreviewData(document),
            refresh,
            (from, to, destination) => folderChanged(from, to, destination),
            {
                saved: (secret) => secretSaved(secret),
                removed: (id) => secretRemoved(id),
            },
            {
                saved: (photo) => photoSaved(photo),
                removed: (id) => photoRemoved(id),
            },
        ),
    );
    useEffect(() => {
        store.updateAuthored(simulatorPreviewData(document));
    }, [document, store]);
    function dispatchFromPreview(action: SimulatorDispatchAction) {
        dispatch(action);
        if (
            action.type === SimulatorDispatchActionType.SimulatorAction &&
            action.action.type === SimulatorActionType.OpenThread
        ) {
            const threadId = action.action.threadId;
            if (readConversations(document).some((item) => item.id === threadId))
                onConversationSelect?.(threadId);
        }
        const next = simulatorSessionReducer(state, action);
        if (next.view.phone.selectedHistoryEntryId !== state.view.phone.selectedHistoryEntryId)
            onCallSelect?.(next.view.phone.selectedHistoryEntryId ?? undefined);
        if (
            next.view.activeApp !== state.view.activeApp ||
            getCurrentScreenForApp(next.view) !== screen ||
            next.view.showPrimaryMenu !== primaryMenu
        )
            onSectionNavigate?.(simulatorPreviewShortcut(next));
    }
    return (
        <SimulatorPreviewDevice
            {...(onStartingPositionChange === undefined
                ? {}
                : { onStartingPositionChange: onStartingPositionChange })}
            {...(selectedConversationId === undefined
                ? {}
                : { conversationId: selectedConversationId })}
            document={document}
            {...(navigation?.section === undefined
                ? {}
                : { navigationSection: navigation?.section })}
            onHomePageClose={() => setHomePage(undefined)}
            onHomePageSelect={(page) => {
                setHomePage(page);
                onHomePageSelect?.(page);
            }}
            {...(navigation?.revision === undefined ? {} : { navigationKey: navigation?.revision })}
            {...(navigation?.section === 'contacts'
                ? navigation.itemId === undefined
                    ? {}
                    : { selectedContactId: navigation.itemId }
                : {})}
            {...(navigation?.section === 'email.detail'
                ? navigation.itemId === undefined
                    ? {}
                    : { selectedEmailId: navigation.itemId }
                : {})}
            {...(onVaultFolderSelect === undefined
                ? {}
                : { onVaultFolderSelect: onVaultFolderSelect })}
            {...(photoNavigation === undefined ? {} : { photoNavigation: photoNavigation })}
            {...(onPhotoSelect === undefined ? {} : { onPhotoSelect: onPhotoSelect })}
            {...(vaultNavigation === undefined ? {} : { vaultNavigation })}
            {...(vaultSecretDraft === undefined ? {} : { vaultSecretDraft })}
            {...(onVaultSecretDraftChange === undefined ? {} : { onVaultSecretDraftChange })}
            {...(onVaultSecretSelect === undefined ? {} : { onVaultSecretSelect })}
            {...(onEmailSelect === undefined ? {} : { onEmailSelect })}
            state={state}
            dispatch={dispatchFromPreview}
            store={store}
            messageCompose={messageCompose}
            contactDetails={readContactDetails(document)}
        />
    );
}
