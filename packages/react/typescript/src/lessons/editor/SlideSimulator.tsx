import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
import { SimulatorPreviewDevice } from '../../simulators/preview/SimulatorPreviewDevice.js';
import { useSimulatorPreviewSession } from '../../simulators/preview/useSimulatorPreviewSession.js';
import { createSimulatorPreviewStore } from '../../simulators/preview/simulatorPreviewStore.js';
import { simulatorPreviewData } from '../../simulators/preview/simulatorPreviewData.js';
import { readContactDetails } from '../../simulators/preview/authoredContacts.js';
import type {
    JsonObjectInput,
    SlideTimelineEvent,
} from '@signalsafe/learning-core/content/lessonContracts/types';
import {
    SimulatorHomeScreenId,
    type SimulatorDevicePayload,
    type SimulatorEntryPoint,
} from '@signalsafe/simulator-core/devicePayload';
import { SimulatorApp } from '@signalsafe/simulator-core/simulatorApp';
import {
    SimulatorDispatchActionType,
    type SimulatorDispatchAction,
} from '@signalsafe/simulator-react/state/simulatorDispatchActions';
import { SimulatorActionType } from '@signalsafe/simulator-react/utils/telemetry/simulatorActionTaxonomy';
import { resolveLessonSimulatorDestination } from './LessonSimulatorNavigation.js';

const EMPTY_CONTENT: JsonObjectInput = {};

function navigationActions(destination: SimulatorEntryPoint): SimulatorDispatchAction[] {
    const result: SimulatorDispatchAction[] = [
        { type: SimulatorDispatchActionType.BackToPrimary },
        { type: SimulatorDispatchActionType.SwitchApp, app: destination.app },
        {
            type: SimulatorDispatchActionType.NavLocal,
            app: destination.app,
            screen: destination.screen,
        },
    ];
    const target = destination.target;
    if (target?.kind === 'conversation')
        result.push({
            type: SimulatorDispatchActionType.SimulatorAction,
            action: { type: SimulatorActionType.OpenThread, threadId: target.id },
        });
    else if (target?.kind === 'email')
        result.push({ type: SimulatorDispatchActionType.SelectEmail, messageId: target.id });
    else if (target?.kind === 'call')
        result.push({ type: SimulatorDispatchActionType.SelectCallHistory, entryId: target.id });
    return result;
}

function navigationSection(destination: SimulatorEntryPoint): string {
    const target = destination.target;
    if (target?.kind === 'vault-entry' || target?.kind === 'vault-folder') return 'home.vault';
    if (target?.kind === 'photo') return 'home.photos';
    return destination.app === SimulatorApp.Home &&
        destination.screen === SimulatorHomeScreenId.Settings
        ? 'settings'
        : destination.app;
}

export function SlideSimulator({
    device,
    content,
    events,
    revision,
    timeMs = 0,
    onInteract,
}: Readonly<{
    device: SimulatorDevicePayload;
    content?: JsonObjectInput | null;
    events: readonly SlideTimelineEvent[];
    revision: number;
    timeMs?: number;
    onInteract: () => void;
}>) {
    // A seek/restart rebuilds from the authored source. Forward events keep the live data store.
    const sessionKey = useMemo(
        () => JSON.stringify([device, content, revision]),
        [device, content, revision],
    );
    const signature = JSON.stringify(events);
    const [schedule, setSchedule] = useState(() => ({
        sessionKey,
        signature,
        history: events.map((event) => JSON.stringify(event)),
        epoch: 0,
    }));
    let epoch = schedule.epoch;
    if (schedule.sessionKey !== sessionKey || schedule.signature !== signature) {
        const history = events.map((event) => JSON.stringify(event));
        const append =
            schedule.sessionKey === sessionKey &&
            schedule.history.every((event, index) => event === history[index]);
        epoch = append ? schedule.epoch : schedule.epoch + 1;
        // React restarts this component before committing, so edits/removals cannot expose old DOM.
        setSchedule({ sessionKey, signature, history, epoch });
    }
    const reconstructionKey = `${sessionKey}:${epoch}`;
    const readinessKey = reconstructionKey + signature;
    const [readyKey, setReadyKey] = useState<string>();
    return (
        <div
            className="lesson-slide-device"
            data-lesson-navigation-ready={readyKey === readinessKey ? 'true' : 'false'}
            onPointerDownCapture={onInteract}
            onKeyDownCapture={onInteract}
        >
            <SavedSimulatorSession
                key={reconstructionKey}
                device={device}
                content={content ?? EMPTY_CONTENT}
                events={events}
                timeMs={timeMs}
                readinessKey={readinessKey}
                onReady={setReadyKey}
            />
        </div>
    );
}

