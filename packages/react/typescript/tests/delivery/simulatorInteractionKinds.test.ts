// @vitest-environment node
import { expect, it } from 'vitest';
import { simulatorInteractionKind } from '../../src/delivery/simulatorInteractionKinds.js';
import type { SimulatorEventKind } from '@signalsafe/simulator-react/types/simulatorEvents';
const expected = {
    app_opened: 'open',
    screen_viewed: 'shown',
    thread_opened: 'open_thread',
    email_opened: 'open_message',
    contact_opened: 'open',
    search_performed: 'search',
    link_clicked: 'click',
    attachment_opened: 'attachment_opened',
    attachment_downloaded: 'attachment_downloaded',
    call_answered: 'answer',
    call_ignored: 'ignore',
    dial_started: 'dial',
    form_submitted: 'submit',
    message_sent: 'submit',
    button_clicked: 'click',
    report_clicked: 'report',
    page_viewed: 'shown',
    voicemail_opened: 'open',
    download_clicked: 'click',
    directory_entry_viewed: 'shown',
    store_opened: null,
    settings_opened: null,
    check_contact_clicked: null,
} satisfies Record<SimulatorEventKind, string | null>;
it('maps the complete shared interaction vocabulary and omits presentation-only actions', () => {
    for (const [kind, value] of Object.entries(expected))
        expect(Reflect.apply(simulatorInteractionKind, undefined, [kind])).toBe(value);
});
