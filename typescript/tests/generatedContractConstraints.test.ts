import { expect, it } from 'vitest';
import * as lesson from '../src/content/lessonContracts/zod.gen.js';
import * as authoring from '../src/contracts/authoring/zod.gen.js';
import * as delivery from '../src/contracts/delivery/zod.gen.js';
import { schemas as lessonSchemas } from '../src/content/lessonContracts/semantics.gen.js';
import { schemas as authoringSchemas } from '../src/contracts/authoring/semantics.gen.js';
import { schemas as deliverySchemas } from '../src/contracts/delivery/semantics.gen.js';
import { contractValue } from './fixtures/generatedContractValues.js';
import { preview as coursePreview, publication } from './authoring/staffCourseFixture.js';
import { templatePreview } from './authoring/staffTemplateFixture.js';
import { SIMULATOR_DEVICE_SCHEMA_SHA256 } from '../src/content/deviceContract.js';

const cohorts = [
    { name: 'lesson', validators: lesson, schemas: lessonSchemas },
    { name: 'authoring', validators: authoring, schemas: authoringSchemas },
    { name: 'delivery', validators: delivery, schemas: deliverySchemas },
];

for (const cohort of cohorts) {
    const components = new Map(
        Object.entries(cohort.schemas).map(([name, schema]) => [
            `z${name.replaceAll(/[^a-zA-Z0-9]/g, '')}`,
            { name, schema },
        ]),
    );
    for (const [name, validator] of Object.entries(cohort.validators)) {
        const component = components.get(name);
        if (!component) continue;
        it(`${cohort.name} ${name} accepts populated contract properties`, () => {
            const value = contractValue(component.schema, cohort.schemas);
            const parsed = validator.safeParse(value);
            expect(parsed.success, JSON.stringify(parsed.error?.issues)).toBe(true);
        });
    }
}

const uuid = '12345678-1234-4234-8234-123456789abc';
const time = '2026-01-02T03:04:05Z';
const digest = 'a'.repeat(64);
const category = { key: 'general', name: 'General', description: 'Published category' };
const outcome = { key: 'safe', name: 'Safe', color: 'primary', text_color: 'light', position: 0 };

it('validates managed catalog values, optional colors and read projections', () => {
    expect(authoring.zCategoryValues.parse(category)).toEqual(category);
    expect(authoring.zCategoryRecord.parse({ ...category, id: '1' })).toEqual({
        ...category,
        id: '1',
    });
    expect(authoring.zOutcomeValues.parse(outcome)).toEqual(outcome);
    expect(authoring.zOutcomeRecord.parse({ ...outcome, id: '1' })).toEqual({
        ...outcome,
        id: '1',
    });
    expect(
        authoring.zCategoryValues.safeParse({ ...category, description: 'x'.repeat(16001) })
            .success,
    ).toBe(false);
    expect(authoring.zOutcomeValues.safeParse({ ...outcome, text_color: '#zzzzzz' }).success).toBe(
        false,
    );
});

it('validates publication directory and dependency projections without normalizing text', () => {
    const entry = {
        category: 'General',
        kind: 'course',
        record_id: uuid,
        record_type: 'release',
        status: 'Published',
        title: 'Published course',
        updated_at: time,
        version: 1,
    };
    expect(authoring.zStaffContentEntry.parse(entry)).toEqual(entry);
    const dependency = {
        categories: ['General'],
        content: publication.steps[0].content,
        name: 'A lesson',
        published_at: time,
        step_type: 'lesson',
        withdrawn_at: null,
    };
    expect(authoring.zStaffCourseDependency.parse(dependency)).toEqual(dependency);
    const preview = { ...coursePreview, description: 'Exact description.  ' };
    expect(authoring.zStaffCoursePreview.parse(preview)).toEqual(preview);
    expect(
        authoring.zStaffContentEntry.safeParse({ ...entry, title: 'x'.repeat(401) }).success,
    ).toBe(false);
    expect(authoring.zStaffCourseDependency.safeParse({ ...dependency, name: '' }).success).toBe(
        false,
    );
});

