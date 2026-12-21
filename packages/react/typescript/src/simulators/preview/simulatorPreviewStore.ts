import { summarizeDevice } from '@signalsafe/simulator-core/apps/deviceData';
import type { DeviceStore } from '@signalsafe/simulator-core/apps/store';
import type {
    DeviceCollection,
    DeviceRecords,
    DeviceQuery,
} from '@signalsafe/simulator-core/apps/deviceData';
import {
    mailSchema,
    type Photo,
    type Mail,
    type SimulatorStore,
} from '@signalsafe/simulator-core/apps/contracts';

/** Runs synchronous work and reports thrown errors as rejections, like an async method. */
const settle = <T>(run: () => T): Promise<T> => Promise.resolve().then(run);

/** Capture time when readable, otherwise when the photo was added. */
const photoTime = ({ metadata, createdAt }: Photo): number => {
    const captured = Date.parse(metadata.capturedAt);
    return Number.isFinite(captured) ? captured : Date.parse(createdAt);
};
const newestFirst = (a: Photo, b: Photo) => photoTime(b) - photoTime(a) || a.id.localeCompare(b.id);
const collectionOrder: {
    [K in DeviceCollection]?: (a: DeviceRecords[K], b: DeviceRecords[K]) => number;
} = {
    photos: newestFirst,
    mail: (a: Mail, b: Mail) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
};

/** Preview-only host adapter. The packages neither choose nor own persistence. */
export function createSimulatorPreviewStore(
    initial: SimulatorStore,
    changed: () => void,
    onVaultFolderChange?: (from: string | null, to: string | null, destination: string) => void,
    vaultSecrets?: {
        saved: (secret: SimulatorStore['secrets'][number]) => void;
        removed: (id: string) => void;
    },
    photoMutations?: {
        saved: (photo: Photo) => void;
        removed: (id: string) => void;
    },
): DeviceStore & { updateAuthored: (next: SimulatorStore) => void } {
    const mutations: {
        [K in DeviceCollection]?: {
            saved: (record: DeviceRecords[K]) => void;
            removed: (id: string) => void;
        };
    } = {
        ...(vaultSecrets === undefined ? {} : { secrets: vaultSecrets }),
        ...(photoMutations === undefined ? {} : { photos: photoMutations }),
    };
    let state = structuredClone(initial);
    let authoredHome = JSON.stringify([
        initial.secrets,
        initial.photos,
        initial.vaultFolders,
        initial.lock,
    ]);
    let authoredMail = structuredClone(initial.mail);
    const records = <K extends DeviceCollection>(collection: K): DeviceRecords[K][] => {
        const collections: { [P in DeviceCollection]: DeviceRecords[P][] } = state;
        return collections[collection];
    };
    const commit = () => {
        state.revision += 1;
        changed();
        return true;
    };
    const filtered = <K extends DeviceCollection>(
        collection: K,
        query: DeviceQuery,
    ): DeviceRecords[K][] =>
        records(collection).filter((record) => {
            if (query.folder !== undefined && 'folder' in record && record.folder !== query.folder)
                return false;
            if (
                query.threadId !== undefined &&
                (!('threadId' in record) || record.threadId !== query.threadId)
            )
                return false;
            return (
                !query.search ||
                JSON.stringify(record).toLowerCase().includes(query.search.toLowerCase())
            );
        });
    return {
        updateAuthored(next: SimulatorStore) {
            const home = JSON.stringify([next.secrets, next.photos, next.vaultFolders, next.lock]);
            if (home !== authoredHome) {
                state.lock = next.lock;
                state.secrets = structuredClone(next.secrets);
                state.photos = structuredClone(next.photos);
                state.vaultFolders = [...next.vaultFolders];
                authoredHome = home;
                commit();
            }
            if (JSON.stringify(authoredMail) === JSON.stringify(next.mail)) return;
            const previous = new Map(authoredMail.map((mail) => [mail.id, mail]));
            const incoming = new Map(next.mail.map((mail) => [mail.id, mail]));
            state.mail = state.mail.filter(
                (mail) => !previous.has(mail.id) || incoming.has(mail.id),
            );
            for (const mail of next.mail) {
                const baseline = previous.get(mail.id);
                if (JSON.stringify(mail) === JSON.stringify(baseline)) continue;
                const index = state.mail.findIndex((item) => item.id === mail.id);
                const patch = Object.fromEntries(
                    Object.entries(mail).filter(
                        ([key, value]) =>
                            !baseline ||
                            JSON.stringify(value) !== JSON.stringify(Reflect.get(baseline, key)),
                    ),
                );
                const updated = mailSchema.parse({
                    ...(state.mail[index] ?? mail),
                    ...patch,
                });
                if (index < 0) state.mail.push(updated);
                else state.mail[index] = updated;
            }
            authoredMail = structuredClone(next.mail);
            commit();
        },
        get data() {
            return summarizeDevice(state).metadata;
        },
        get counts() {
            return summarizeDevice(state).counts;
        },
        error: '',
        busy: false,
        reload: () => settle(() => changed()),
        get: (collection, id) =>
            settle(() =>
                structuredClone(records(collection).find((record) => record.id === id) ?? null),
            ),
        page: (collection, query) =>
            settle(() => {
                const matches = filtered(collection, query);
                const order = collectionOrder[collection];
                if (order) matches.sort(order);
                const offset = query.offset ?? 0;
                return {
                    records: structuredClone(matches.slice(offset, offset + (query.limit ?? 20))),
                    total: matches.length,
                    revision: state.revision,
                };
            }),
        put: (collection, record) =>
            settle(() => {
                const items = records(collection);
                const index = items.findIndex((item) => item.id === record.id);
                const saved = structuredClone(record);
                if (index < 0) items.push(saved);
                else items.splice(index, 1, saved);
                mutations[collection]?.saved(structuredClone(saved));
                return commit();
            }),
        remove: (collection, id) =>
            settle(() => {
                const items = records(collection);
                const index = items.findIndex((item) => item.id === id);
                if (index >= 0) items.splice(index, 1);
                mutations[collection]?.removed(id);
                return commit();
            }),
        save: (metadata) =>
            settle(() => {
                state = { ...state, ...metadata };
                return commit();
            }),
        folder: (from, to, destination) =>
            settle(() => {
                state.vaultFolders = [
                    ...new Set([
                        ...state.vaultFolders.filter((folder) => folder !== from),
                        ...(to !== null || state.secrets.some((secret) => secret.folder === from)
                            ? [to ?? destination]
                            : []),
                    ]),
                ];
                for (const secret of state.secrets)
                    if (secret.folder === from) secret.folder = to ?? destination;
                onVaultFolderChange?.(from, to, destination);
                return commit();
            }),
        exportBackup: () => settle(() => structuredClone(state)),
        restore: (next: SimulatorStore) =>
            settle(() => {
                state = structuredClone(next);
                return commit();
            }),
    };
}
