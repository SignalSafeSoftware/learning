import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { useSimulatorPreviewSession } from '../../src/simulators/preview/useSimulatorPreviewSession.js';
import { createSimulatorDatasource } from '@signalsafe/simulator-react/datasource/datasource';
import { SmsMode } from '@signalsafe/simulator-react/types/session';

afterEach(cleanup);
it('ignores authored display mode in favor of the explicit timing option and normalizes missing timestamps', () => {
    const document = {
        simulator_json: {
            entry_point: { app: 'messages', screen: 'threads' },
            messages: {
                mode: 'history',
                threads: [{ id: 'one' }, { id: 'two', last_at: '' }],
            },
            contacts: [{ id: 'unnumbered', display_name: 'Unnumbered contact' }],
        },
    };
    const before = JSON.stringify(document);
    const { result, rerender } = renderHook(
        ({ timed }) =>
            useSimulatorPreviewSession(document, undefined, undefined, [], {
                scriptedConversationTiming: timed,
            }),
        { initialProps: { timed: true } },
    );
    expect(result.current.state.payload.sms?.mode).toBe(SmsMode.Scenario);
    expect(result.current.state.payload.sms?.threads?.map((row) => row.timestamp)).toEqual([
        '',
        '',
    ]);
    rerender({ timed: false });
    expect(result.current.state.payload.sms?.mode).toBe(SmsMode.History);
    act(() => {
        void result.current.messageCompose.onSend?.({
            phoneNumber: '2025550123',
            messageBody: 'Message',
        });
    });
    expect(result.current.state.payload.sms?.thread.sender_display_name).toBe('');
    expect(JSON.stringify(document)).toBe(before);
});
it('retains explicit null and malformed device rejection before narrowing the private projection', () => {
    for (const field of ['phone', 'messages']) {
        expect(() =>
            createSimulatorDatasource({
                entry_point: { app: 'home', screen: 'home' },
                [field]: null,
            }),
        ).toThrow();
    }
    expect(() => createSimulatorDatasource({})).toThrow();
    for (const contact of [
        { id: '', display_name: 'Unidentified' },
        { display_name: 'Missing ID' },
    ])
        expect(() =>
            createSimulatorDatasource({
                entry_point: { app: 'phone', screen: 'contacts' },
                contacts: [contact],
            }),
        ).toThrow();
});
