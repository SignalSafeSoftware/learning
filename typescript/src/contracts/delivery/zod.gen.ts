// Generated lesson model closure. Run yarn lesson-editor:contracts; do not edit.
import { componentSchema, patternCheck, finiteJsonSchema, missingConstraints, refineConstraints, structuralInputSchema } from '@signalsafe/api-philosophy/runtime';

import { schemas } from './semantics.gen.js';

import * as z from 'zod';

const createValidatorSchema36 = () =>
    z
        .array(
            z
                .object({
                    label: z.string(),
                    number: z.string().optional(),
                    value: z.string(),
                })
                .catchall(finiteJsonSchema)
        )
        .optional();

const createValidatorSchema20 = () =>
    z.iso
        .datetime({ offset: true, local: true })
        .check(
            patternCheck(
                String.raw`^(?:[1-9]\d{3}|0[1-9]\d{2}|00[1-9]\d|000[1-9])-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(\.\d{1,6})?(Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)(?![\s\S])`
            )
        );

const createValidatorSchema17 = () =>
    z
        .string()
        .refine((value) => Array.from(value).length === 64)
        .check(
            patternCheck(
                String.raw`^(?:92f8edd6abf246f1e54d3200870b831efbbeffeb0476da888870a946c2c13424|3bdde3cd0944ca8ba8408c90f7f901b31ae076ff92100b01e06cfc434735d13b|9d0550020cf0318f4f098cdf56ae655436d573a622bda4ceeeb596afdd4d0bda)(?![\s\S])`
            )
        );

const createValidatorSchema2 = () =>
    z
        .string()
        .check(
            patternCheck(
                String.raw`^(?:[1-9]\d{0,17}|[1-8]\d{18}|9[0-1]\d{17}|92[0-1]\d{16}|922[0-2]\d{15}|9223[0-2]\d{14}|92233[0-6]\d{13}|922337[0-1]\d{12}|92233720[0-2]\d{10}|922337203[0-5]\d{9}|9223372036[0-7]\d{8}|92233720368[0-4]\d{7}|922337203685[0-3]\d{6}|9223372036854[0-6]\d{5}|92233720368547[0-6]\d{4}|922337203685477[0-4]\d{3}|9223372036854775[0-7]\d{2}|922337203685477580[0-6]|9223372036854775807)(?![\s\S])`
            )
        );

const createValidatorSchema0 = () =>
    z
        .string()
        .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)
        .refine((value) => Array.from(value).length === 36)
        .check(
            patternCheck(
                String.raw`^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?![\s\S])`
            )
        );

const createValidatorShape61 = () => ({
    from: z.string(),
    from_addr: z.string().optional(),
    from_display_name: z.string().optional(),
    id: z.string(),
    links: z
        .array(
            z
                .object({
                    href: z.string(),
                    text: z.string(),
                    title: z.string().optional(),
                })
                .catchall(finiteJsonSchema)
        )
        .optional(),
    reply_to: z.string().optional(),
    return_path: z.string().optional(),
    snippet: z.string().optional(),
    subject: z.string(),
    to: z.string().optional(),
    unread: z.boolean().optional(),
});

const createValidatorShape86 = () => ({
    duration_seconds: z
        .number()
        .refine(Number.isInteger, { message: 'Expected integer' })
        .gte(0)
        .lte(9007199254740991)
        .optional(),
    id: z.string(),
    name: z.string().optional(),
    number: z.string().optional(),
    timestamp: z.string().optional(),
});

const createValidatorShape94 = () => ({
    attachment_behavior: z.string().optional(),
    attachment_name: z.string().optional(),
    attachment_type: z.string().optional(),
    bcc: z.string().optional(),
});

