// @vitest-environment node
import { expect, it, vi } from 'vitest';
import {
    emptySimulatorStore,
    simulatorStoreSchema,
} from '@signalsafe/simulator-core/apps/contracts';
import { newMail } from '@signalsafe/simulator-core/apps/mail';
import { createSimulatorPreviewStore } from '../../src/simulators/preview/simulatorPreviewStore.js';
import { simulatorPreviewData } from '../../src/simulators/preview/simulatorPreviewData.js';

it('isolates preview records, filters/pages them, and preserves store changes across navigation reloads', async () => {
    const initial = emptySimulatorStore();
    const changed = vi.fn();
    const store = createSimulatorPreviewStore(initial, changed);
    const first = {
        ...newMail(initial.identity),
        id: 'first',
        threadId: 'thread',
        folder: 'inbox' as const,
        subject: 'Find this',
    };
    const second = { ...first, id: 'second', subject: 'Other', folder: 'sent' as const };
    await store.put('mail', first);
    await store.put('mail', second);
    expect(initial.mail).toEqual([]);
    expect(
        (await store.page('mail', { folder: 'inbox', search: 'find', limit: 1 })).records,
    ).toEqual([first]);
    expect((await store.page('mail', { threadId: 'thread', offset: 1, limit: 1 })).records).toEqual(
        [second],
    );
    const copy = await store.get('mail', 'first');
    if (!copy) throw new Error('Expected saved preview mail.');
    copy.subject = 'External mutation';
    expect((await store.get('mail', 'first'))?.subject).toBe('Find this');
    await store.remove('mail', 'first');
    await store.reload();
    expect(await store.get('mail', 'first')).toBeNull();
    expect(store.counts?.mail.sent).toBe(1);
    const backup = await store.exportBackup();
    expect(simulatorStoreSchema.safeParse(backup).success).toBe(true);
    await store.restore(emptySimulatorStore());
    expect(store.counts?.mail.sent).toBeUndefined();
    await store.restore(backup);
    expect(store.counts?.mail.sent).toBe(1);
    expect(changed).toHaveBeenCalled();
});
it('projects authored mail details and outbox into the shared mailbox without modifying the document', () => {
    const document = {
        simulator_json: {
            entry_point: { app: 'email', screen: 'list' },
            email: {
                messages: [
                    { id: 'one', folder_id: 'outbox', from: 'me@example.test', subject: 'Sent' },
                ],
                detail: {
                    id: 'two',
                    from: 'sender@example.test',
                    subject: 'Authored',
                    body: 'Full body',
                    date_at: '2026-11-07T12:00:00Z',
                },
            },
        },
    };
    const before = JSON.stringify(document);
    const store = simulatorPreviewData(document);
    expect(store.mail).toMatchObject([
        { id: 'two', folder: 'inbox', body: 'Full body' },
        { id: 'one', folder: 'sent' },
    ]);
    expect(simulatorStoreSchema.safeParse(store).success).toBe(true);
    expect(JSON.stringify(document)).toBe(before);
});

it('synchronizes authored mail while retaining preview-only mail, photos and read changes', async () => {
    const initial = emptySimulatorStore();
    const authored = {
        ...newMail(initial.identity),
        id: 'authored',
        subject: 'Old subject',
        body: 'Original',
    };
    initial.mail = [authored];
    const store = createSimulatorPreviewStore(initial, () => undefined);
    await store.put('mail', { ...authored, read: !authored.read });
    await store.put('mail', {
        ...newMail(initial.identity),
        id: 'temporary',
        subject: 'Preview draft',
    });
    store.updateAuthored({ ...initial, mail: [{ ...authored, body: 'New authored body' }] });
    expect(await store.get('mail', 'authored')).toMatchObject({
        body: 'New authored body',
        read: !authored.read,
    });
    expect(await store.get('mail', 'temporary')).not.toBeNull();
    store.updateAuthored({ ...initial, mail: [] });
    expect(await store.get('mail', 'authored')).toBeNull();
    expect(await store.get('mail', 'temporary')).not.toBeNull();
});

it('deletes empty Vault folders without a replacement and reports the authored folder operation', async () => {
    const initial = emptySimulatorStore();
    const operations: unknown[] = [];
    const store = createSimulatorPreviewStore(
        initial,
        () => undefined,
        (...operation) => operations.push(operation),
    );
    await store.folder('Unfiled', null, 'Recovered secrets');
    expect(store.data?.vaultFolders).toEqual([]);
    expect(operations).toEqual([['Unfiled', null, 'Recovered secrets']]);
});

it('reports saved and deleted Vault secrets to the authoring host without mutating its input', async () => {
    const initial = emptySimulatorStore();
    const saved = vi.fn();
    const removed = vi.fn();
    const store = createSimulatorPreviewStore(initial, () => undefined, undefined, {
        saved,
        removed,
    });
    const stamp = '2026-11-10T12:00:00Z';
    const secret = {
        id: 'preview-secret',
        title: 'Training',
        type: 'secret' as const,
        folder: 'Unfiled',
        username: '',
        value: 'fictional',
        site: '',
        notes: '',
        createdAt: stamp,
        updatedAt: stamp,
    };
    await store.put('secrets', secret);
    expect(saved).toHaveBeenCalledWith(secret);
    expect(initial.secrets).toEqual([]);
    await store.remove('secrets', secret.id);
    expect(removed).toHaveBeenCalledWith(secret.id);
});

it('reports photo saves and deletes to the authoring host without mutating its source', async () => {
    const initial = emptySimulatorStore();
    const saved = vi.fn(),
        removed = vi.fn();
    const store = createSimulatorPreviewStore(initial, () => undefined, undefined, undefined, {
        saved,
        removed,
    });
    const stamp = '2026-11-10T12:00:00Z';
    const metadata = { capturedAt: '', timeZone: '', latitude: null, longitude: null };
    const photo = {
        id: 'photo-sync',
        title: 'Training photo',
        caption: '',
        asset: {
            name: 'photo.png',
            mime: 'image/png' as const,
            data: 'data:image/png;base64,AAAA',
        },
        metadata,
        original: metadata,
        createdAt: stamp,
        updatedAt: stamp,
    };
    await store.put('photos', photo);
    expect(saved).toHaveBeenCalledWith(photo);
    expect(initial.photos).toEqual([]);
    await store.remove('photos', photo.id);
    expect(removed).toHaveBeenCalledWith(photo.id);
});
