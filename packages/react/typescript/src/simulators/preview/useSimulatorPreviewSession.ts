import {
    navigateSimulatorPreview,
    type SimulatorPreviewNavigation,
} from './simulatorPreviewNavigation.js';
import { phoneDigitsOnly } from '@signalsafe/simulator-react/utils/payload/contactNormalization';
import { useState } from 'react';
import { createSimulatorId } from '@signalsafe/simulator-core/apps/id';
import { SimulatorApp } from '@signalsafe/simulator-core/simulatorApp';
import { SimulatorMessagesScreenId } from '@signalsafe/simulator-core/devicePayload';
import {
    createSimulatorDatasource,
    simulatorDatasourceToPayload,
    updateSimulatorPayload,
} from '@signalsafe/simulator-react/datasource/datasource';
import { getInitialSessionState } from '@signalsafe/simulator-react/state/simulatorSessionInitialState';
import { simulatorSessionReducer } from '@signalsafe/simulator-react/state/simulatorSessionReducer';
import {
    SimulatorDispatchActionType,
    type SimulatorDispatchAction,
} from '@signalsafe/simulator-react/state/simulatorDispatchActions';
import { SimulatorActionType } from '@signalsafe/simulator-react/utils/telemetry/simulatorActionTaxonomy';
import {
    MessageSender,
    SmsMode,
    type SimulatorTemplatePayload,
    type SimulatorSmsPayload,
    type SimulatorThreadListRow,
} from '@signalsafe/simulator-react/types/session';
import type {
    MessageComposeDraft,
    MessageComposeOptions,
} from '@signalsafe/simulator-react/contract/messageComposeContract';
import {
    conversationDevice,
    startingConversationId,
    readConversations,
    writeConversations,
} from './simulatorConversationsAdapter.js';

const emptyDraft = (): MessageComposeDraft => ({
    phoneNumber: '',
    messageBody: '',
});
const recipientKey = (value: string) => phoneDigitsOnly(value) || value.trim();

/** The validated full-device adapter always supplies these slices and authored row timestamps. */
type PreviewProjection = Omit<SimulatorTemplatePayload, 'phone' | 'sms'> & {
    phone: NonNullable<SimulatorTemplatePayload['phone']>;
    sms: Omit<SimulatorSmsPayload, 'threads'> & {
        threads: (SimulatorThreadListRow & { timestamp: string })[];
    };
};

interface PreviewModel {
    navigation?: SimulatorPreviewNavigation;
    document: Record<string, unknown>;
    authoredDocument: Record<string, unknown>;
    authoredSelectedId: string | undefined;
    selectedId: string | undefined;
    readThreads: Set<string>;
    immediateMessageIds: readonly string[];
    session: ReturnType<typeof getInitialSessionState>;
}

