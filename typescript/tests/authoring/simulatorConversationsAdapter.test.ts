import { expect, it } from 'vitest';
import {
    readConversations,
    writeConversations,
    conversationDevice,
} from '../../src/simulators/preview/simulatorConversationsAdapter.js';
import {
    prepareTemplatePublication,
    newTemplateDraft,
} from '../../src/simulators/templateDraft.js';
import { templateBody } from './staffTemplateFixture.js';

it('retains multiple conversations through save/reopen and generates the selected detail', () => {
    const document = {
        content_json: { sender_display: 'preserved' },
        simulator_json: {
            device: { main_menu_items: [{ id: 'home', app: 'home', label: 'Home' }] },
        },
    };
    const first = {
        id: 'one',
        contact_name: 'Amazon',
        contact_number: '111',
        last_at: '2:30 PM',
        messages: [{ from: 'them', text: 'First conversation', timestamp: '2:30 PM' }],
    };
    const second = {
        id: 'two',
        contact_name: 'Bank',
        contact_number: '222',
        last_at: '3:00 PM',
        messages: [{ from: 'them', text: 'Second conversation', timestamp: '3:00 PM' }],
    };
    const stored = writeConversations(document, [first, second]);
    const reopened = JSON.parse(JSON.stringify(stored));
    expect(readConversations(reopened)).toEqual([first, second]);
    expect(reopened.content_json.sender_display).toBe('preserved');
    expect(conversationDevice(reopened, 'two')).toMatchObject({
        messages: {
            threads: [
                { id: 'one', snippet: 'First conversation' },
                { id: 'two', snippet: 'Second conversation' },
            ],
            thread_detail: { id: 'two', sender_display_name: 'Bank', messages: second.messages },
        },
    });
    expect(conversationDevice(reopened, 'one')).toMatchObject({
        messages: { thread_detail: { id: 'one', messages: first.messages } },
    });
    expect(readConversations(writeConversations(stored, [second]))).toEqual([second]);
});
it('retains authoring conversations in the existing publication content field', () => {
    const body = templateBody();
    const original = newTemplateDraft(body.device_contract);
    const document = JSON.parse(original.content_json_text);
    document.key = 'two-conversations';
    const authored = writeConversations(document, [
        {
            id: 'one',
            contact_name: 'One',
            contact_number: '111',
            last_at: '',
            messages: [{ from: 'them', text: 'One', timestamp: '2026-11-09T12:00:00Z' }],
        },
        {
            id: 'two',
            contact_name: 'Two',
            contact_number: '222',
            last_at: '',
            messages: [{ from: 'them', text: 'Two', timestamp: '2026-11-09T13:00:00Z' }],
        },
    ]);
    const published = prepareTemplatePublication({
        ...original,
        name: 'Two conversations',
        content_json_text: JSON.stringify(authored),
    });
    expect(published.content_json.simulator_conversations).toHaveLength(2);
    expect(published.simulator_json).toMatchObject({
        messages: { threads: [{ id: 'one' }, { id: 'two' }] },
    });
});
it('rejects duplicate conversation IDs instead of silently merging messages', () => {
    const entry = {
        id: 'same',
        contact_name: 'Name',
        contact_number: '',
        last_at: '',
        messages: [],
    };
    expect(() => writeConversations({}, [entry, entry])).toThrow('unique id');
});

it('requires every conversation to contain dated messages for publication', () => {
    const body = templateBody();
    const base = newTemplateDraft(body.device_contract);
    for (const messages of [
        [],
        [{ from: 'them', text: 'Undated' }],
        [{ from: 'them', text: 'Time only', timestamp: '2:30 PM' }],
    ]) {
        const content = writeConversations(body, [
            { id: 'one', contact_name: 'One', contact_number: '111', last_at: '', messages },
        ]);
        expect(() =>
            prepareTemplatePublication({
                ...base,
                name: 'Dates',
                content_json_text: JSON.stringify(content),
            }),
        ).toThrow(/date and time/);
    }
});