export const zDeviceJson = structuralInputSchema(componentSchema(schemas, 'DeviceJson'), schemas)
    .pipe(
        z
            .object({
                contacts: z
                    .array(
                        z
                            .object({
                                display_name: z.string(),
                                email: z.string().optional(),
                                email_addresses: createValidatorSchema36(),
                                id: z.string(),
                                number: z.string().optional(),
                                phone_numbers: createValidatorSchema36(),
                            })
                            .catchall(finiteJsonSchema)
                    )
                    .optional(),
                device: z
                    .object({
                        main_menu_items: z
                            .array(
                                z
                                    .object({
                                        app: z
                                            .enum([
                                                'email',
                                                'messages',
                                                'internet',
                                                'phone',
                                                'home',
                                            ])
                                            .optional(),
                                        id: z.string(),
                                        label: z.string(),
                                    })
                                    .catchall(finiteJsonSchema)
                            )
                            .optional(),
                        secondary_defaults: z
                            .object({
                                email: z.string().optional(),
                                home: z.string().optional(),
                                internet: z.string().optional(),
                                messages: z.string().optional(),
                                phone: z.string().optional(),
                            })
                            .catchall(finiteJsonSchema)
                            .optional(),
                    })
                    .catchall(finiteJsonSchema)
                    .optional(),
                directory: z
                    .array(
                        z
                            .object({
                                contact_id: z.string().nullish(),
                                description: z.string().nullish(),
                                id: z.string(),
                                label: z.string(),
                                number: z.string().nullish(),
                                url: z.string().nullish(),
                            })
                            .catchall(finiteJsonSchema)
                    )
                    .optional(),
                email: z
                    .object({
                        detail: z
                            .object({
                                ...createValidatorShape94(),
                                body: z.string(),
                                cc: z.string().optional(),
                                date_at: z.string().optional(),
                                ...createValidatorShape61(),
                            })
                            .catchall(finiteJsonSchema)
                            .nullish(),
                        messages: z
                            .array(
                                z
                                    .object({
                                        ...createValidatorShape94(),
                                        body: z.string().optional(),
                                        cc: z.string().optional(),
                                        date_at: z.string().optional(),
                                        folder_id: z.string(),
                                        ...createValidatorShape61(),
                                    })
                                    .catchall(finiteJsonSchema)
                            )
                            .optional(),
                    })
                    .catchall(finiteJsonSchema)
                    .optional(),
                entry_point: z
                    .object({
                        app: z.enum(['email', 'messages', 'internet', 'phone', 'home']),
                        screen: z.string(),
                        target: z
                            .union([
                                z
                                    .object({
                                        id: z
                                            .string()
                                            .refine((value) => Array.from(value).length >= 1)
                                            .check(patternCheck(String.raw`\S`)),
                                        kind: z.enum(['conversation']),
                                    })
                                    .catchall(finiteJsonSchema),
                                z
                                    .object({
                                        id: z
                                            .string()
                                            .refine((value) => Array.from(value).length >= 1)
                                            .check(patternCheck(String.raw`\S`)),
                                        kind: z.enum(['email']),
                                    })
                                    .catchall(finiteJsonSchema),
                                z
                                    .object({
                                        id: z
                                            .string()
                                            .refine((value) => Array.from(value).length >= 1)
                                            .check(patternCheck(String.raw`\S`)),
                                        kind: z.enum(['contact']),
                                    })
                                    .catchall(finiteJsonSchema),
                                z
                                    .object({
                                        id: z
                                            .string()
                                            .refine((value) => Array.from(value).length >= 1)
                                            .check(patternCheck(String.raw`\S`)),
                                        kind: z.enum(['call']),
                                    })
                                    .catchall(finiteJsonSchema),
                                z
                                    .object({
                                        id: z
                                            .string()
                                            .refine((value) => Array.from(value).length >= 1)
                                            .check(patternCheck(String.raw`\S`)),
                                        kind: z.enum(['photo']),
                                    })
                                    .catchall(finiteJsonSchema),
                                z
                                    .object({
                                        id: z
                                            .string()
                                            .refine((value) => Array.from(value).length >= 1)
                                            .check(patternCheck(String.raw`\S`)),
                                        kind: z.enum(['vault-entry']),
                                    })
                                    .catchall(finiteJsonSchema),
                                z
                                    .object({
                                        folder: z.string().nullable(),
                                        kind: z.enum(['vault-folder']),
                                    })
                                    .catchall(finiteJsonSchema),
                            ])
                            .optional(),
                    })
                    .catchall(finiteJsonSchema),
                home: z
                    .object({
                        home: z
                            .object({
                                widgets: z
                                    .array(
                                        z
                                            .object({
                                                id: z.string(),
                                                label: z.string().optional(),
                                                type: z.string().optional(),
                                            })
                                            .catchall(finiteJsonSchema)
                                    )
                                    .optional(),
                            })
                            .catchall(finiteJsonSchema)
                            .optional(),
                        settings: z
                            .object({
                                sections: z
                                    .array(
                                        z
                                            .object({
                                                id: z.string(),
                                                title: z.string(),
                                            })
                                            .catchall(finiteJsonSchema)
                                    )
                                    .optional(),
                            })
                            .catchall(finiteJsonSchema)
                            .optional(),
                        store: z
                            .object({
                                featured_apps: z
                                    .array(
                                        z
                                            .object({
                                                id: z.string(),
                                                name: z.string(),
                                            })
                                            .catchall(finiteJsonSchema)
                                    )
                                    .optional(),
                            })
                            .catchall(finiteJsonSchema)
                            .optional(),
                    })
                    .catchall(finiteJsonSchema)
                    .optional(),
                internet: z
                    .object({
                        forms: z
                            .array(
                                z
                                    .object({
                                        fields: z.array(
                                            z
                                                .object({
                                                    label: z.string(),
                                                    name: z.string(),
                                                    type: z.enum(['text', 'password', 'email']),
                                                })
                                                .catchall(finiteJsonSchema)
                                        ),
                                        id: z.string(),
                                        page_id: z.string().optional(),
                                    })
                                    .catchall(finiteJsonSchema)
                            )
                            .optional(),
                        pages: z
                            .array(
                                z
                                    .object({
                                        buttons: z
                                            .array(
                                                z
                                                    .object({
                                                        href: z.string().optional(),
                                                        label: z.string().optional(),
                                                        target_page_id: z.string().optional(),
                                                    })
                                                    .catchall(finiteJsonSchema)
                                            )
                                            .optional(),
                                        content: z.string().optional(),
                                        id: z.string(),
                                        layout: z.string().optional(),
                                        logo_url: z.string().nullish(),
                                        show_media_placeholder: z.boolean().optional(),
                                        submit_target_page_id: z.string().nullish(),
                                        title: z.string(),
                                        url: z.string(),
                                        warning_banner: z.string().nullish(),
                                    })
                                    .catchall(finiteJsonSchema)
                            )
                            .optional(),
                    })
                    .catchall(finiteJsonSchema)
                    .optional(),
                messages: z
                    .object({
                        thread_detail: z
                            .object({
                                id: z.string().optional(),
                                last_at: z.string().optional(),
                                messages: z.array(
                                    z
                                        .object({
                                            attachment: z
                                                .object({
                                                    label: z.string(),
                                                    url: z.string().optional(),
                                                })
                                                .catchall(finiteJsonSchema)
                                                .optional(),
                                            delay_seconds: z.number().optional(),
                                            from: z.enum(['them', 'me']),
                                            id: z.string().optional(),
                                            sender_number: z.string().optional(),
                                            text: z.string(),
                                            timestamp: z.string().optional(),
                                        })
                                        .catchall(finiteJsonSchema)
                                ),
                                sender_display_name: z.string().optional(),
                                sender_number: z.string().optional(),
                                unread: z.boolean().optional(),
                            })
                            .catchall(finiteJsonSchema)
                            .nullish(),
                        threads: z
                            .array(
                                z
                                    .object({
                                        contact_name: z.string().optional(),
                                        contact_number: z.string().optional(),
                                        id: z.string(),
                                        last_at: z.string().optional(),
                                        snippet: z.string().optional(),
                                        unread: z.boolean().optional(),
                                    })
                                    .catchall(finiteJsonSchema)
                            )
                            .optional(),
                    })
                    .catchall(finiteJsonSchema)
                    .optional(),
                phone: z
                    .object({
                        calls: z
                            .array(
                                z
                                    .object({
                                        avatar_url: z.string().optional(),
                                        caller_title: z.string().optional(),
                                        ...createValidatorShape86(),
                                        transcript: z.string().optional(),
                                        type: z.enum([
                                            'incoming',
                                            'calling',
                                            'received',
                                            'accepted',
                                            'missed',
                                            'voicemail',
                                            'unanswered',
                                            'cancelled',
                                            'declined',
                                            'outgoing',
                                        ]),
                                    })
                                    .catchall(finiteJsonSchema)
                            )
                            .optional(),
                        contacts: z.array(z.string()).optional(),
                        dial: z
                            .object({
                                digits: z.string().optional(),
                            })
                            .catchall(finiteJsonSchema)
                            .optional(),
                        history: z
                            .array(
                                z
                                    .object({
                                        direction: z
                                            .enum(['in', 'out', 'missed', 'voicemail'])
                                            .optional(),
                                        ...createValidatorShape86(),
                                    })
                                    .catchall(finiteJsonSchema)
                            )
                            .optional(),
                        incoming_call: z
                            .object({
                                avatar_url: z.string().optional(),
                                caller_name: z.string().optional(),
                                caller_title: z.string().optional(),
                                phone_number: z.string().optional(),
                                transcript: z.string().optional(),
                            })
                            .catchall(finiteJsonSchema)
                            .nullish(),
                        voicemail: z
                            .object({
                                caller_name: z.string().optional(),
                                phone_number: z.string().optional(),
                                timestamp: z.string().optional(),
                                transcript: z.string().optional(),
                            })
                            .catchall(finiteJsonSchema)
                            .optional(),
                    })
                    .catchall(finiteJsonSchema)
                    .optional(),
                schema_version: z.literal(1).optional(),
            })
            .catchall(finiteJsonSchema)
    )
    .superRefine((value, context) =>
        refineConstraints(
            missingConstraints(componentSchema(schemas, 'DeviceJson'), value, schemas, []),
            context
        )
    );