/** Only this session copy changes during interaction; authoring remains immutable. */
export function useSimulatorPreviewSession(
    document: Record<string, unknown>,
    selectedId?: string,
    navigation?: SimulatorPreviewNavigation,
    initialActions: readonly SimulatorDispatchAction[] = [],
    options: Readonly<{ scriptedConversationTiming?: boolean }> = {},
) {
    const [model, setModel] = useState<PreviewModel>(() => ({
        document,
        authoredDocument: document,
        authoredSelectedId: selectedId,
        selectedId:
            selectedId ?? startingConversationId(document) ?? readConversations(document)[0]?.id,
        readThreads: new Set<string>(),
        immediateMessageIds: [],
        session: initialActions.reduce(
            (state, action) => simulatorSessionReducer(state, action),
            getInitialSessionState(
                simulatorDatasourceToPayload(
                    createSimulatorDatasource(conversationDevice(document, selectedId)),
                ),
            ),
        ),
    }));
    const requestInputs1 = [document, selectedId] as const;
    const [previousRequestInputs1, setPreviousRequestInputs1] = useState<typeof requestInputs1>();
    if (
        !previousRequestInputs1 ||
        requestInputs1.some((value, index) => !Object.is(value, previousRequestInputs1[index]))
    ) {
        setPreviousRequestInputs1(requestInputs1);
        setModel((previous) => {
            if (
                previous.authoredDocument === document &&
                previous.authoredSelectedId === selectedId
            )
                return previous;
            const conversations = readConversations(document);
            let requested = previous.selectedId;
            if (selectedId !== previous.authoredSelectedId) requested = selectedId;
            else if (
                startingConversationId(document) !==
                startingConversationId(previous.authoredDocument)
            )
                requested = startingConversationId(document);
            const nextId = conversations.some((item) => item.id === requested)
                ? requested
                : conversations[0]?.id;
            const payload = simulatorDatasourceToPayload(
                createSimulatorDatasource(conversationDevice(document, nextId)),
            );
            const changedEntry =
                JSON.stringify(conversationDevice(previous.authoredDocument).entry_point) !==
                JSON.stringify(conversationDevice(document).entry_point);
            return {
                ...previous,
                document,
                authoredDocument: document,
                immediateMessageIds:
                    previous.authoredDocument === document ? previous.immediateMessageIds : [],
                authoredSelectedId: selectedId,
                selectedId: nextId,
                session: changedEntry
                    ? getInitialSessionState(payload)
                    : { ...previous.session, payload },
            };
        });
    }
    const [draft, setDraft] = useState(emptyDraft);
    const requestInputs2 = [navigation] as const;
    const [previousRequestInputs2, setPreviousRequestInputs2] = useState<typeof requestInputs2>();
    if (
        !previousRequestInputs2 ||
        requestInputs2.some((value, index) => !Object.is(value, previousRequestInputs2[index]))
    ) {
        setPreviousRequestInputs2(requestInputs2);
        if (navigation) {
            setModel((previous) => {
                if (navigation.section === 'entry_point') {
                    const savedId = startingConversationId(previous.authoredDocument);
                    const selected = readConversations(previous.authoredDocument).find(
                        (item) => item.id === savedId,
                    );
                    const payload = simulatorDatasourceToPayload(
                        createSimulatorDatasource(
                            conversationDevice(previous.document, selected?.id),
                        ),
                    );
                    return {
                        ...previous,
                        navigation,
                        selectedId: selected?.id,
                        session: getInitialSessionState(payload),
                    };
                }
                return {
                    ...previous,
                    navigation,
                    session: navigateSimulatorPreview(
                        previous.session,
                        navigation.section,
                        navigation.itemId,
                    ),
                };
            });
            setDraft(emptyDraft());
        }
    }
    const projected = simulatorDatasourceToPayload(
        createSimulatorDatasource(conversationDevice(model.document, model.selectedId)),
    ) as PreviewProjection;
    const session =
        navigation && model.navigation !== navigation
            ? navigateSimulatorPreview(model.session, navigation.section, navigation.itemId)
            : model.session;
    const state = updateSimulatorPayload(session, {
        ...projected,
        phone: projected.phone,
        sms: {
            ...projected.sms,
            mode: options.scriptedConversationTiming ? SmsMode.Scenario : SmsMode.History,
            readOnly: false,
            thread: {
                ...projected.sms.thread,
                ...(model.selectedId && model.readThreads.has(model.selectedId)
                    ? { unread: false }
                    : {}),
            },
            threads: projected.sms.threads
                .map((row) => ({
                    ...row,
                    ...(model.readThreads.has(row.id) ? { unread: false } : {}),
                }))
                .sort(
                    (left, right) =>
                        (Date.parse(right.timestamp) || 0) - (Date.parse(left.timestamp) || 0),
                ),
        },
    });
    function dispatch(action: SimulatorDispatchAction) {
        const replyText =
            action.type === SimulatorDispatchActionType.SimulatorAction &&
            action.action.type === SimulatorActionType.SendReply
                ? action.action.replyText?.trim()
                : undefined;
        const replyId = replyText ? createSimulatorId() : undefined;
        if (
            (action.type === SimulatorDispatchActionType.NavLocal &&
                action.app === SimulatorApp.Messages &&
                action.screen === SimulatorMessagesScreenId.NewThread) ||
            (action.type === SimulatorDispatchActionType.SimulatorAction &&
                action.action.type === SimulatorActionType.OpenThread)
        )
            setDraft(emptyDraft());
        setModel((previous) => {
            const session = simulatorSessionReducer(previous.session, action);
            if (action.type !== SimulatorDispatchActionType.SimulatorAction)
                return { ...previous, session };
            if (action.action.type === SimulatorActionType.OpenThread) {
                const id = action.action.threadId;
                if (!readConversations(previous.document).some((item) => item.id === id))
                    return { ...previous, session };
                return {
                    ...previous,
                    session,
                    selectedId: id,
                    readThreads: new Set([...previous.readThreads, id]),
                };
            }
            if (action.action.type !== SimulatorActionType.SendReply || !replyText || !replyId)
                return { ...previous, session };
            const text = replyText;
            const conversations = readConversations(previous.document).map((item) =>
                item.id === previous.selectedId
                    ? {
                          ...item,
                          messages: [
                              ...item.messages,
                              {
                                  id: replyId,
                                  from: MessageSender.Me,
                                  text,
                                  timestamp: new Date().toISOString(),
                              },
                          ],
                      }
                    : item,
            );
            return {
                ...previous,
                session,
                document: writeConversations(previous.document, conversations),
                immediateMessageIds: [...previous.immediateMessageIds, replyId],
            };
        });
    }
    const messageCompose: MessageComposeOptions = {
        draft,
        onChange: setDraft,
        onSend: (message) => {
            if (!message.phoneNumber.trim() || !message.messageBody.trim()) return;
            const messageId = createSimulatorId();
            setModel((previous) => {
                const conversations = readConversations(previous.document);
                const existing = conversations.find(
                    (item) =>
                        recipientKey(item.contact_number) === recipientKey(message.phoneNumber),
                );
                const contact = state.payload.contacts?.find(
                    (item) => recipientKey(item.number ?? '') === recipientKey(message.phoneNumber),
                );
                const id = existing?.id ?? createSimulatorId();
                const next = {
                    ...(existing ?? {
                        id,
                        contact_name: contact?.displayName ?? '',
                        contact_number: message.phoneNumber.trim(),
                        last_at: '',
                        messages: [],
                    }),
                    messages: [
                        ...(existing?.messages ?? []),
                        {
                            id: messageId,
                            from: MessageSender.Me,
                            text: message.messageBody.trim(),
                            timestamp: new Date().toISOString(),
                        },
                    ],
                };
                return {
                    ...previous,
                    selectedId: id,
                    immediateMessageIds: [...previous.immediateMessageIds, messageId],
                    document: writeConversations(previous.document, [
                        ...conversations.filter((item) => item.id !== id),
                        next,
                    ]),
                };
            });
        },
        onAccepted: () => setDraft(emptyDraft()),
    };
    return {
        state,
        dispatch,
        messageCompose,
        selectedConversationId: model.selectedId,
        immediateMessageIds: model.immediateMessageIds,
    };
}
