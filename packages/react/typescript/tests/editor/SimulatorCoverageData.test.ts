// @vitest-environment node
import { expect, it, vi } from 'vitest';
import {
    emptySimulatorStore,
    type Photo,
    type Secret,
} from '@signalsafe/simulator-core/apps/contracts';
import { newMail } from '@signalsafe/simulator-core/apps/mail';
import { createSimulatorPreviewStore } from '../../src/simulators/preview/simulatorPreviewStore.js';
import { simulatorPreviewData } from '../../src/simulators/preview/simulatorPreviewData.js';

const stamp = '2026-01-01T00:00:00Z';
function photo(id: string): Photo {
    const metadata = {
        capturedAt: stamp,
        timeZone: '',
        latitude: null,
        longitude: null,
    };
    return {
        id,
        title: id,
        caption: '',
        asset: {
            name: 'x.png',
            mime: 'image/png',
            data: 'data:image/png;base64,AAAA',
        },
        metadata,
        original: metadata,
        createdAt: stamp,
        updatedAt: stamp,
    };
}
function secret(id: string): Secret {
    return {
        id,
        title: id,
        type: 'note',
        folder: 'Notes',
        username: '',
        value: '',
        site: '',
        notes: '',
        createdAt: stamp,
        updatedAt: stamp,
    };
}
it('supports preview secrets/photos without optional mutation callbacks and preserves mail ordering', async () => {
    const initial = emptySimulatorStore();
    initial.mail = [
        { ...newMail(initial.identity), id: 'old', createdAt: stamp },
        {
            ...newMail(initial.identity),
            id: 'new',
            createdAt: '2026-02-01T00:00:00Z',
        },
    ];
    const changed = vi.fn();
    const store = createSimulatorPreviewStore(initial, changed);
    await store.put('secrets', secret('one'));
    await store.put('photos', photo('one'));
    expect((await store.page('mail', {})).records.map((row) => row.id)).toEqual(['new', 'old']);
    expect((await store.page('secrets', {})).records.map((row) => row.id)).toEqual(['one']);
    expect((await store.page('photos', {})).records.map((row) => row.id)).toEqual(['one']);
    await store.remove('secrets', 'one');
    await store.remove('photos', 'one');
    expect((await store.page('secrets', {})).total).toBe(0);
    expect((await store.page('photos', {})).total).toBe(0);
    await store.remove('photos', 'already-removed');
    expect(changed).toHaveBeenCalledTimes(5);
    expect((await store.page('photos', {})).total).toBe(0);
    expect(initial.secrets).toEqual([]);
    expect(initial.photos).toEqual([]);
});
it('normalizes legacy selected email detail, current rows and missing detail into immutable valid previews', () => {
    for (const email of [
        {
            detail: {
                id: 'one',
                from: 'sender@example.test',
                subject: 'Legacy',
                body: 'Legacy body',
            },
        },
        {
            messages: [
                {
                    id: 'one',
                    from: 'sender@example.test',
                    subject: 'Current',
                    snippet: 'Current snippet',
                    cc: 'copy@example.test',
                    bcc: 'blind@example.test',
                },
            ],
        },
        {
            messages: [{ id: 'one', from: 'sender@example.test', subject: 'Current' }],
            detail: {
                id: 'one',
                from: 'detail@example.test',
                subject: 'Selected',
                body: 'Selected body',
            },
        },
    ]) {
        const document = {
            simulator_json: { entry_point: { app: 'email', screen: 'list' }, email },
        };
        const before = JSON.stringify(document);
        const preview = simulatorPreviewData(document);
        expect(preview.mail).toHaveLength(1);
        expect(preview.mail[0]).toMatchObject({ id: 'one', folder: 'inbox' });
        expect(JSON.stringify(document)).toBe(before);
    }
});
it('preserves normalized detail precedence, invalid-date fallbacks and duplicate-ID rejection', () => {
    const document = {
        simulator_json: {
            entry_point: { app: 'home', screen: 'home' },
            email: {
                messages: [
                    {
                        id: 'one',
                        from: 'row',
                        from_addr: 'row@example.test',
                        subject: 'Row',
                        body: 'Old',
                        to: 'recipient',
                        unread: true,
                    },
                ],
                detail: {
                    id: 'one',
                    from: 'detail',
                    subject: 'Selected',
                    body: 'New',
                    date_at: 'invalid',
                    cc: 'copy',
                    bcc: 'blind',
                },
            },
        },
    };
    expect(simulatorPreviewData(document).mail[0]).toMatchObject({
        id: 'one',
        from: 'row@example.test',
        to: 'recipient',
        subject: 'Selected',
        body: 'New',
        cc: 'copy',
        bcc: 'blind',
        read: false,
        sentAt: null,
        createdAt: new Date(0).toISOString(),
        updatedAt: new Date(0).toISOString(),
    });
    expect(() =>
        simulatorPreviewData({
            simulator_json: {
                entry_point: { app: 'home', screen: 'home' },
                email: {
                    messages: [
                        { id: 'one', from: 'first', subject: 'First' },
                        { id: 'one', from: 'second', subject: 'Second' },
                    ],
                },
            },
        }),
    ).toThrow();
});