export const zScenarioSimulatorSnapshot = z
    .object({
        channel: z.enum(['email', 'sms', 'phone', 'browser']),
        device_contract: createValidatorSchema17(),
        digest: z
            .string()
            .refine((value) => Array.from(value).length === 64)
            .check(patternCheck(String.raw`^[0-9a-f]{64}(?![\s\S])`)),
        payload: zDeviceJson,
        snapshot_format: z.literal('scenario-template-v1'),
        template_id: createValidatorSchema0(),
        template_release_id: createValidatorSchema0(),
        variant_key: z
            .string()
            .refine((value) => Array.from(value).length >= 1)
            .refine((value) => Array.from(value).length <= 64)
            .nullable(),
        version: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(1)
            .lte(2147483647),
    })
    .strict();

export const zSimulationEventKind = z.enum([
    'shown',
    'open',
    'open_thread',
    'open_message',
    'search',
    'click',
    'submit_clicked',
    'credential_entered',
    'entered_credentials',
    'report',
    'submit',
    'dismiss',
    'answer',
    'ignore',
    'dial',
    'attachment_opened',
    'attachment_downloaded',
]);

export const zSimulationNumberFloat = z.number().gte(-9007199254740991).lte(9007199254740991);

export const zSimulationNumberInt = z
    .number()
    .refine(Number.isInteger, { message: 'Expected integer' })
    .gte(-9007199254740991)
    .lte(9007199254740991);

