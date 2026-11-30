import type { SimulatorEventKind } from '@signalsafe/simulator-react/types/simulatorEvents';

/** Backend SimulationEvent.Kind; map normalized interaction kinds to API kind. Unmapped kinds are not persisted. */
const INTERACTION_KIND_TO_API = {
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
} as const satisfies Readonly<Record<SimulatorEventKind, string | null>>;

export function simulatorInteractionKind(kind: SimulatorEventKind) {
    return INTERACTION_KIND_TO_API[kind];
}
