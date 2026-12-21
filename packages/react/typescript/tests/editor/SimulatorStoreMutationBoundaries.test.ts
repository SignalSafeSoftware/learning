// @vitest-environment node
import { expect, it, vi } from 'vitest';
import { createSimulatorPreviewStore } from '../../src/simulators/preview/simulatorPreviewStore.js';
import { emptySimulatorStore } from '@signalsafe/simulator-core/apps/contracts';
import { newMail } from '@signalsafe/simulator-core/apps/mail';
import type { Photo, Secret } from '@signalsafe/simulator-core/apps/contracts';
const stamp = '2026-01-01T00:00:00Z';
function secret(id: string, folder: string): Secret {
    return {
        id,
        title: id,
        type: 'note',
        folder,
        username: '',
        value: 'private',
        site: '',
        notes: '',
        createdAt: stamp,
        updatedAt: stamp,
    };
}
function photo(id: string, capturedAt = '', createdAt = stamp): Photo {
    const metadata = { capturedAt, timeZone: '', latitude: null, longitude: null };
    return {
        id,
        title: id,
        caption: '',
        asset: { name: 'image.png', mime: 'image/png', data: 'data:image/png;base64,AAAA' },
        metadata,
        original: metadata,
        createdAt,
        updatedAt: createdAt,
    };
}
it('renames and deletes vault folders without losing secrets and notifies the owning host with exact arguments', async () => {
    const initial = emptySimulatorStore();
    initial.vaultFolders = ['Old', 'Empty'];
    initial.secrets = [secret('one', 'Old'), secret('two', 'Other')];
    const changed = vi.fn(),
        folder = vi.fn();
    const store = createSimulatorPreviewStore(initial, changed, folder);
    await store.folder('Old', 'New', 'Fallback');
    expect(folder).toHaveBeenLastCalledWith('Old', 'New', 'Fallback');
    expect((await store.get('secrets', 'one'))?.folder).toBe('New');
    expect((await store.exportBackup()).vaultFolders).toEqual(['Empty', 'New']);
    await store.folder('New', null, 'Unfiled');
    expect((await store.get('secrets', 'one'))?.folder).toBe('Unfiled');
    expect((await store.exportBackup()).vaultFolders).toContain('Unfiled');
    await store.folder('Empty', null, 'Unfiled');
    expect((await store.exportBackup()).vaultFolders).not.toContain('Empty');
    expect(initial.secrets[0]?.folder).toBe('Old');
    expect(changed).toHaveBeenCalledTimes(3);
});
it('filters previews by folder, thread and search with pagination and returns detached snapshots', async () => {
    const initial = emptySimulatorStore();
    initial.mail = [
        {
            ...newMail(initial.identity),
            id: 'one',
            folder: 'inbox',
            threadId: 'thread',
            subject: 'Find this',
        },
        {
            ...newMail(initial.identity),
            id: 'two',
            folder: 'sent',
            threadId: 'other',
            subject: 'Unrelated',
        },
    ];
    const changed = vi.fn(),
        store = createSimulatorPreviewStore(initial, changed);
    expect(
        (
            await store.page('mail', {
                folder: 'inbox',
                threadId: 'thread',
                search: 'FIND',
                offset: 0,
                limit: 1,
            })
        ).records.map((row) => row.id),
    ).toEqual(['one']);
    expect((await store.page('mail', { threadId: 'missing' })).total).toBe(0);
    expect((await store.page('secrets', { threadId: 'thread' })).total).toBe(0);
    const fetched = await store.get('mail', 'one');
    if (!fetched) throw new Error('Missing mail');
    fetched.subject = 'Changed outside store';
    expect((await store.get('mail', 'one'))?.subject).toBe('Find this');
    expect(await store.get('mail', 'missing')).toBeNull();
    await store.reload();
    expect(changed).toHaveBeenCalledOnce();
});
it('sorts photos by authored capture time or creation time and uses stable identity for ties', async () => {
    const initial = emptySimulatorStore();
    initial.photos = [
        photo('b'),
        photo('a'),
        photo('latest', '2026-02-01T00:00:00Z'),
        photo('created', '', '2026-01-02T00:00:00Z'),
    ];
    const store = createSimulatorPreviewStore(initial, () => {});
    expect((await store.page('photos', {})).records.map((row) => row.id)).toEqual([
        'latest',
        'created',
        'a',
        'b',
    ]);
});
it('settles metadata saves and host failures asynchronously and preserves detached restored data', async () => {
    const initial = emptySimulatorStore(),
        changed = vi.fn(),
        store = createSimulatorPreviewStore(initial, changed);
    const metadata = store.data;
    if (!metadata) throw new Error('Missing preview metadata');
    await store.save({ ...metadata, revision: 4 });
    expect(store.data?.revision).toBe(5);
    const restored = emptySimulatorStore();
    restored.vaultFolders = ['Restored'];
    await store.restore(restored);
    restored.vaultFolders.push('Outside');
    expect((await store.exportBackup()).vaultFolders).toEqual(['Restored']);
    const failing = createSimulatorPreviewStore(initial, () => {
        throw new Error('Host commit failed');
    });
    const pending = failing.put('secrets', secret('saved', 'Folder'));
    await expect(pending).rejects.toThrow('Host commit failed');
});
it('reconciles added and changed authored mail while retaining preview-only records and mutations', async () => {
    const initial = emptySimulatorStore(),
        one = { ...newMail(initial.identity), id: 'one', subject: 'Original' },
        two = { ...newMail(initial.identity), id: 'two', subject: 'Second' };
    initial.mail = [one];
    const store = createSimulatorPreviewStore(initial, () => {});
    await store.put('mail', { ...one, read: true });
    await store.put('mail', { ...newMail(initial.identity), id: 'preview', subject: 'Preview' });
    store.updateAuthored({ ...initial, mail: [{ ...one, subject: 'Changed' }, two] });
    expect(await store.get('mail', 'one')).toMatchObject({ subject: 'Changed', read: true });
    expect(await store.get('mail', 'two')).toMatchObject({ subject: 'Second' });
    expect(await store.get('mail', 'preview')).not.toBeNull();
    store.updateAuthored({ ...initial, mail: [two] });
    expect(await store.get('mail', 'one')).toBeNull();
    expect(await store.get('mail', 'two')).not.toBeNull();
});
