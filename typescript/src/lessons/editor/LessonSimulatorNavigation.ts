import {
    SimulatorEmailScreenId,
    SimulatorHomeScreenId,
    SimulatorInternetScreenId,
    SimulatorMessagesScreenId,
    SimulatorPhoneScreenId,
    type SimulatorDevicePayload,
    type SimulatorEntryPoint,
} from '@signalsafe/simulator-core/devicePayload';
import { SimulatorApp } from '@signalsafe/simulator-core/simulatorApp';
import type {
    JsonObjectInput,
    SlideSimulatorDestination,
} from '@signalsafe/learning-core/content/lessonContracts/types';
import { readConversations } from '../../simulators/preview/simulatorConversationsAdapter.js';
import { simulatorHomeContent } from '../../simulators/preview/simulatorHomeContent.js';

export interface LessonSimulatorDestinationOption {
    id: string;
    label: string;
    destination: SimulatorEntryPoint;
}

/** Stable identities are independent of labels, array positions, and browser page casing. */
export function lessonSimulatorDestinationId(destination: SlideSimulatorDestination): string {
    const target = destination.target;
    return JSON.stringify([
        destination.app,
        destination.screen,
        target?.kind ?? null,
        destinationTargetKey(target),
    ]);
}

/** The same exact inventory powers authoring and playback reference validation. */
export function lessonSimulatorDestinations(
    device: SimulatorDevicePayload,
    content?: JsonObjectInput | null,
): readonly LessonSimulatorDestinationOption[] {
    const options: LessonSimulatorDestinationOption[] = [];
    const add = (label: string, destination: SimulatorEntryPoint) =>
        options.push({ id: lessonSimulatorDestinationId(destination), label, destination });
    const recordLabel = (name: string | undefined, id: string) => `${name || id} (${id})`;
    add('Home', { app: SimulatorApp.Home, screen: SimulatorHomeScreenId.Home });
    add('Home · Settings', { app: SimulatorApp.Home, screen: SimulatorHomeScreenId.Settings });
    add('Messages · Conversations', {
        app: SimulatorApp.Messages,
        screen: SimulatorMessagesScreenId.Threads,
    });
    const document = { simulator_json: device, content_json: content ?? {} };
    for (const row of readConversations(document))
        add(`Messages · ${recordLabel(row.contact_name || row.contact_number, row.id)}`, {
            app: SimulatorApp.Messages,
            screen: SimulatorMessagesScreenId.ThreadDetail,
            target: { kind: 'conversation', id: row.id },
        });
    for (const [screen, label] of [
        [SimulatorEmailScreenId.List, 'Inbox'],
        [SimulatorEmailScreenId.Outbox, 'Sent'],
        [SimulatorEmailScreenId.Trash, 'Trash'],
    ] as const)
        add(`Email · ${label}`, { app: SimulatorApp.Email, screen });
    const messages = [...(device.email?.messages ?? [])];
    const detail = device.email?.detail;
    if (detail && !messages.some((row) => row.id === detail.id))
        messages.push({ ...detail, folder_id: 'inbox' });
    for (const row of messages)
        add(`Email · ${recordLabel(row.subject, row.id)}`, {
            app: SimulatorApp.Email,
            screen: SimulatorEmailScreenId.Detail,
            target: { kind: 'email', id: row.id },
        });
    for (const [screen, label] of [
        [SimulatorPhoneScreenId.History, 'Call history'],
        [SimulatorPhoneScreenId.Contacts, 'Contacts'],
        [SimulatorPhoneScreenId.Dial, 'Dial pad'],
        [SimulatorPhoneScreenId.Directory, 'Directory'],
    ] as const)
        add(`Phone · ${label}`, { app: SimulatorApp.Phone, screen });
    for (const row of device.contacts ?? [])
        add(`Phone · Contact · ${recordLabel(row.display_name, row.id)}`, {
            app: SimulatorApp.Phone,
            screen: SimulatorPhoneScreenId.Contacts,
            target: { kind: 'contact', id: row.id },
        });
    for (const row of device.phone?.calls ?? device.phone?.history ?? [])
        add(`Phone · Call · ${recordLabel(row.name || row.number, row.id)}`, {
            app: SimulatorApp.Phone,
            screen: SimulatorPhoneScreenId.History,
            target: { kind: 'call', id: row.id },
        });
    add('Internet · Pages', {
        app: SimulatorApp.Internet,
        screen: SimulatorInternetScreenId.Pages,
    });
    for (const row of device.internet?.pages ?? [])
        add(`Internet · ${recordLabel(row.title, row.id)}`, {
            app: SimulatorApp.Internet,
            screen: row.id,
        });
    const home = simulatorHomeContent(document);
    add('Vault · All folders', {
        app: SimulatorApp.Home,
        screen: SimulatorHomeScreenId.Home,
        target: { kind: 'vault-folder', folder: null },
    });
    for (const folder of home.vault.folders)
        add(`Vault · Folder · ${folder}`, {
            app: SimulatorApp.Home,
            screen: SimulatorHomeScreenId.Home,
            target: { kind: 'vault-folder', folder },
        });
    for (const row of home.vault.items)
        add(`Vault · ${recordLabel(row.title, row.id)}`, {
            app: SimulatorApp.Home,
            screen: SimulatorHomeScreenId.Home,
            target: { kind: 'vault-entry', id: row.id },
        });
    for (const row of home.photos.items)
        add(`Photos · ${recordLabel(row.title, row.id)}`, {
            app: SimulatorApp.Home,
            screen: SimulatorHomeScreenId.Home,
            target: { kind: 'photo', id: row.id },
        });
    return options;
}

export type LessonSimulatorDestinationResolution =
    | { ok: true; destination: SimulatorEntryPoint }
    | { ok: false; reason: string };

/** Missing or ambiguous records fail closed instead of opening an unrelated first item. */
export function resolveLessonSimulatorDestination(
    device: SimulatorDevicePayload,
    content: JsonObjectInput | null | undefined,
    destination: SlideSimulatorDestination,
): LessonSimulatorDestinationResolution {
    const id = lessonSimulatorDestinationId(destination);
    const matches = lessonSimulatorDestinations(device, content).filter((row) => row.id === id);
    const match = matches.length === 1 ? matches[0] : undefined;
    return match
        ? { ok: true, destination: match.destination }
        : {
              ok: false,
              reason:
                  matches.length > 1
                      ? 'This simulator destination has duplicate record IDs.'
                      : 'This simulator page or item is unavailable in the selected simulator.',
          };
}

function destinationTargetKey(
    target: SlideSimulatorDestination['target'],
): string | null | undefined {
    if (!target) return null;
    if ('id' in target) return target.id;
    return target.folder;
}