export const zSimulationMetadata = structuralInputSchema(
    componentSchema(schemas, 'SimulationMetadata'),
    schemas
)
    .pipe(
        z.record(
            z.string(),
            z.union([z.boolean(), zSimulationNumberInt, zSimulationNumberFloat]).nullable()
        )
    )
    .superRefine((value, context) =>
        refineConstraints(
            missingConstraints(componentSchema(schemas, 'SimulationMetadata'), value, schemas, []),
            context
        )
    );

export const zWireIntId = createValidatorSchema2();

export const zRunEventBody = z
    .object({
        attempt_id: zWireIntId,
        enrollment_id: zWireIntId,
        kind: zSimulationEventKind,
        metadata: zSimulationMetadata,
        run_id: zWireIntId,
        step_id: zWireIntId,
        time_from_start_ms: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(604800000),
    })
    .strict();

export const zWireTime = createValidatorSchema20();

export const zRunPlaybackBody = z
    .object({
        attempt_id: zWireIntId,
        chosen_difficulty: z
            .string()
            .refine((value) => Array.from(value).length <= 16)
            .nullable(),
        chosen_variant_key: z
            .string()
            .refine((value) => Array.from(value).length <= 64)
            .nullable(),
        clicked_link: z.boolean(),
        completed_at: zWireTime.nullable(),
        entered_credentials: z.boolean(),
        frame_hash: z.string().check(patternCheck(String.raw`^[0-9a-f]{64}(?![\s\S])`)),
        last_event_time_ms: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(604800000)
            .nullable(),
        payload: zDeviceJson,
        reported: z.boolean(),
        run_id: zWireIntId,
        started_at: zWireTime,
        status: z.enum(['in_progress', 'completed']),
        time_to_action: z
            .number()
            .refine(Number.isInteger, { message: 'Expected integer' })
            .gte(0)
            .lte(604800000)
            .nullable(),
        verified: z.boolean(),
    })
    .strict();

