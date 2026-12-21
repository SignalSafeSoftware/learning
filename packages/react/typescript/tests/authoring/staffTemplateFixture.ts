import type {
    StaffSimulatorPublishInput,
    StaffSimulatorPreview,
    StaffSimulatorReceipt,
} from '@signalsafe/learning-core/contracts/authoring/types';
import { SIMULATOR_DEVICE_SCHEMA_SHA256 } from '@signalsafe/learning-core/content/deviceContract';
export function templateBody(): StaffSimulatorPublishInput {
    return {
        release_id: '00000000-0000-0000-0000-000000000101',
        template_id: '00000000-0000-0000-0000-000000000102',
        version: 1,
        key: 'verify-template',
        name: 'Verify requests',
        description: 'Exact authored description.  \n',
        channel: 'email',
        content_json: { subject: 'Retained native content' },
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
        device_contract: SIMULATOR_DEVICE_SCHEMA_SHA256,
        published_at: '2026-01-01T00:00:00Z',
    };
}
export function templatePreview(): StaffSimulatorPreview {
    const body = templateBody();
    return {
        release_id: body.release_id,
        template_id: body.template_id,
        version: body.version,
        key: body.key,
        name: body.name,
        description: body.description,
        channel: body.channel,
        content_json: body.content_json,
        simulator_json: body.simulator_json,
        thread_id: body.thread_id,
        reply_to: body.reply_to,
        attachment_name: body.attachment_name,
        attachment_type: body.attachment_type,
        attachment_behavior: body.attachment_behavior,
        messages: body.messages,
        browser: body.browser,
        variants: body.variants,
        category_snapshots: body.category_snapshots,
        variant_group: body.variant_group,
        variant_weight: body.variant_weight,
        group_members: body.group_members,
        device_contract: body.device_contract,
        published_at: body.published_at,
        digest: 'a'.repeat(64),
        withdrawn_at: null,
    };
}
export function templateReceipt(body: StaffSimulatorPublishInput): StaffSimulatorReceipt {
    return {
        operation_id: '00000000-0000-0000-0000-000000000099',
        actor_id: '43001',
        release_id: body.release_id,
        template_id: body.template_id,
        version: body.version,
        action: 'publish',
        digest: 'a'.repeat(64),
        created_at: body.published_at,
    };
}
