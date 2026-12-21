// @vitest-environment node
import { expect, it } from 'vitest';
import {
    migrateDeviceEmailLinks,
    migrateTemplateEmailLinks,
} from '../../src/simulators/preview/simulatorEmailBody.js';
import {
    readAuthoredContacts,
    readContactDetails,
    writeAuthoredContacts,
} from '../../src/simulators/preview/authoredContacts.js';
import {
    readConversations,
    startingConversationId,
    conversationDevice,
    writeConversations,
} from '../../src/simulators/preview/simulatorConversationsAdapter.js';

it('migrates legacy email links consistently across the template and its variants without mutating unrelated drafts', () => {
    const original = {
        email: {
            messages: [
                {
                    id: 'mail',
                    folder_id: 'inbox',
                    from: 'sender@example.test',
                    subject: 'Subject',
                    body: 'Body',
                    links: [{ text: 'Open page', href: 'https://example.test/page' }],
                },
            ],
        },
    };
    const unchanged = { phone: {} };
    expect(migrateDeviceEmailLinks(unchanged)).toBe(unchanged);
    const source = {
        name: 'Template',
        simulator_json: original,
        variants: [
            null,
            'incomplete',
            { id: 'unrelated' },
            { id: 'variant', simulator_json: original },
        ],
    };
    const before = JSON.stringify(source);
    const migrated = migrateTemplateEmailLinks(source);
    expect(JSON.stringify(migrated)).toContain('https://example.test/page');
    expect(JSON.stringify(migrated)).not.toContain('"links"');
    expect(JSON.stringify(source)).toBe(before);
    expect(migrateTemplateEmailLinks({ simulator_json: null, variants: 'unfinished' })).toEqual({
        simulator_json: null,
        variants: 'unfinished',
    });
    expect(migrateDeviceEmailLinks({ email: null })).toEqual({ email: null });
});
it('validates unknown contact metadata at its boundary and preserves valid rows while dropping non-object legacy rows', () => {
    for (const value of [null, [], 42])
        expect(() => readContactDetails(value)).toThrow('Enter a template object');
    expect(() => readContactDetails({ content_json: { simulator_contact_details: null } })).toThrow(
        'keyed by contact id',
    );
    expect(readContactDetails({ content_json: [] })).toEqual({});
    expect(readAuthoredContacts({ simulator_json: null })).toEqual([]);
    const rows = readAuthoredContacts({
        simulator_json: {
            contacts: [
                null,
                'unfinished',
                { id: 42, display_name: 'Unknown identity' },
                { id: 'valid', display_name: 'Valid Contact', number: '123' },
            ],
        },
    });
    expect(rows).toHaveLength(2);
    expect(rows[1]).toMatchObject({ id: 'valid', display_name: 'Valid Contact' });
    for (const value of [null, {}, [null], [{ id: 42 }]])
        expect(() => writeAuthoredContacts({}, value)).toThrow('stable ids');
    expect(writeAuthoredContacts({ simulator_json: null, content_json: [] }, [])).toEqual({
        simulator_json: { contacts: [] },
        content_json: { simulator_contact_details: {} },
    });
});
it('reads legacy conversation identities and incomplete summaries without silently choosing a different detailed thread', () => {
    expect(readConversations({})).toEqual([]);
    const single = readConversations({
        simulator_json: {
            messages: { threads: [{ id: 'single' }], thread_detail: { messages: [] } },
        },
    });
    expect(single.map((item) => item.id)).toEqual(['single']);
    const rows = readConversations({
        simulator_json: {
            messages: {
                threads: [
                    null,
                    { id: 42 },
                    { id: 'legacy', contact_name: 42, contact_number: false, last_at: null },
                    { id: 'other', contact_name: 'Other', contact_number: '2', last_at: 'later' },
                ],
                thread_detail: { messages: [] },
            },
        },
    });
    expect(rows.map((item) => item.id)).toEqual(['conversation-1', 'legacy', 'other']);
    expect(rows[1]).toMatchObject({
        contact_name: '',
        contact_number: '',
        last_at: '',
        messages: [],
    });
    const detail = readConversations({
        simulator_json: {
            messages: {
                threads: [{ id: 'summary' }],
                thread_detail: { id: 'detail', sender_display_name: 'Detailed', messages: [] },
            },
        },
    });
    expect(detail.map((item) => item.id)).toEqual(['detail', 'summary']);
    const metadata = {};
    Object.setPrototypeOf(metadata, { simulator_conversations: 'not an own library' });
    expect(readConversations({ content_json: metadata })).toEqual([]);
});
it('honors exact authored conversation selection, keeps stable IDs through writes and clears an empty authored library', () => {
    const conversations = [
        { id: 'one', contact_name: 'One', contact_number: '1', last_at: '', messages: [] },
        { id: 'two', contact_name: 'Two', contact_number: '2', last_at: '', messages: [] },
    ];
    const source = {
        other: 'retained',
        content_json: { retained: true },
        simulator_json: {
            entry_point: {
                app: 'messages',
                screen: 'thread_detail',
                target: { kind: 'conversation', id: 'two' },
            },
            messages: {
                threads: [{ id: 'one', snippet: 'Legacy' }, { id: 'two' }],
                thread_detail: { id: 'two', messages: [], custom: 'retained' },
            },
        },
    };
    const fresh = writeConversations({}, conversations);
    expect(conversationDevice(fresh)).toMatchObject({
        messages: { threads: [{ id: 'one' }, { id: 'two' }], thread_detail: { id: 'one' } },
    });
    const written = writeConversations(source, conversations);
    expect(readConversations(written).map((item) => item.id)).toEqual(['one', 'two']);
    expect(startingConversationId(written)).toBe('two');
    expect(conversationDevice(written)).toMatchObject({
        messages: { thread_detail: { id: 'two' } },
    });
    expect(conversationDevice(written, 'one')).toMatchObject({
        messages: { thread_detail: { id: 'one' } },
    });
    expect(conversationDevice(written, 'missing')).toMatchObject({
        messages: { thread_detail: { id: 'one' } },
    });
    expect(conversationDevice({ content_json: { simulator_conversations: [] } })).toEqual({
        messages: { threads: [], thread_detail: { messages: [] } },
    });
    const plain = { phone: {} };
    expect(conversationDevice({ simulator_json: plain })).toBe(plain);
    expect(() => conversationDevice(null)).toThrow('simulator content object');
    expect(writeConversations({ content_json: null, simulator_json: [] }, [])).toEqual({
        content_json: { simulator_conversations: [] },
        simulator_json: { messages: { threads: [], thread_detail: { messages: [] } } },
    });
    expect(source.content_json).toEqual({ retained: true });
});
it.each([
    null,
    {},
    { simulator_json: null },
    { simulator_json: { entry_point: null } },
    { simulator_json: { entry_point: { target: null } } },
    { simulator_json: { entry_point: { target: { kind: 'email', id: 'mail' } } } },
    { simulator_json: { entry_point: { target: { kind: 'conversation', id: 42 } } } },
])('does not invent a starting conversation from an incomplete saved entry point: %j', (value) => {
    expect(startingConversationId(value)).toBeUndefined();
});
