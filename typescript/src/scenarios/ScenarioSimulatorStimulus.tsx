import { SimulatorCallType, unifyPhoneCalls } from '@signalsafe/simulator-core/phoneCalls';
import { useLayoutEffect, useMemo, useState } from 'react';
import { SimulatorApp } from '@signalsafe/simulator-core/simulatorApp';
import {
    SimulatorEmailScreenId,
    SimulatorMessagesScreenId,
    SimulatorPhoneScreenId,
} from '@signalsafe/simulator-core/devicePayload';
import { validateDeviceJson } from '@signalsafe/simulator-core/validateDeviceJson';
import SimulatorDeviceShell from '../simulators/SimulatorDeviceShell.js';

/** Scenario choices remain the response controls, as in the existing stimulus presentation. */
export function ScenarioSimulatorStimulus({ value }: Readonly<{ value: unknown }>) {
    const [element, setElement] = useState<HTMLDivElement | null>(null);
    const payload = useMemo(() => {
        validateDeviceJson(value);
        return value;
    }, [value]);
    const [visibleMessageCount, setVisibleMessageCount] = useState(0);
    useLayoutEffect(() => {
        if (!element) return;
        element.inert = true;
        // Follow the package's rendered timeline rather than exposing delayed messages early.
        const synchronize = () =>
            setVisibleMessageCount(element.querySelectorAll('li[data-message-direction]').length);
        synchronize();
        const observer = new MutationObserver(synchronize);
        observer.observe(element, { subtree: true, childList: true, characterData: true });
        return () => observer.disconnect();
    }, [element, payload]);
    const entry = payload.entry_point;
    const thread =
        entry?.app === SimulatorApp.Messages &&
        entry.screen === SimulatorMessagesScreenId.ThreadDetail
            ? payload.messages?.thread_detail
            : undefined;
    const calls = payload.phone ? unifyPhoneCalls(payload.phone) : [];
    const call =
        entry?.app === SimulatorApp.Phone && entry.screen === SimulatorPhoneScreenId.IncomingCall
            ? calls.find(
                  (call) =>
                      call.type === SimulatorCallType.Incoming ||
                      call.type === SimulatorCallType.Calling,
              )
            : undefined;
    const voicemail =
        entry?.app === SimulatorApp.Phone && entry.screen === SimulatorPhoneScreenId.Voicemail
            ? calls.find((call) => call.type === SimulatorCallType.Voicemail)
            : undefined;
    const email =
        entry?.app === SimulatorApp.Email && entry.screen === SimulatorEmailScreenId.Detail
            ? payload.email?.detail
            : undefined;
    return (
        <>
            <section className="visually-hidden" aria-label="Scenario stimulus transcript">
                {thread && (
                    <>
                        <p>{thread.sender_display_name}</p>
                        <p>{thread.sender_number}</p>
                        {thread.messages.slice(0, visibleMessageCount).map((message, index) => (
                            <p key={message.id ?? index}>
                                {message.from === 'me' ? 'You: ' : ''}
                                {message.text}
                                {message.attachment && ` Attachment: ${message.attachment.label}`}
                            </p>
                        ))}
                    </>
                )}
                {call && (
                    <p>
                        {call.name} {call.number} {call.transcript}
                    </p>
                )}
                {voicemail && (
                    <p>
                        {voicemail.name} {voicemail.number} {voicemail.timestamp}{' '}
                        {voicemail.transcript}
                    </p>
                )}
                {email && (
                    <>
                        <p>
                            {email.from_display_name} {email.from_addr ?? email.from}
                        </p>
                        <p>{email.subject}</p>
                        <p>{email.body}</p>
                    </>
                )}
            </section>
            <div className="simulator-root simulator-host-device mb-3" ref={setElement}>
                <SimulatorDeviceShell
                    key={JSON.stringify(payload)}
                    value={payload}
                    developerTools={{ enabled: false }}
                />
            </div>
        </>
    );
}
