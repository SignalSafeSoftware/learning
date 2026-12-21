import type { ScriptedConversationClock } from '@signalsafe/simulator-react/contract/scriptedConversationClock';
import type { PhotoNavigation } from '@signalsafe/simulator-react/apps/photos/Photos';
import type { VaultNavigation } from '@signalsafe/simulator-react/apps/vault/Vault';
import type { Secret } from '@signalsafe/simulator-core/apps/contracts';
import { regionalCountryOptions } from '@signalsafe/simulator-editor-react/simulatorRegionalOptions';
import { simulatorHomeContent } from './simulatorHomeContent.js';
import { isSupportedCountry, parsePhoneNumberFromString } from 'libphonenumber-js';
import { simulatorStartingPosition } from './simulatorStartingPosition.js';
import type { SimulatorEntryPoint } from '@signalsafe/simulator-core/devicePayload';
import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import { SimulatorApp } from '@signalsafe/simulator-core/simulatorApp';
import {
    SimulatorHomeScreenId,
    SimulatorPhoneScreenId,
} from '@signalsafe/simulator-core/devicePayload';
import { createSimulatorId } from '@signalsafe/simulator-core/apps/id';
import type { DeviceStore } from '@signalsafe/simulator-core/apps/store';
import { SimulatorDeviceApps } from '@signalsafe/simulator-device/apps/SimulatorDeviceApps';
import SimulatorPhoneDevice from '@signalsafe/simulator-device/phone/SimulatorPhoneDevice';
import ContactDetailActions from '@signalsafe/simulator-react/views/contacts/ContactDetailActions';
import { SimulatorLocaleProvider } from '@signalsafe/simulator-react/i18n/SimulatorLocale';
import { SimulatorRegionalPresentationProvider } from '@signalsafe/simulator-react/contract/regionalPresentation';
import RegionalSettings from '@signalsafe/simulator-react/apps/settings/RegionalSettings';
import {
    RegionalDateFormat,
    RegionalTimeFormat,
    regionalLocale,
    type RegionalPreferences,
} from '@signalsafe/simulator-react/apps/settings/regionalFormats';
import {
    SimulatorDispatchActionType,
    type SimulatorDispatchAction,
} from '@signalsafe/simulator-react/state/simulatorDispatchActions';
import type {
    SimulatorSessionContact,
    SimulatorSessionState,
} from '@signalsafe/simulator-react/types/session';
import type {
    MessageComposeDraft,
    MessageComposeOptions,
} from '@signalsafe/simulator-react/contract/messageComposeContract';
import type { ContactFormDetails } from '@signalsafe/simulator-react/views/contacts/contactFormModel';
import {
    appearanceStyle,
    defaultAppearance,
    type SimulatorAppearance,
} from '@signalsafe/simulator-theme-bootstrap/appearance';
import {
    SimulatorContactFormAdapter,
    useSimulatorContactEdits,
} from './SimulatorContactFormAdapter.js';

type HomeTargetPage = 'vault' | 'photos' | null;
function targetHomePage(target: SimulatorEntryPoint['target']): HomeTargetPage {
    if (target?.kind === 'vault-folder' || target?.kind === 'vault-entry') return 'vault';
    if (target?.kind === 'photo') return 'photos';
    return null;
}
interface ContactRoute {
    contact?: SimulatorSessionContact;
    details?: ContactFormDetails;
    save: (contact: SimulatorSessionContact, details: ContactFormDetails) => void;
    close: () => void;
}
const ContactRouteContext = createContext<ContactRoute | null>(null);
function PreviewContactRoute() {
    // This private screen override is mounted only beneath the owning route provider below.
    const route = useContext(ContactRouteContext) as ContactRoute;
    const [blank] = useState<SimulatorSessionContact>(() => ({
        id: createSimulatorId(),
        displayName: '',
        number: '',
    }));
    return (
        <SimulatorContactFormAdapter
            key={route.contact?.id ?? 'new'}
            adding={!route.contact}
            contact={route.contact ?? blank}
            {...(route.details === undefined ? {} : { details: route.details })}
            onSave={route.save}
            onBack={route.close}
        />
    );
}
const screenOverrides = { phone: { add_contact: PreviewContactRoute } };
function homePageForSection(section?: string): 'vault' | 'photos' | null {
    if (section === 'home.vault' || section === 'vault') return 'vault';
    if (section === 'home.photos' || section === 'photos') return 'photos';
    return null;
}

