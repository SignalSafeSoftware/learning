import {
    missingConversationDates,
    missingCallDates,
} from '@signalsafe/simulator-editor-react/activityDates';
import { migratePhoneCalls } from '@signalsafe/simulator-core/phoneCalls';
import { validateDeviceJson } from '@signalsafe/simulator-core/validateDeviceJson';
import { SIMULATOR_DEVICE_SCHEMA_SHA256 } from '@signalsafe/learning-core/content/deviceContract';
import { contentObject } from '@signalsafe/simulator-editor-react/SimulatorContentFields';
import { migrateTemplateEmailLinks } from './preview/simulatorEmailBody.js';
import { readContactDetails } from './preview/authoredContacts.js';
import { conversationDevice, readConversations } from './preview/simulatorConversationsAdapter.js';
import { authoringUuid } from '@signalsafe/content-editor-react/authoringUuid';
import { portableTemplateJson } from '@signalsafe/learning-core/content/portableJson';
/** Draft text may be unfinished; only review allocates an immutable publication command. */
import type {
    StaffDraftRecord,
    StaffSimulatorDraft,
    StaffSimulatorPreview,
    StaffSimulatorPublishInput,
} from '@signalsafe/learning-core/contracts/authoring/types';
import { zStaffSimulatorPublishInput } from '@signalsafe/learning-core/contracts/authoring/zod';
import { validTemplateContent } from '@signalsafe/learning-core/content/templateSnapshot';

const EDITABLE_FIELDS = [
    'version',
    'key',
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
] as const;
export function newTemplateDraft(
    deviceContract: string,
    source?: StaffSimulatorPreview,
): StaffSimulatorDraft {
    if (source !== undefined && source.version >= 2 ** 31 - 1)
        throw new Error('The template version limit has been reached.');
    const content =
        source === undefined
            ? {
                  version: 1,
                  key: '',
                  description: '',
                  channel: 'email',
                  content_json: {},
                  simulator_json: {
                      schema_version: 1,
                      entry_point: { app: 'email', screen: 'list' },
                      email: { messages: [] },
                  },
                  thread_id: null,
                  reply_to: null,
                  attachment_name: '',
                  attachment_type: '',
                  attachment_behavior: '',
                  messages: [],
                  browser: null,
                  variants: [],
                  category_snapshots: [],
                  variant_group: null,
                  variant_weight: 1,
                  group_members: [],
                  device_contract: deviceContract,
              }
            : Object.fromEntries(EDITABLE_FIELDS.map((field) => [field, source[field]]));
    if (source !== undefined) content.version = source.version + 1;
    content.device_contract = deviceContract;
    return {
        kind: 'template',
        source_release_id: source?.release_id ?? null,
        template_id: source?.template_id ?? authoringUuid(),
        name: source?.name ?? '',
        content_json_text: JSON.stringify(content),
    };
}
export function restoredTemplateDraft(record: StaffDraftRecord): StaffSimulatorDraft {
    if (record.document.kind !== 'template') throw new Error('This is not a template draft.');
    return structuredClone(record.document);
}
export class SimulatorContractMismatch extends Error {
    constructor() {
        super('The API needs a simulator update before Calls content can be reviewed.');
        this.name = 'SimulatorContractMismatch';
    }
}
export class SimulatorActivityDatesRequired extends Error {
    constructor() {
        super(
            'Enter a date and time for every message and call. Each conversation needs at least one dated message.',
        );
        this.name = 'SimulatorActivityDatesRequired';
    }
}
function assertActivityDates(content: Record<string, unknown>): void {
    const device = contentObject(content.simulator_json) ? content.simulator_json : {};
    if (missingConversationDates(readConversations(content)) || missingCallDates(device.phone))
        throw new SimulatorActivityDatesRequired();
}
function canonicalCallDevice(value: unknown): unknown {
    if (!contentObject(value) || !contentObject(value.phone)) return value;
    validateDeviceJson(value);
    const phone = migratePhoneCalls(value.phone);
    // Omit absent legacy call fields without serializing the entire device.
    const calls = phone.calls?.map((call) =>
        Object.fromEntries(Object.entries(call).filter(([, field]) => field !== undefined)),
    );
    return { ...value, phone: { ...phone, calls } };
}
function hasUnifiedCalls(value: unknown): boolean {
    return contentObject(value) && contentObject(value.phone) && Array.isArray(value.phone.calls);
}
export function prepareTemplatePublication(
    draft: StaffSimulatorDraft,
    deviceContract?: string,
): StaffSimulatorPublishInput {
    const parsed: unknown = JSON.parse(draft.content_json_text);
    if (!contentObject(parsed)) throw new Error('Enter one template JSON object.');
    if (!portableTemplateJson(parsed))
        throw new Error('Template JSON contains unsupported keys, values or structure.');
    const decoded = migrateTemplateEmailLinks(parsed);
    readContactDetails(decoded);
    assertActivityDates(decoded);
    if (Array.isArray(decoded.variants))
        for (const variant of decoded.variants)
            if (contentObject(variant)) assertActivityDates(variant);
    const device = canonicalCallDevice(conversationDevice(decoded));
    const variants = Array.isArray(decoded.variants)
        ? decoded.variants.map((variant) =>
              contentObject(variant)
                  ? { ...variant, simulator_json: canonicalCallDevice(variant.simulator_json) }
                  : variant,
          )
        : decoded.variants;
    const contract = deviceContract ?? decoded.device_contract;
    const includesCalls =
        hasUnifiedCalls(device) ||
        (Array.isArray(variants) &&
            variants.some(
                (variant) => contentObject(variant) && hasUnifiedCalls(variant.simulator_json),
            ));
    if (includesCalls && contract !== SIMULATOR_DEVICE_SCHEMA_SHA256)
        throw new SimulatorContractMismatch();
    const body = zStaffSimulatorPublishInput.parse({
        ...decoded,
        simulator_json: device,
        variants,
        device_contract: contract,
        name: draft.name,
        template_id: draft.template_id,
        release_id: authoringUuid(),
        published_at: new Date().toISOString(),
    });
    if (!validTemplateContent(body))
        throw new Error('Check the device content, exact references and template limits.');
    return body;
}
