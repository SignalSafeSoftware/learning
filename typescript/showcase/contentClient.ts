import { ContentHttpError, type ContentClient } from '@signalsafe/learning-react/authoring/client';
import type {
    StaffContentEntry,
    StaffDraftRecord,
    StaffCoursePreview,
    StaffLessonPreview,
    StaffScenarioPreview,
    StaffSimulatorPreview,
} from '@signalsafe/learning-core/contracts/authoring/types';
import {
    zStaffDraftSave,
    zStaffDraftFreeze,
    zStaffDraftRecord,
    zStaffContentPage,
    zStaffCoursePreview,
    zStaffLessonPreview,
    zStaffScenarioPreview,
    zStaffSimulatorPreview,
    zStaffSimulatorConfiguration,
    zStaffCourseDependency,
    zStaffLessonTopics,
    zEmptyContentRequest,
} from '@signalsafe/learning-core/contracts/authoring/zod';
import { SIMULATOR_DEVICE_SCHEMA_SHA256 } from '@signalsafe/learning-core/content/deviceContract';
import { validTemplateContent } from '@signalsafe/learning-core/content/templateSnapshot';
import { newTemplateDraft } from '@signalsafe/learning-react/simulators/templateDraft';
import { scenarioDraft } from '@signalsafe/learning-core/content/scenarioDraft';
import {
    IMAGE_UPLOAD_TYPES,
    MAX_IMAGE_UPLOAD_BYTES,
} from '@signalsafe/learning-react/lessons/editor/lessonImageUploads';
import type { StaffImageAsset } from '@signalsafe/learning-core/content/lessonContracts/types';
import { createCategoryClient } from './categoryClient.js';
import { createLesson, createScenario } from './fixtures.js';

const DATE = '2026-01-01T00:00:00Z';
const MAX_SAMPLE_IMAGE_PIXELS = 16_000_000;
const DIGEST = 'a'.repeat(64);
const id = (suffix: number) => `00000000-0000-4000-8000-${String(suffix).padStart(12, '0')}`;
export const sampleContentIds = {
    course: id(201),
    lesson: id(102),
    scenario: id(302),
    template: id(502),
};

