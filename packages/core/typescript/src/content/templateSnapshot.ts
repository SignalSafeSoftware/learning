import { portableTemplateJson } from './portableJson.js';
/** Owner executable refinements supplement the generated transport contract. */
import { validateDeviceJson } from '@signalsafe/simulator-core/validateDeviceJson';
import type { StaffSimulatorPublishInput } from '../contracts/authoring/types.gen.js';
import { validCategorySnapshots } from './categorySnapshots.js';

type TemplateContent = StaffSimulatorPublishInput;
const MAX_JSON_NODES = 100_000;
const MAX_JSON_DEPTH = 32;
const MAX_JSON_BYTES = 4_000_000;
const CONTENT_FIELDS = [
    'release_id',
    'template_id',
    'version',
    'key',
    'name',
    'description',
    'channel',
    'content_json',
    'simulator_json',
    'thread_id',
    'reply_to',
    'attachment_name',
    'attachment_type',
    'attachment_behavior',
    'messages',
    'browser',
    'variants',
    'category_snapshots',
    'variant_group',
    'variant_weight',
    'group_members',
    'device_contract',
    'published_at',
] as const;

function boundedJson(value: unknown): boolean {
    const pending: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
    let nodes = 0;
    for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
        if (++nodes > MAX_JSON_NODES || next.depth > MAX_JSON_DEPTH) return false;
        const item = next.value;
        // portableTemplateJson already validates every scalar before this private size pass.
        if (item !== null && typeof item === 'object')
            for (const child of Object.values(item))
                pending.push({ value: child, depth: next.depth + 1 });
    }
    return new TextEncoder().encode(JSON.stringify(value)).byteLength <= MAX_JSON_BYTES;
}

export function validTemplateContent(content: TemplateContent): boolean {
    try {
        if (!portableTemplateJson(content)) return false;
        validateDeviceJson(content.simulator_json);
        for (const variant of content.variants) validateDeviceJson(variant.simulator_json);
        if (
            !validCategorySnapshots(content.category_snapshots) ||
            !content.name.trim() ||
            !content.key.trim()
        )
            return false;
        if (content.thread_id !== null && !content.thread_id.trim()) return false;
        if (content.variant_group !== null && !content.variant_group.trim()) return false;
        if (content.group_members.length && content.variant_group === null) return false;
        if (content.reply_to?.release_id === content.release_id) return false;
        if (content.group_members.some((item) => item.release_id === content.release_id))
            return false;
        if (
            new Set(content.group_members.map((item) => item.release_id)).size !==
            content.group_members.length
        )
            return false;
        if (
            new Set(content.variants.map((item) => item.variant_id)).size !==
                content.variants.length ||
            new Set(content.variants.map((item) => item.key)).size !== content.variants.length ||
            content.variants.some((item) => !item.key.trim())
        )
            return false;
        const snapshot = Object.fromEntries(CONTENT_FIELDS.map((field) => [field, content[field]]));
        snapshot.format = 'simulator-template-v1';
        snapshot.published_at = content.published_at.replace(/Z$/, '+00:00');
        return boundedJson(snapshot);
    } catch {
        return false;
    }
}
