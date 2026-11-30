import { contentObject } from '@signalsafe/simulator-editor-react/SimulatorContentFields';
import {
    readSimulatorConversation,
    writeSimulatorConversation,
    type AuthoredConversation,
} from '@signalsafe/simulator-editor-react/simulatorConversationAdapter';

import { parseConversations } from '@signalsafe/simulator-editor-react/parseConversations';
const AUTHORING_KEY = 'simulator_conversations';
export function readConversations(document: Record<string, unknown>): AuthoredConversation[] {
    const metadata = contentObject(document.content_json) ? document.content_json : {};
    if (Object.hasOwn(metadata, AUTHORING_KEY)) return parseConversations(metadata[AUTHORING_KEY]);
    const device = contentObject(document.simulator_json) ? document.simulator_json : {};
    const sms = contentObject(device.messages) ? device.messages : {};
    const detail = contentObject(sms.thread_detail) ? sms.thread_detail : {};
    const rows: unknown[] = Array.isArray(sms.threads) ? sms.threads : [];
    const current = readSimulatorConversation(sms);
    let detailId = 'conversation-1';
    if (typeof detail.id === 'string' && detail.id) detailId = detail.id;
    else if (rows.length === 1 && contentObject(rows[0]) && typeof rows[0].id === 'string')
        detailId = rows[0].id;
    const result = rows.flatMap((row) => {
        if (!contentObject(row) || typeof row.id !== 'string') return [];
        return [
            {
                id: row.id,
                ...(row.id === detailId
                    ? current
                    : {
                          contact_name:
                              typeof row.contact_name === 'string' ? row.contact_name : '',
                          contact_number:
                              typeof row.contact_number === 'string' ? row.contact_number : '',
                          last_at: typeof row.last_at === 'string' ? row.last_at : '',
                          messages: [],
                      }),
            },
        ];
    });
    if (Array.isArray(detail.messages) && !result.some((item) => item.id === detailId))
        result.unshift({ id: detailId, ...current });
    return result;
}
/** Read the stable conversation selected by the saved starting position. */
export function startingConversationId(document: unknown): string | undefined {
    if (!contentObject(document) || !contentObject(document.simulator_json)) return undefined;
    const entry = document.simulator_json.entry_point;
    if (!contentObject(entry) || !contentObject(entry.target)) return undefined;
    return entry.target.kind === 'conversation' && typeof entry.target.id === 'string'
        ? entry.target.id
        : undefined;
}
/** Generate the existing simulator payload for whichever conversation the host opens. */
export function conversationDevice(
    document: unknown,
    selectedId?: string,
): Record<string, unknown> {
    if (!contentObject(document)) throw new Error('Enter a simulator content object.');
    const device = contentObject(document.simulator_json) ? document.simulator_json : {};
    const metadata = contentObject(document.content_json) ? document.content_json : {};
    if (!contentObject(device.messages) && !Object.hasOwn(metadata, AUTHORING_KEY)) return device;
    const conversations = readConversations(document);
    const sms = contentObject(device.messages) ? device.messages : {};
    const selected =
        conversations.find(
            (item) => item.id === (selectedId ?? startingConversationId(document)),
        ) ?? conversations[0];
    if (!selected)
        return { ...device, messages: { ...sms, threads: [], thread_detail: { messages: [] } } };
    const rows: unknown[] = Array.isArray(sms.threads) ? sms.threads : [];
    const originalDetail = contentObject(sms.thread_detail) ? sms.thread_detail : {};
    const threads = conversations.map((conversation) => {
        const previous = rows.find((row) => contentObject(row) && row.id === conversation.id);
        const { id, ...fields } = conversation;
        const generated = writeSimulatorConversation(
            { threads: previous ? [previous] : [], thread_detail: { id } },
            fields,
        );
        return Array.isArray(generated.threads) ? generated.threads[0] : undefined;
    });
    const { id, ...fields } = selected;
    return {
        ...device,
        messages: {
            ...sms,
            ...writeSimulatorConversation(
                { thread_detail: originalDetail.id === id ? originalDetail : { id }, threads },
                fields,
            ),
            threads,
        },
    };
}
export function writeConversations(
    document: Record<string, unknown>,
    value: unknown,
): Record<string, unknown> {
    const conversations = parseConversations(value);
    const content = contentObject(document.content_json) ? document.content_json : {};
    const next = { ...document, content_json: { ...content, [AUTHORING_KEY]: conversations } };
    return { ...next, simulator_json: conversationDevice(next) };
}
