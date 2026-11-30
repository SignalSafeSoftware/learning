import { expect, it } from 'vitest';
import {
    emailMessages,
    emailSnippet,
    updateEmailMessages,
} from '@signalsafe/simulator-editor-react/simulatorEmailContent';
import { simulatorPreviewData } from '../../src/simulators/preview/simulatorPreviewData.js';
import { createSimulatorPreviewStore } from '../../src/simulators/preview/simulatorPreviewStore.js';

it('joins legacy detail without losing body or identity, sorts by sent instant, and keeps updates/deletion synchronized', async () => {
    const email = {
        messages: [
            {
                id: 'old',
                subject: 'Old',
                from: 'one',
                folder_id: 'inbox',
                date_at: '2026-01-01T01:00:00Z',
            },
            {
                id: 'new',
                subject: '',
                from: 'two',
                folder_id: 'sent',
                date_at: '2026-01-01T02:30:00+01:00',
                body: 'New body',
            },
        ],
        detail: { id: 'old', subject: 'Old', from: 'one', body: 'Full old body' },
    };
    const before = JSON.stringify(email);
    const rows = emailMessages(email);
    expect(rows.map((row) => row.id)).toEqual(['new', 'old']);
    expect(rows[0]?.snippet).toBe('New body');
    const updated = updateEmailMessages(
        email,
        rows.map((row) => (row.id === 'old' ? { ...row, date_at: '2027-01-01T00:00:00Z' } : row)),
    );
    expect(updated).toMatchObject({
        messages: [{ id: 'old', body: 'Full old body' }, { id: 'new' }],
        detail: { id: 'old', date_at: '2027-01-01T00:00:00Z' },
    });
    const data = simulatorPreviewData({
        simulator_json: { entry_point: { app: 'email', screen: 'list' }, email: updated },
    });
    const store = createSimulatorPreviewStore(data, () => undefined);
    expect((await store.page('mail', {})).records.map((row) => row.id)).toEqual(['old', 'new']);
    expect((await store.get('mail', 'old'))?.createdAt).toBe('2027-01-01T00:00:00.000Z');
    expect((await store.get('mail', 'old'))?.body).toBe('Full old body');
    expect(
        updateEmailMessages(
            email,
            rows.filter((row) => row.id !== 'old'),
        ),
    ).not.toHaveProperty('detail');
    expect(JSON.stringify(email)).toBe(before);
});
it('uses normalized subject then body for snippets, capped at 40 Unicode characters', () => {
    expect(emailSnippet({ subject: ' Subject\nline ', body: 'Other content' })).toBe(
        'Subject line',
    );
    expect(emailSnippet({ subject: '  ', body: 'Body\n fallback' })).toBe('Body fallback');
    const result = emailSnippet({ body: '😀'.repeat(45) });
    expect(Array.from(result)).toHaveLength(40);
    expect(result.endsWith('…')).toBe(true);
});

it('keeps editor and preview recipients aligned while leaving missing sent dates unset', () => {
    const email = { messages: [{ id: 'legacy', subject: 'Alert', from: 'sender@example.test' }] };
    const rows = emailMessages(email);
    const preview = (messages: Record<string, unknown>[]) =>
        simulatorPreviewData({
            simulator_json: {
                entry_point: { app: 'email', screen: 'list' },
                email: updateEmailMessages(email, messages),
            },
        }).mail[0];
    expect(rows[0]?.to).toBe('learner@example.test');
    expect(rows[0]?.date_at).toBe('');
    expect(preview(rows)).toMatchObject({ to: rows[0]?.to, sentAt: null });
    const edited = rows.map((row) => ({
        ...row,
        to: 'updated@example.test',
        date_at: '2026-11-08T15:45:00Z',
    }));
    expect(preview(edited)).toMatchObject({
        to: 'updated@example.test',
        sentAt: '2026-11-08T15:45:00.000Z',
    });
    expect(preview(edited.map((row) => ({ ...row, to: '' })))).toMatchObject({ to: '' });
});
