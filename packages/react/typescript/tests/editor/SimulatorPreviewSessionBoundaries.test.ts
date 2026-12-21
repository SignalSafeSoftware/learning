import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { useSimulatorPreviewSession } from '../../src/simulators/preview/useSimulatorPreviewSession.js';
import type { SimulatorPreviewNavigation } from '../../src/simulators/preview/simulatorPreviewNavigation.js';
import {
    writeConversations,
    conversationDevice,
} from '../../src/simulators/preview/simulatorConversationsAdapter.js';
import { SimulatorDispatchActionType } from '@signalsafe/simulator-react/state/simulatorDispatchActions';
import { SimulatorActionType } from '@signalsafe/simulator-react/utils/telemetry/simulatorActionTaxonomy';
import { SimulatorApp } from '@signalsafe/simulator-core/simulatorApp';
import { SimulatorMessagesScreenId } from '@signalsafe/simulator-core/devicePayload';
import { SmsMode } from '@signalsafe/simulator-react/types/session';
afterEach(cleanup);
function fixture() {
    return writeConversations(
        {
            simulator_json: {
                entry_point: {
                    app: 'messages',
                    screen: 'thread_detail',
                    target: { kind: 'conversation', id: 'two' },
                },
                contacts: [{ id: 'known', display_name: 'Known contact', number: '+15550000003' }],
            },
        },
        [
            {
                id: 'one',
                contact_name: 'One',
                contact_number: '+15550000001',
                last_at: '2026-01-01T00:00:00Z',
                messages: [],
            },
            {
                id: 'two',
                contact_name: 'Two',
                contact_number: '+15550000002',
                last_at: '2026-01-02T00:00:00Z',
                messages: [],
            },
        ],
    );
}
it('sends only nonblank drafts, reuses normalized recipients, names known contacts and clears accepted drafts', () => {
    const document = fixture(),
        before = JSON.stringify(document);
    const { result } = renderHook(() => useSimulatorPreviewSession(document));
    act(() => {
        result.current.messageCompose.onChange({
            phoneNumber: ' +1 (555) 000-0001 ',
            messageBody: '  A reply  ',
        });
    });
    act(() => {
        void result.current.messageCompose.onSend?.(result.current.messageCompose.draft);
    });
    expect(result.current.selectedConversationId).toBe('one');
    expect(result.current.state.payload.sms?.thread.messages.at(-1)?.text).toBe('A reply');
    expect(result.current.immediateMessageIds).toHaveLength(1);
    act(() => {
        result.current.messageCompose.onAccepted?.();
    });
    expect(result.current.messageCompose.draft).toEqual({ phoneNumber: '', messageBody: '' });
    act(() => {
        void result.current.messageCompose.onSend?.({ phoneNumber: ' ', messageBody: 'x' });
        void result.current.messageCompose.onSend?.({ phoneNumber: '123', messageBody: ' ' });
    });
    expect(result.current.immediateMessageIds).toHaveLength(1);
    act(() => {
        void result.current.messageCompose.onSend?.({
            phoneNumber: '+15550000003',
            messageBody: 'Known',
        });
    });
    expect(result.current.state.payload.sms?.thread.sender_display_name).toBe('Known contact');
    act(() => {
        void result.current.messageCompose.onSend?.({
            phoneNumber: ' Service Desk ',
            messageBody: ' Non-numeric recipient ',
        });
    });
    expect(result.current.state.payload.sms?.thread.messages.at(-1)?.text).toBe(
        'Non-numeric recipient',
    );
    expect(JSON.stringify(document)).toBe(before);
});
it('resets draft state on composer navigation and only marks existing conversations as read', () => {
    const document = fixture();
    const { result } = renderHook(() => useSimulatorPreviewSession(document));
    act(() => result.current.messageCompose.onChange({ phoneNumber: '123', messageBody: 'Draft' }));
    act(() =>
        result.current.dispatch({
            type: SimulatorDispatchActionType.NavLocal,
            app: SimulatorApp.Messages,
            screen: SimulatorMessagesScreenId.NewThread,
        }),
    );
    expect(result.current.messageCompose.draft.messageBody).toBe('');
    act(() =>
        result.current.dispatch({
            type: SimulatorDispatchActionType.SimulatorAction,
            action: { type: SimulatorActionType.OpenThread, threadId: 'one' },
        }),
    );
    expect(result.current.selectedConversationId).toBe('one');
    expect(result.current.state.payload.sms?.thread.unread).toBe(false);
    act(() =>
        result.current.dispatch({
            type: SimulatorDispatchActionType.SimulatorAction,
            action: { type: SimulatorActionType.OpenThread, threadId: 'missing' },
        }),
    );
    expect(result.current.selectedConversationId).toBe('one');
    act(() =>
        result.current.dispatch({
            type: SimulatorDispatchActionType.SimulatorAction,
            action: { type: SimulatorActionType.SendReply, replyText: '  ' },
        }),
    );
    expect(result.current.immediateMessageIds).toEqual([]);
    act(() =>
        result.current.dispatch({
            type: SimulatorDispatchActionType.SimulatorAction,
            action: { type: SimulatorActionType.SendReply, replyText: '  Sent locally  ' },
        }),
    );
    expect(result.current.state.payload.sms?.thread.messages.at(-1)?.text).toBe('Sent locally');
    expect(result.current.immediateMessageIds).toHaveLength(1);
});
it('tracks explicit authoring selection and entry-point changes, resets navigation drafts and preserves supplied timing mode', () => {
    const first = fixture();
    type Props = {
        document: Record<string, unknown>;
        selected: string | undefined;
        navigation: SimulatorPreviewNavigation | undefined;
    };
    const initialProps: Props = { document: first, selected: undefined, navigation: undefined };
    const { result, rerender } = renderHook(
        ({ document, selected, navigation }: Props) =>
            useSimulatorPreviewSession(document, selected, navigation, [], {
                scriptedConversationTiming: true,
            }),
        { initialProps },
    );
    expect(result.current.selectedConversationId).toBe('two');
    expect(result.current.state.payload.sms?.mode).toBe(SmsMode.Scenario);
    rerender({ document: first, selected: 'one', navigation: undefined });
    expect(result.current.selectedConversationId).toBe('one');
    act(() => result.current.messageCompose.onChange({ phoneNumber: '123', messageBody: 'Draft' }));
    rerender({
        document: first,
        selected: 'one',
        navigation: { section: 'entry_point', revision: 1 },
    });
    expect(result.current.selectedConversationId).toBe('two');
    expect(result.current.messageCompose.draft.messageBody).toBe('');
    rerender({ document: first, selected: 'one', navigation: { section: 'home', revision: 2 } });
    expect(result.current.state.view.activeApp).toBe(SimulatorApp.Home);
    const changed = {
        ...first,
        simulator_json: {
            ...conversationDevice(first),
            entry_point: {
                app: 'messages',
                screen: 'thread_detail',
                target: { kind: 'conversation', id: 'one' },
            },
        },
    };
    rerender({
        document: { ...first, label: 'Changed metadata' },
        selected: 'one',
        navigation: undefined,
    });
    expect(result.current.selectedConversationId).toBe('two');
    rerender({ document: changed, selected: 'one', navigation: undefined });
    expect(result.current.selectedConversationId).toBe('one');
    rerender({ document: changed, selected: 'missing', navigation: undefined });
    expect(result.current.selectedConversationId).toBe('one');
});
it('creates a new conversation without an existing message library or contact list', () => {
    const document = { simulator_json: { entry_point: { app: 'home', screen: 'home' } } };
    const { result } = renderHook(() => useSimulatorPreviewSession(document));
    expect(result.current.state.payload.sms?.thread.messages).toEqual([]);
    act(() => {
        void result.current.messageCompose.onSend?.({
            phoneNumber: '5551234',
            messageBody: 'First message',
        });
    });
    expect(result.current.state.payload.sms?.thread.messages.at(-1)?.text).toBe('First message');
});