export const zWireUuid = createValidatorSchema0();

export const zGrantedLessonStudySource = z
    .object({
        kind: z.literal('granted'),
        release_id: zWireUuid,
    })
    .strict();

export const zLessonEntryBody = z
    .object({
        category: z.string().refine((value) => Array.from(value).length <= 64),
        editing_revision: zWireIntId,
        is_active: z.boolean(),
        key: z.string().refine((value) => Array.from(value).length <= 50),
        lesson_id: zWireUuid,
        title: z.string().refine((value) => Array.from(value).length <= 200),
        updated_on: zWireTime,
    })
    .strict();

export const zLessonSelfCheckRequest = z
    .object({
        checkpoint_id: z.string().refine((value) => Array.from(value).length >= 1),
        correct: z.boolean(),
        lesson_id: zWireUuid,
        selected_answer: z.string(),
        source_revision: zWireIntId,
    })
    .strict();

export const zLessonStudySource = z
    .object({
        editing_revision: zWireIntId,
        kind: z.literal('lesson'),
        lesson_id: zWireUuid,
    })
    .strict();

export const zLessonStudySourceBody = structuralInputSchema(
    componentSchema(schemas, 'LessonStudySourceBody'),
    schemas
)
    .pipe(z.discriminatedUnion('kind', [zLessonStudySource, zGrantedLessonStudySource]))
    .superRefine((value, context) =>
        refineConstraints(
            missingConstraints(
                componentSchema(schemas, 'LessonStudySourceBody'),
                value,
                schemas,
                []
            ),
            context
        )
    );

export const zLessonCompletionBody = z
    .object({
        command_id: zWireIntId,
        completed_at: zWireTime,
        created_on: zWireTime,
        last_seen_at: zWireTime.nullable(),
        lesson_id: zWireUuid,
        operation_id: zWireUuid,
        profile_id: zWireIntId,
        source: zLessonStudySourceBody,
        state_id: zWireUuid,
        updated_on: zWireTime,
    })
    .strict();
