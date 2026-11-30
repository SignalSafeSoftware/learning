import { simulatorHomeContent } from './simulatorHomeContent.js';
import { migrateDeviceEmailLinks } from './simulatorEmailBody.js';
import { simulatorEmailFolder } from '@signalsafe/simulator-editor-react/simulatorEmailFolders';
import type { SimulatorEmailMessageRow } from '@signalsafe/simulator-core/devicePayload';
import {
    emptySimulatorStore,
    secretSchema,
    photoSchema,
    mailFolderSchema,
    type Mail,
} from '@signalsafe/simulator-core/apps/contracts';
import { validateDeviceJson } from '@signalsafe/simulator-core/validateDeviceJson';
import { conversationDevice } from './simulatorConversationsAdapter.js';

/** The normalizer folds legacy detail into rows and supplies these strings before validation. */
type NormalizedMailRow = SimulatorEmailMessageRow & { body: string; to: string; date_at: string };

/** Project authored email into the package mailbox's host data store. */
export function simulatorPreviewData(document: Record<string, unknown>) {
    const source = migrateDeviceEmailLinks(conversationDevice(document));
    const device: unknown = source;
    validateDeviceJson(device);
    const store = emptySimulatorStore();
    const home = simulatorHomeContent(document);
    store.lock = home.settings.lock ?? null;
    store.secrets = home.vault.items.filter((item) => secretSchema.safeParse(item).success);
    store.vaultFolders = home.vault.folders;
    store.photos = home.photos.items.filter((item) => photoSchema.safeParse(item).success);
    const rows = (device.email?.messages ?? []) as NormalizedMailRow[];
    const dated = (text: string | undefined) =>
        text && Number.isFinite(Date.parse(text))
            ? new Date(text).toISOString()
            : new Date(0).toISOString();
    const mail = (row: NormalizedMailRow): Mail => {
        const date = row.date_at;
        const sentAt =
            date && Number.isFinite(Date.parse(date)) ? new Date(date).toISOString() : null;
        return {
            id: row.id,
            threadId: row.id,
            sourceRecordId: null,
            folder: simulatorEmailFolder(row.folder_id),
            previousFolder: mailFolderSchema.enum.inbox,
            from: row.from_addr ?? row.from,
            to: row.to,
            cc: row.cc ?? '',
            bcc: row.bcc ?? '',
            subject: row.subject,
            body: row.body,
            attachments: [],
            read: !row.unread,
            sentAt,
            createdAt: dated(date),
            updatedAt: dated(date),
        };
    };
    store.mail = rows.map(mail);
    return store;
}