it('validates published scenario, simulator and lesson projections', () => {
    const scenario = {
        release_id: uuid,
        scenario_id: uuid,
        slug: 'verify',
        title: 'Verify',
        category: 'General',
        categories: ['General'],
        description: 'Description',
        difficulty: 1,
        version: 1,
        digest,
        published_at: time,
        withdrawn_at: null,
        tree_spec: {},
    };
    expect(authoring.zStaffScenarioPreview.parse(scenario)).toEqual(scenario);
    const configuration = { device_contract: digest, schema_version: 1 };
    expect(authoring.zStaffSimulatorConfiguration.parse(configuration)).toEqual(configuration);
    const simulator = templatePreview();
    expect(authoring.zStaffSimulatorPreview.parse(simulator)).toEqual(simulator);
    const categories = {
        category_snapshots: [],
        digest,
        lesson_id: uuid,
        release_id: uuid,
        version: 1,
    };
    expect(authoring.zStaffLessonCategories.parse(categories)).toEqual(categories);
    const lessonPreview = {
        release_id: uuid,
        lesson_id: uuid,
        version: 1,
        key: 'lesson',
        title: 'Lesson',
        description: 'Published lesson',
        published_at: time,
        withdrawn_at: null,
        digest,
        category: 'General',
        categories: [],
        content_json: null,
        content_markdown: '',
        content_updated_at: time,
        estimated_minutes: 1,
        short_takeaway: 'Takeaway',
        summary: 'Summary',
    };
    expect(authoring.zStaffLessonPreview.parse(lessonPreview)).toEqual(lessonPreview);
    expect(
        authoring.zStaffSimulatorConfiguration.safeParse({
            ...configuration,
            device_contract: 'bad',
        }).success,
    ).toBe(false);
});

it('validates explicit learner selections and published lesson metadata', () => {
    const payload = { entry_point: { app: 'home', screen: 'home' } };
    const snapshot = {
        snapshot_format: 'scenario-template-v1',
        template_id: uuid,
        template_release_id: uuid,
        version: 1,
        digest,
        variant_key: 'variant',
        channel: 'email',
        device_contract: SIMULATOR_DEVICE_SCHEMA_SHA256,
        payload,
    };
    expect(delivery.zScenarioSimulatorSnapshot.parse(snapshot)).toEqual(snapshot);
    const playback = {
        attempt_id: '1',
        run_id: '2',
        chosen_difficulty: 'easy',
        chosen_variant_key: 'variant',
        clicked_link: false,
        completed_at: null,
        entered_credentials: false,
        frame_hash: digest,
        last_event_time_ms: null,
        payload,
        reported: false,
        started_at: time,
        status: 'in_progress',
        time_to_action: null,
        verified: false,
    };
    expect(delivery.zRunPlaybackBody.parse(playback)).toEqual(playback);
    const entry = {
        category: 'General',
        editing_revision: '1',
        is_active: true,
        key: 'lesson',
        lesson_id: uuid,
        title: 'Published lesson',
        updated_on: time,
    };
    expect(delivery.zLessonEntryBody.parse(entry)).toEqual(entry);
    expect(
        delivery.zRunPlaybackBody.safeParse({ ...playback, chosen_difficulty: 'x'.repeat(17) })
            .success,
    ).toBe(false);
    expect(delivery.zLessonEntryBody.safeParse({ ...entry, key: 'x'.repeat(51) }).success).toBe(
        false,
    );
});

it.each(['email', 'contact', 'call', 'photo', 'vault-entry'])(
    'validates the %s target identity in both device contracts',
    (kind) => {
        const payload = {
            entry_point: { app: 'home', screen: 'home', target: { kind, id: 'target' } },
        };
        for (const validator of [authoring.zDeviceJson, delivery.zDeviceJson]) {
            expect(validator.parse(payload)).toEqual(payload);
            expect(
                validator.safeParse({
                    entry_point: { ...payload.entry_point, target: { kind, id: '' } },
                }).success,
            ).toBe(false);
        }
    },
);

it('accepts CSS-unit spacing and rejects values beyond the portable property limit', () => {
    for (const [validator, schemas] of [
        [lesson.zButtonProps, lessonSchemas],
        [authoring.zButtonProps, authoringSchemas],
    ] as const) {
        const schema = schemas.ButtonProps;
        if (!schema) throw new Error('Missing ButtonProps contract');
        const value = contractValue(schema, schemas);
        if (!value || typeof value !== 'object' || Array.isArray(value))
            throw new Error('Expected button properties');
        const spaced = { ...value, paddingBottom: '1rem' };
        expect(validator.parse(spaced)).toEqual(spaced);
        expect(
            validator.safeParse({ ...spaced, paddingBottom: '1'.repeat(33) + 'px' }).success,
        ).toBe(false);
    }
});