/** Same published device-app composition as the public demo; only host data differs. */
function useAuthoredDeviceAppearance(
    authored: ReturnType<typeof simulatorHomeContent>['settings'],
) {
    const [appearance, setAppearance] = useState<SimulatorAppearance>(defaultAppearance);
    const [regional, setRegional] = useState<RegionalPreferences>(() => ({
        country: 'US',
        language: 'en',
        currency: 'USD',
        dateFormat: RegionalDateFormat.Locale,
        timeFormat: RegionalTimeFormat.TwelveHour,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    }));
    const authoredInputs1 = [authored.appearance] as const;
    const [previousAuthoredInputs1, setPreviousAuthoredInputs1] =
        useState<typeof authoredInputs1>();
    if (
        !previousAuthoredInputs1 ||
        authoredInputs1.some((value, index) => !Object.is(value, previousAuthoredInputs1[index]))
    ) {
        setPreviousAuthoredInputs1(authoredInputs1);
        if (authored.appearance) setAppearance(authored.appearance);
    }
    const authoredInputs2 = [authored.regional] as const;
    const [previousAuthoredInputs2, setPreviousAuthoredInputs2] =
        useState<typeof authoredInputs2>();
    if (
        !previousAuthoredInputs2 ||
        authoredInputs2.some((value, index) => !Object.is(value, previousAuthoredInputs2[index]))
    ) {
        setPreviousAuthoredInputs2(authoredInputs2);
        if (authored.regional) setRegional(authored.regional);
    }
    return { appearance, setAppearance, regional, setRegional };
}

function requestedDeviceHomePage(
    section: string | undefined,
    startingPage: 'vault' | 'photos' | null,
) {
    return (
        homePageForSection(section) ??
        (section === undefined || section === 'entry_point' ? startingPage : null)
    );
}

function deviceNavigationOptions(
    section: string | undefined,
    photoNavigation: PhotoNavigation | undefined,
    vaultNavigation: VaultNavigation | undefined,
) {
    return {
        ...(section !== 'entry_point' && photoNavigation !== undefined ? { photoNavigation } : {}),
        ...(section !== 'entry_point' && vaultNavigation !== undefined ? { vaultNavigation } : {}),
    };
}

function visibleDeviceHomePage(
    current: Readonly<{ key: number | undefined; section: string | undefined }>,
    key: number | undefined,
    section: string | undefined,
    local: ReturnType<typeof homePageForSection>,
    requested: ReturnType<typeof homePageForSection>,
) {
    return current.key === key && current.section === section ? local : requested;
}

function isContactEditingRoute(state: SimulatorSessionState): boolean {
    return (
        state.view.activeApp === SimulatorApp.Phone &&
        state.view.phone.screen === SimulatorPhoneScreenId.AddContact
    );
}