/** Volatile sample host: the production components own every list and authoring workflow. */
export function createContentClient(): ContentClient & { dispose: () => void } {
    const drafts = new Map<string, StaffDraftRecord>();
    const courses = new Map<string, StaffCoursePreview>();
    const lessons = new Map<string, StaffLessonPreview>();
    const scenarios = new Map<string, StaffScenarioPreview>();
    const simulators = new Map<string, StaffSimulatorPreview>();
    const topics = new Map<string, unknown>();
    const images: StaffImageAsset[] = [];
    let disposed = false;
    const categories = createCategoryClient();
    const lesson = zStaffLessonPreview.parse({
        release_id: sampleContentIds.lesson,
        lesson_id: id(101),
        version: 1,
        key: 'pause-and-verify',
        title: 'Pause before you act',
        category: 'security',
        estimated_minutes: 5,
        published_at: DATE,
        withdrawn_at: null,
        digest: DIGEST,
        description: 'Build safer habits for unexpected requests.',
        summary: 'Pause, verify and report.',
        short_takeaway: 'Verify through a trusted channel.',
        content_markdown: '# Pause before you act\n\nVerify through a trusted channel.',
        content_json: createLesson(),
        content_updated_at: null,
    });
    const scenario = zStaffScenarioPreview.parse({
        release_id: sampleContentIds.scenario,
        scenario_id: id(301),
        version: 1,
        slug: 'unexpected-payment',
        title: 'An unexpected payment request',
        category: 'security',
        difficulty: 1,
        tree_spec: createScenario(),
        published_at: DATE,
        withdrawn_at: null,
        digest: DIGEST,
    });
    const course = zStaffCoursePreview.parse({
        release_id: sampleContentIds.course,
        course_id: id(200),
        version: 1,
        name: 'Safer everyday decisions',
        category: 'security',
        published_at: DATE,
        withdrawn_at: null,
        digest: DIGEST,
        dependencies_available: true,
        steps: [
            {
                step_id: id(202),
                order: 0,
                step_type: 'lesson',
                required: true,
                completion_mode: 'manual',
                name: lesson.title,
                description: lesson.description,
                content: {
                    content_id: lesson.lesson_id,
                    release_id: lesson.release_id,
                    version: lesson.version,
                    digest: lesson.digest,
                },
            },
        ],
    });
    const simulator = zStaffSimulatorPreview.parse({
        release_id: sampleContentIds.template,
        template_id: id(501),
        version: 1,
        key: 'verify-payment-request',
        name: 'Verify a payment request',
        description: 'Practice verifying an unexpected payment request through a trusted channel.',
        channel: 'email',
        content_json: { subject: 'Please verify this payment request' },
        simulator_json: {
            schema_version: 1,
            entry_point: { app: 'email', screen: 'list' },
            email: {
                messages: [
                    {
                        id: 'payment-request',
                        subject: 'Please verify this payment request',
                        snippet: 'A supplier asks you to update their payment details.',
                        body: 'Before changing any payment details, contact the supplier using a number already in your records. This sample is fictional.',
                        from: 'accounts@example.test',
                        to: 'learner@example.test',
                        folder_id: 'inbox',
                        date_at: DATE,
                    },
                ],
            },
        },
        thread_id: null,
        reply_to: null,
        attachment_name: '',
        attachment_type: '',
        attachment_behavior: '',
        messages: [],
        browser: null,
        variants: [],
        topics: [],
        variant_group: null,
        variant_weight: 1,
        group_members: [],
        device_contract: SIMULATOR_DEVICE_SCHEMA_SHA256,
        published_at: DATE,
        digest: DIGEST,
        withdrawn_at: null,
    });
    if (!validTemplateContent(simulator))
        throw new Error('The simulator sample must satisfy the owning device contract.');
    simulators.set(simulator.release_id, simulator);
    lessons.set(lesson.release_id, lesson);
    scenarios.set(scenario.release_id, scenario);
    courses.set(course.release_id, course);
    function seed(draftId: string, document: unknown) {
        drafts.set(
            draftId,
            zStaffDraftRecord.parse({
                draft_id: draftId,
                actor_id: '1',
                state: 'editing',
                document,
                command: null,
                receipt: null,
                created_at: DATE,
                updated_at: DATE,
            }),
        );
    }
    seed(id(401), {
        kind: 'course',
        source_release_id: course.release_id,
        course_id: course.course_id,
        version: '2',
        name: 'Safer everyday decisions — draft',
        steps: course.steps,
    });
    seed(id(402), scenarioDraft(scenario));
    seed(id(403), {
        kind: 'lesson',
        source_release_id: lesson.release_id,
        key: lesson.key,
        title: 'Pause before you act — draft',
        version: '2',
        category: 'security',
        description: lesson.description,
        summary: lesson.summary,
        short_takeaway: lesson.short_takeaway,
        minutes: '5',
        content_markdown: lesson.content_markdown,
        content_json: lesson.content_json,
        content_json_text: JSON.stringify(lesson.content_json),
        topics: [],
    });
    seed(id(404), {
        ...newTemplateDraft(SIMULATOR_DEVICE_SCHEMA_SHA256, simulator),
        name: 'Verify a payment request — draft',
    });
    function checked(signal?: AbortSignal) {
        signal?.throwIfAborted();
        if (disposed) throw new Error('This sample session has been reset.');
    }
    function required<T>(map: Map<string, T>, key: string): T {
        const value = map.get(key);
        if (value === undefined)
            throw new ContentHttpError(404, 'not_found', 'Sample content not found.');
        return structuredClone(value);
    }
    function conflict(message: string): never {
        throw new ContentHttpError(409, 'conflict', message);
    }
    function entry(
        kind: StaffContentEntry['kind'],
        key: string,
        title: string,
        category: string,
        version: number,
        withdrawn: string | null,
        updated: string,
    ): StaffContentEntry {
        return {
            kind,
            record_id: key,
            record_type: 'release',
            title,
            category,
            version,
            status: withdrawn ? 'Withdrawn' : 'Published',
            updated_at: updated,
        };
    }
    return {
        ...categories,
        dispose: () => {
            disposed = true;
            for (const image of images) URL.revokeObjectURL(image.url);
        },
        lessonImages: {
            list: async (_cursor, signal) => {
                checked(signal);
                return { items: structuredClone(images), next_cursor: null };
            },
            upload: async (file, signal) => {
                checked(signal);
                if (
                    !IMAGE_UPLOAD_TYPES.includes(file.type) ||
                    !file.size ||
                    file.size > MAX_IMAGE_UPLOAD_BYTES
                )
                    throw new Error('Choose a PNG, JPEG, or WebP image up to 5 MB.');
                const bitmap = await createImageBitmap(file);
                try {
                    checked(signal);
                    if (bitmap.width * bitmap.height > MAX_SAMPLE_IMAGE_PIXELS)
                        throw new Error('Choose an image no larger than 16 megapixels.');
                    const asset: StaffImageAsset = {
                        id: crypto.randomUUID(),
                        name: file.name,
                        bytes: file.size,
                        width: bitmap.width,
                        height: bitmap.height,
                        url: URL.createObjectURL(file),
                        created_at: new Date().toISOString(),
                    };
                    images.push(asset);
                    return asset;
                } finally {
                    bitmap.close();
                }
            },
        },
        scenarios: {
            preview: async (key, signal) => {
                checked(signal);
                return required(scenarios, key);
            },
        },
        simulators: {
            preview: async (key, signal) => {
                checked(signal);
                return required(simulators, key);
            },
            configuration: async (signal) => {
                checked(signal);
                return zStaffSimulatorConfiguration.parse({
                    schema_version: 1,
                    device_contract: SIMULATOR_DEVICE_SCHEMA_SHA256,
                });
            },
        },
        contentPage: async (kind, query, signal) => {
            checked(signal);
            const rows: StaffContentEntry[] = [];
            if (kind === 'course')
                for (const value of courses.values())
                    rows.push(
                        entry(
                            kind,
                            value.release_id,
                            value.name,
                            value.category ?? '',
                            value.version,
                            value.withdrawn_at,
                            value.published_at,
                        ),
                    );
            if (kind === 'lesson')
                for (const value of lessons.values())
                    rows.push(
                        entry(
                            kind,
                            value.release_id,
                            value.title,
                            value.category ?? '',
                            value.version,
                            value.withdrawn_at,
                            value.published_at,
                        ),
                    );
            if (kind === 'scenario')
                for (const value of scenarios.values())
                    rows.push(
                        entry(
                            kind,
                            value.release_id,
                            value.title,
                            value.category ?? '',
                            value.version,
                            value.withdrawn_at,
                            value.published_at,
                        ),
                    );
            if (kind === 'template')
                for (const value of simulators.values())
                    rows.push(
                        entry(
                            kind,
                            value.release_id,
                            value.name,
                            value.channel,
                            value.version,
                            value.withdrawn_at,
                            value.published_at,
                        ),
                    );
            for (const value of drafts.values()) {
                const document = value.document;
                if (document.kind !== kind) continue;
                rows.push({
                    kind,
                    record_id: value.draft_id,
                    record_type: 'draft',
                    title: 'name' in document ? document.name : document.title,
                    category: 'category' in document ? (document.category ?? '') : '',
                    version: null,
                    status:
                        value.state === 'resolved'
                            ? 'Publication recorded'
                            : value.state === 'editing'
                              ? 'Draft'
                              : value.command?.kind.endsWith('_withdraw')
                                ? 'Withdrawal pending'
                                : 'Publication pending',
                    updated_at: value.updated_at,
                });
            }
            const field = (row: StaffContentEntry, column: string): string => {
                switch (column) {
                    case 'title':
                        return row.title;
                    case 'category':
                        return row.category;
                    case 'state':
                        return row.status;
                    case 'version':
                        return String(row.version ?? '');
                    case 'created_on':
                        return row.updated_at;
                    default:
                        throw new Error(`Unknown content column: ${column}`);
                }
            };
            const matching = rows.filter((row) =>
                query.filters.every((filter) => {
                    const actual = field(row, filter.column).toLowerCase(),
                        expected = String(filter.value ?? '').toLowerCase();
                    if (filter.column === 'version' && row.version !== null) {
                        const expectedNumber = Number(filter.value);
                        switch (filter.operator) {
                            case 'equals':
                                return row.version === expectedNumber;
                            case 'notEqual':
                                return row.version !== expectedNumber;
                            case 'greaterThan':
                                return row.version > expectedNumber;
                            case 'lessThan':
                                return row.version < expectedNumber;
                            case 'inRange':
                                return (
                                    row.version >= expectedNumber &&
                                    row.version <= Number(filter.to)
                                );
                        }
                    }
                    if (
                        filter.column === 'version' &&
                        row.version === null &&
                        ['lessThan', 'greaterThan', 'inRange'].includes(filter.operator)
                    )
                        return false;
                    switch (filter.operator) {
                        case 'contains':
                            return actual.includes(expected);
                        case 'equals':
                            return actual === expected;
                        case 'notEqual':
                            return actual !== expected;
                        case 'blank':
                        case 'empty':
                            return actual === '';
                        case 'notBlank':
                        case 'notEmpty':
                            return actual !== '';
                        case 'greaterThan':
                            return actual > expected;
                        case 'lessThan':
                            return actual < expected;
                        case 'inRange':
                            return (
                                actual >= expected &&
                                actual <= String(filter.to ?? '').toLowerCase()
                            );
                        default:
                            throw new Error(`Unsupported content filter: ${filter.operator}`);
                    }
                }),
            );
            matching.sort((a, b) => {
                for (const rule of query.sort) {
                    const order =
                        rule.column === 'version'
                            ? (a.version ?? 0) - (b.version ?? 0)
                            : field(a, rule.column).localeCompare(field(b, rule.column));
                    if (order) return rule.direction === 'desc' ? -order : order;
                }
                return a.record_id.localeCompare(b.record_id);
            });
            return zStaffContentPage.parse({
                items: matching.slice(
                    query.page * query.pageSize,
                    (query.page + 1) * query.pageSize,
                ),
                total: matching.length,
                page: query.page,
                pageSize: query.pageSize,
            });
        },
        authoringDraft: async (key, signal) => {
            checked(signal);
            return required(drafts, key);
        },
        saveAuthoringDraft: async (key, body, signal) => {
            checked(signal);
            const payload = zStaffDraftSave.parse(body),
                previous = drafts.get(key);
            if (previous && previous.state !== 'editing') conflict('This draft is already frozen.');
            const value = zStaffDraftRecord.parse({
                draft_id: key,
                actor_id: '1',
                state: 'editing',
                document: payload.document,
                command: null,
                receipt: null,
                created_at: previous?.created_at ?? new Date().toISOString(),
                updated_at: new Date().toISOString(),
            });
            drafts.set(key, value);
            return structuredClone(value);
        },
        freezeAuthoringDraft: async (key, body, signal) => {
            checked(signal);
            const previous = required(drafts, key),
                payload = zStaffDraftFreeze.parse(body);
            if (previous.state !== 'editing') conflict('This draft is already frozen.');
            if (!payload.command.kind.startsWith(previous.document.kind + '_'))
                conflict('The command must match the draft.');
            const value = zStaffDraftRecord.parse({
                ...previous,
                command: payload.command,
                state: 'pending',
                updated_at: new Date().toISOString(),
            });
            drafts.set(key, value);
            return structuredClone(value);
        },
        executeAuthoringDraft: async (key, body, signal) => {
            checked(signal);
            zEmptyContentRequest.parse(body);
            const previous = required(drafts, key);
            if (previous.state === 'resolved') return previous;
            const command = previous.command;
            if (previous.state !== 'pending' || !command)
                conflict('Freeze this draft before executing it.');
            const created_at = new Date().toISOString();
            let receipt: unknown;
            const common = {
                operation_id: crypto.randomUUID(),
                actor_id: previous.actor_id,
                digest: DIGEST,
                created_at,
            };
            switch (command.kind) {
                case 'course_publish': {
                    const value = zStaffCoursePreview.parse({
                        ...command.body,
                        digest: DIGEST,
                        withdrawn_at: null,
                        dependencies_available: true,
                    });
                    courses.set(value.release_id, value);
                    receipt = {
                        ...common,
                        release_id: value.release_id,
                        course_id: value.course_id,
                        version: value.version,
                        action: 'publish',
                    };
                    break;
                }
                case 'lesson_publish': {
                    const { topics: publishedTopics, ...publication } = command.body;
                    const value = zStaffLessonPreview.parse({
                        ...publication,
                        digest: DIGEST,
                        withdrawn_at: null,
                    });
                    lessons.set(value.release_id, value);
                    topics.set(value.release_id, publishedTopics);
                    receipt = {
                        ...common,
                        release_id: value.release_id,
                        lesson_id: value.lesson_id,
                        version: value.version,
                        action: 'publish',
                    };
                    break;
                }
                case 'scenario_publish': {
                    const value = zStaffScenarioPreview.parse({
                        ...command.body,
                        digest: DIGEST,
                        withdrawn_at: null,
                    });
                    scenarios.set(value.release_id, value);
                    receipt = {
                        ...common,
                        release_id: value.release_id,
                        scenario_id: value.scenario_id,
                        version: value.version,
                        action: 'publish',
                    };
                    break;
                }
                case 'course_withdraw': {
                    const value = required(courses, command.release_id);
                    courses.set(value.release_id, { ...value, withdrawn_at: created_at });
                    receipt = {
                        ...common,
                        release_id: value.release_id,
                        course_id: value.course_id,
                        version: value.version,
                        action: 'withdraw',
                    };
                    break;
                }
                case 'lesson_withdraw': {
                    const value = required(lessons, command.release_id);
                    lessons.set(value.release_id, { ...value, withdrawn_at: created_at });
                    receipt = {
                        ...common,
                        release_id: value.release_id,
                        lesson_id: value.lesson_id,
                        version: value.version,
                        action: 'withdraw',
                    };
                    break;
                }
                case 'scenario_withdraw': {
                    const value = required(scenarios, command.release_id);
                    scenarios.set(value.release_id, { ...value, withdrawn_at: created_at });
                    receipt = {
                        ...common,
                        release_id: value.release_id,
                        scenario_id: value.scenario_id,
                        version: value.version,
                        action: 'withdraw',
                    };
                    break;
                }
                case 'template_publish': {
                    if (!validTemplateContent(command.body))
                        throw new ContentHttpError(
                            422,
                            'invalid_request',
                            'Check the simulator device content before publishing.',
                        );
                    const value = zStaffSimulatorPreview.parse({
                        ...command.body,
                        digest: DIGEST,
                        withdrawn_at: null,
                    });
                    simulators.set(value.release_id, value);
                    receipt = {
                        ...common,
                        release_id: value.release_id,
                        template_id: value.template_id,
                        version: value.version,
                        action: 'publish',
                    };
                    break;
                }
                case 'template_withdraw': {
                    const value = required(simulators, command.release_id);
                    simulators.set(value.release_id, { ...value, withdrawn_at: created_at });
                    receipt = {
                        ...common,
                        release_id: value.release_id,
                        template_id: value.template_id,
                        version: value.version,
                        action: 'withdraw',
                    };
                    break;
                }
            }
            const value = zStaffDraftRecord.parse({
                ...previous,
                state: 'resolved',
                receipt,
                updated_at: created_at,
            });
            drafts.set(key, value);
            return structuredClone(value);
        },
        courseDependency: async (kind, key, signal) => {
            checked(signal);
            const value =
                kind === 'lesson'
                    ? required(lessons, key)
                    : kind === 'baseline_sim' || kind === 'post_sim'
                      ? required(simulators, key)
                      : required(scenarios, key);
            return zStaffCourseDependency.parse({
                step_type: kind,
                content: {
                    content_id:
                        'lesson_id' in value
                            ? value.lesson_id
                            : 'template_id' in value
                              ? value.template_id
                              : value.scenario_id,
                    release_id: key,
                    version: value.version,
                    digest: value.digest,
                },
                name: 'name' in value ? value.name : value.title,
                published_at: value.published_at,
                withdrawn_at: value.withdrawn_at,
            });
        },
        coursePreview: async (key, signal) => {
            checked(signal);
            return required(courses, key);
        },
        lessonPreview: async (key, signal) => {
            checked(signal);
            return required(lessons, key);
        },
        lessonTopics: async (key, signal) => {
            checked(signal);
            const value = required(lessons, key);
            return zStaffLessonTopics.parse({
                release_id: key,
                lesson_id: value.lesson_id,
                version: value.version,
                digest: value.digest,
                topics: topics.get(key) ?? [],
            });
        },
    };
}