/** The same package composition and data adapters used by the simulator editor. */
function SavedSimulatorSession({
    device,
    content,
    events,
    timeMs,
    readinessKey,
    onReady,
}: Readonly<{
    device: SimulatorDevicePayload;
    content: JsonObjectInput;
    events: readonly SlideTimelineEvent[];
    timeMs: number;
    readinessKey: string;
    onReady: (key: string) => void;
}>) {
    const document = useMemo(
        () => ({ simulator_json: device, content_json: content }),
        [device, content],
    );
    const [initial] = useState(() => {
        const destinations = events.flatMap((event) => {
            if (event.command !== 'navigate') return [];
            const resolved = resolveLessonSimulatorDestination(device, content, event.destination);
            const destination = resolved.ok ? resolved.destination : undefined;
            return destination ? [destination] : [];
        });
        return {
            actions: destinations.flatMap(navigationActions),
            conversationId: destinations.reduce<string | undefined>(
                (id, destination) =>
                    destination.target?.kind === 'conversation' ? destination.target.id : id,
                undefined,
            ),
            destination: destinations.at(-1),
        };
    });
    const { state, dispatch, messageCompose, selectedConversationId, immediateMessageIds } =
        useSimulatorPreviewSession(document, initial.conversationId, undefined, initial.actions, {
            scriptedConversationTiming: true,
        });
    // Authored entry times survive seeking/reconstruction; manual entries use paused lesson time.
    const navigations = events.flatMap((event) => {
        if (event.command !== 'navigate') return [];
        const resolved = resolveLessonSimulatorDestination(device, content, event.destination);
        const destination = resolved.ok ? resolved.destination : undefined;
        return destination ? [{ id: event.id, atMs: event.atMs, destination }] : [];
    });
    const navigationSignature = JSON.stringify(navigations);
    const [manualEntry, setManualEntry] = useState<{
        conversationId: string;
        atMs: number;
        navigationSignature: string;
    }>();
    const dispatchInteraction = (action: SimulatorDispatchAction) => {
        if (
            action.type === SimulatorDispatchActionType.SimulatorAction &&
            action.action.type === SimulatorActionType.OpenThread
        )
            setManualEntry({
                conversationId: action.action.threadId,
                atMs: timeMs,
                navigationSignature,
            });
        dispatch(action);
    };
    let authoredOriginMs = 0;
    for (const { destination, atMs } of navigations)
        if (
            destination.target?.kind === 'conversation' &&
            destination.target.id === selectedConversationId
        )
            authoredOriginMs = atMs;
    const originMs =
        manualEntry !== undefined &&
        manualEntry.conversationId === selectedConversationId &&
        manualEntry.navigationSignature === navigationSignature
            ? manualEntry.atMs
            : authoredOriginMs;
    const scriptedConversationClock = {
        conversationId: selectedConversationId ?? '',
        elapsedMs: timeMs - originMs,
        immediateMessageIds,
    };
    const [, refresh] = useReducer((value: number) => value + 1, 0);
    const [store] = useState(() =>
        createSimulatorPreviewStore(simulatorPreviewData(document), refresh),
    );
    const [route, setRoute] = useState(() => ({ destination: initial.destination, revision: 0 }));
    const signature = JSON.stringify(events);
    const applied = useRef(events.map((event) => JSON.stringify(event)));
    const [appliedSignature, setAppliedSignature] = useState(signature);
    useEffect(() => {
        const next = events.map((event) => JSON.stringify(event));
        // The owning parent remounts this private session before any non-prefix edit commits.
        const pending = events.slice(applied.current.length);
        applied.current = next;
        for (const event of pending) {
            if (event.command !== 'navigate') continue;
            const resolved = resolveLessonSimulatorDestination(device, content, event.destination);
            const destination = resolved.ok ? resolved.destination : undefined;
            if (!destination) continue;
            for (const action of navigationActions(destination)) dispatch(action);
            setRoute((previous) => ({ destination, revision: previous.revision + 1 }));
        }
        setAppliedSignature(signature);
    }, [signature, events, device, content, dispatch]);
    useLayoutEffect(() => {
        if (appliedSignature === signature) onReady(readinessKey);
    }, [appliedSignature, signature, readinessKey, onReady]);
    const destination = route.destination;
    // Runtime navigation must not overwrite the authored starting position or saved source.
    const runtimeState = destination
        ? { ...state, payload: { ...state.payload, entryPoint: destination } }
        : state;
    const section = destination ? navigationSection(destination) : undefined;
    return (
        <SimulatorPreviewDevice
            document={document}
            {...(selectedConversationId === undefined
                ? {}
                : { conversationId: selectedConversationId })}
            {...(state.view.email.selectedMessageId == null
                ? {}
                : { selectedEmailId: state.view.email.selectedMessageId })}
            {...(destination ? { navigationKey: route.revision } : {})}
            {...(section === undefined ? {} : { navigationSection: section })}
            state={runtimeState}
            dispatch={dispatchInteraction}
            scriptedConversationClock={scriptedConversationClock}
            store={store}
            contactDetails={readContactDetails(document)}
            messageCompose={messageCompose}
        />
    );
}