export function SimulatorPreviewDevice({
    onStartingPositionChange,
    conversationId,
    document,
    navigationSection,
    onHomePageSelect,
    onHomePageClose,
    state,
    dispatch,
    store,
    contactDetails,
    messageCompose,
    navigationKey,
    onVaultFolderSelect,
    photoNavigation,
    onPhotoSelect,
    vaultNavigation,
    vaultSecretDraft,
    onVaultSecretDraftChange,
    onVaultSecretSelect,
    onEmailSelect,
    selectedEmailId,
    selectedContactId,
    scriptedConversationClock,
}: Readonly<{
    document: Record<string, unknown>;
    conversationId?: string;
    onStartingPositionChange?: (position: SimulatorEntryPoint) => void;
    navigationSection?: string;
    onHomePageClose?: () => void;
    onHomePageSelect?: (page: 'settings' | 'vault' | 'photos') => void;
    navigationKey?: number;
    onVaultFolderSelect?: (folder: string | null) => void;
    photoNavigation?: PhotoNavigation;
    onPhotoSelect?: (id: string | undefined) => void;
    vaultNavigation?: VaultNavigation;
    vaultSecretDraft?: Secret | null;
    onVaultSecretDraftChange?: (draft: Secret | null) => void;
    onVaultSecretSelect?: (id: string) => void;
    onEmailSelect?: (id: string | undefined) => void;
    selectedEmailId?: string;
    selectedContactId?: string;
    scriptedConversationClock?: ScriptedConversationClock;
    state: SimulatorSessionState;
    dispatch: (action: SimulatorDispatchAction) => void;
    store: DeviceStore;
    contactDetails: Readonly<Record<string, ContactFormDetails>>;
    messageCompose: MessageComposeOptions;
}>) {
    const sendMessage = messageCompose.onSend;
    const [contactId, setContactId] = useState<string>();
    const [emailId, setEmailId] = useState<string>();
    const [photoId, setPhotoId] = useState<string>();
    const [vaultSelection, setVaultSelection] = useState<{
        id?: string;
        folder?: string | null;
    }>({});
    const followVaultFolder = useCallback(
        (folder: string | null) => {
            setVaultSelection({ folder });
            onVaultFolderSelect?.(folder);
        },
        [onVaultFolderSelect],
    );
    const followVaultSecret = useCallback(
        (id: string) => {
            setVaultSelection((previous) => ({ ...previous, id }));
            onVaultSecretSelect?.(id);
        },
        [onVaultSecretSelect],
    );
    const followPhoto = useCallback(
        (id: string | undefined) => {
            setPhotoId(id);
            onPhotoSelect?.(id);
        },
        [onPhotoSelect],
    );
    const followEmail = useCallback(
        (id: string | undefined) => {
            setEmailId(id);
            onEmailSelect?.(id);
        },
        [onEmailSelect],
    );
    const target = state.payload.entryPoint?.target;
    const startingPage = targetHomePage(target);
    const requestedHomePage = requestedDeviceHomePage(navigationSection, startingPage);
    const authored = useMemo(() => simulatorHomeContent(document).settings, [document]);
    const [homePage, setHomePage] = useState(() => requestedHomePage);
    const [homeNavigation, setHomeNavigation] = useState({
        key: navigationKey,
        section: navigationSection,
    });
    const visibleHomePage = visibleDeviceHomePage(
        homeNavigation,
        navigationKey,
        navigationSection,
        homePage,
        requestedHomePage,
    );
    const requestInputs1 = [navigationKey, navigationSection, requestedHomePage] as const;
    const [previousRequestInputs1, setPreviousRequestInputs1] = useState<typeof requestInputs1>();
    if (
        !previousRequestInputs1 ||
        requestInputs1.some((value, index) => !Object.is(value, previousRequestInputs1[index]))
    ) {
        setPreviousRequestInputs1(requestInputs1);
        setHomePage(requestedHomePage);
        setHomeNavigation({ key: navigationKey, section: navigationSection });
    }
    const position = useMemo(
        () =>
            simulatorStartingPosition(state, {
                homePage: visibleHomePage,
                ...(conversationId === undefined ? {} : { conversationId }),
                ...(contactId === undefined ? {} : { contactId }),
                ...(emailId === undefined ? {} : { emailId }),
                ...(photoId === undefined ? {} : { photoId }),
                ...(vaultSelection.id === undefined ? {} : { vaultId: vaultSelection.id }),
                ...(vaultSelection.folder === undefined
                    ? {}
                    : { vaultFolder: vaultSelection.folder }),
            }),
        [state, visibleHomePage, conversationId, contactId, emailId, photoId, vaultSelection],
    );
    useEffect(() => {
        onStartingPositionChange?.(position);
    }, [position, onStartingPositionChange]);
    const consumedVaultNavigation = useRef<number | undefined>(undefined);
    const [previousVaultRevision, setPreviousVaultRevision] = useState<number>();
    if (vaultNavigation && previousVaultRevision !== vaultNavigation.revision) {
        setPreviousVaultRevision(vaultNavigation.revision);
        setHomePage('vault');
    }
    useEffect(() => {
        if (!vaultNavigation || consumedVaultNavigation.current === vaultNavigation.revision)
            return;
        consumedVaultNavigation.current = vaultNavigation.revision;

        dispatch({
            type: SimulatorDispatchActionType.SwitchApp,
            app: SimulatorApp.Home,
        });
        dispatch({
            type: SimulatorDispatchActionType.NavLocal,
            app: SimulatorApp.Home,
            screen: SimulatorHomeScreenId.Home,
        });
    }, [vaultNavigation, dispatch]);
    const consumedPhotoNavigation = useRef<number | undefined>(undefined);
    const [previousPhotoRevision, setPreviousPhotoRevision] = useState<number>();
    if (photoNavigation && previousPhotoRevision !== photoNavigation.revision) {
        setPreviousPhotoRevision(photoNavigation.revision);
        setHomePage('photos');
    }
    useEffect(() => {
        if (!photoNavigation || consumedPhotoNavigation.current === photoNavigation.revision)
            return;
        consumedPhotoNavigation.current = photoNavigation.revision;

        dispatch({
            type: SimulatorDispatchActionType.SwitchApp,
            app: SimulatorApp.Home,
        });
        dispatch({
            type: SimulatorDispatchActionType.NavLocal,
            app: SimulatorApp.Home,
            screen: SimulatorHomeScreenId.Home,
        });
    }, [photoNavigation, dispatch]);
    const contacts = useSimulatorContactEdits(contactDetails);
    const [editingId, setEditingId] = useState<string | null>(null);
    const records = useMemo(
        () => contacts.apply(state.payload.contacts ?? []),
        [contacts, state.payload.contacts],
    );
    const editing = records.find((item) => item.id === editingId);
    const onContactRoute = isContactEditingRoute(state);
    const authoredInputs0 = [onContactRoute] as const;
    const [previousAuthoredInputs0, setPreviousAuthoredInputs0] =
        useState<typeof authoredInputs0>();
    if (
        !previousAuthoredInputs0 ||
        authoredInputs0.some((value, index) => !Object.is(value, previousAuthoredInputs0[index]))
    ) {
        setPreviousAuthoredInputs0(authoredInputs0);
        if (!onContactRoute) setEditingId(null);
    }
    const { appearance, setAppearance, regional, setRegional } =
        useAuthoredDeviceAppearance(authored);
    const [locked, setLocked] = useState(Boolean(store.data?.lock));
    const lock = store.data?.lock;
    const [previousLock, setPreviousLock] = useState(lock);
    if (!Object.is(previousLock, lock)) {
        setPreviousLock(lock);
        setLocked(Boolean(lock));
    }
    const closeContact = useCallback(() => {
        setEditingId(null);
        dispatch({ type: SimulatorDispatchActionType.BackToPrimary });
    }, [dispatch]);
    const contactRoute = useMemo<ContactRoute>(
        () => ({
            ...(editing === undefined
                ? {}
                : { contact: editing, details: contacts.detailsFor(editing) }),
            save: (next, details) =>
                editing ? contacts.save(editing, next, details) : contacts.add(next, details),
            close: closeContact,
        }),
        [editing, contacts, closeContact],
    );
    return (
        <div className="simulator-root simulator-host-device" style={appearanceStyle(appearance)}>
            <SimulatorLocaleProvider locale={regionalLocale(regional)} timeZone={regional.timeZone}>
                <SimulatorRegionalPresentationProvider value={regional}>
                    <SimulatorDeviceApps
                        onSelectedVaultFolderChange={followVaultFolder}
                        {...deviceNavigationOptions(
                            navigationSection,
                            photoNavigation,
                            vaultNavigation,
                        )}
                        onSelectedPhotoChange={followPhoto}

                        {...(vaultSecretDraft === undefined
                            ? {}
                            : { vaultSecretDraft: vaultSecretDraft })}
                        {...(onVaultSecretDraftChange === undefined
                            ? {}
                            : { onVaultSecretDraftChange: onVaultSecretDraftChange })}
                        onSelectedVaultSecretChange={followVaultSecret}
                        homePage={visibleHomePage}
                        onHomePageChange={(page) => {
                            setHomePage(page);
                            if (page) onHomePageSelect?.(page);
                            else onHomePageClose?.();
                        }}
                        key={`${navigationKey ?? 0}:${JSON.stringify(state.payload.entryPoint)}`}
                        store={store}
                        {...(selectedEmailId === undefined
                            ? {}
                            : { selectedEmailId: selectedEmailId })}
                        onSelectedEmailChange={followEmail}
                        state={state}
                        dispatch={dispatch}
                        unlocked={!locked}
                        onUnlock={() => setLocked(false)}
                        onLock={() => setLocked(true)}
                        openSettings={() => {
                            onHomePageSelect?.('settings');
                            dispatch({
                                type: SimulatorDispatchActionType.NavLocal,
                                app: SimulatorApp.Home,
                                screen: SimulatorHomeScreenId.Settings,
                            });
                        }}
                        homeClock={{
                            locale: regionalLocale(regional),
                            timeZone: regional.timeZone,
                            hour12: regional.timeFormat === RegionalTimeFormat.TwelveHour,
                        }}
                        settings={{
                            appearance: {
                                value: appearance,
                                onApply: setAppearance,
                                onReset: () => setAppearance(defaultAppearance),
                                resetValue: defaultAppearance,
                            },
                            regional: (
                                <RegionalSettings
                                    value={regional}
                                    countries={regionalCountryOptions}
                                    onSave={setRegional}
                                />
                            ),
                        }}
                    >
                        <ContactRouteContext.Provider value={contactRoute}>
                            <SimulatorPhoneDevice
                                {...(scriptedConversationClock === undefined
                                    ? {}
                                    : { scriptedConversationClock: scriptedConversationClock })}
                                onSelectedContactChange={setContactId}
                                state={{
                                    ...state,
                                    payload: {
                                        ...state.payload,
                                        contacts: records,
                                        ...(selectedContactId
                                            ? {
                                                  entryPoint: {
                                                      app: SimulatorApp.Phone,
                                                      screen: SimulatorPhoneScreenId.Contacts,
                                                      target: {
                                                          kind: 'contact',
                                                          id: selectedContactId,
                                                      },
                                                  },
                                              }
                                            : {}),
                                    },
                                }}
                                dispatch={dispatch}
                                messageCompose={{
                                    ...messageCompose,
                                    ...(sendMessage
                                        ? {
                                              onSend: (draft: MessageComposeDraft) => {
                                                  const number = parsePhoneNumberFromString(
                                                      draft.phoneNumber,
                                                      {
                                                          ...(isSupportedCountry(regional.country)
                                                              ? { defaultCountry: regional.country }
                                                              : {}),
                                                          extract: false,
                                                      },
                                                  );
                                                  return sendMessage({
                                                      ...draft,
                                                      phoneNumber:
                                                          number?.isPossible() && !number.ext
                                                              ? number.number
                                                              : draft.phoneNumber.trim(),
                                                  });
                                              },
                                          }
                                        : {}),
                                }}
                                screenOverrides={screenOverrides}
                                contactDetail={{
                                    renderActions: ({ contact, onBack, context }) => (
                                        <ContactDetailActions
                                            onEdit={() => {
                                                setEditingId(contact.id);
                                                dispatch({
                                                    type: SimulatorDispatchActionType.NavLocal,
                                                    app: SimulatorApp.Phone,
                                                    screen: SimulatorPhoneScreenId.AddContact,
                                                });
                                            }}
                                            onDelete={() => {
                                                contacts.remove(context.originalContact);
                                                onBack();
                                            }}
                                        />
                                    ),
                                }}
                            />
                        </ContactRouteContext.Provider>
                    </SimulatorDeviceApps>
                </SimulatorRegionalPresentationProvider>
            </SimulatorLocaleProvider>
        </div>
    );
}
