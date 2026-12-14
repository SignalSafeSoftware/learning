import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TableFilter, TableQuery } from '@signalsafe/data-table/configuration';
import type {
    StaffDraftSave,
    StaffDraftFreeze,
    StaffLessonPublishWithCategoriesInput,
} from '@signalsafe/learning-core/contracts/authoring/types';
import { createContentClient, sampleContentIds } from '../../showcase/contentClient.js';
import { publication } from '../authoring/staffCourseFixture.js';
import { scenarioBody } from '../authoring/staffScenarioFixture.js';
import { templateBody } from '../authoring/staffTemplateFixture.js';
import { newTemplateDraft } from '../../src/simulators/templateDraft.js';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const query = (
    filters: readonly TableFilter[] = [],
    sort: TableQuery['sort'] = [],
): TableQuery => ({ page: 0, pageSize: 100, filters, sort });
afterEach(() => vi.unstubAllGlobals());
const courseDraft: StaffDraftSave['document'] = {
    kind: 'course',
    source_release_id: null,
    course_id: publication.course_id,
    version: '1',
    name: publication.name,
    steps: publication.steps,
};

async function pending(
    api: ReturnType<typeof createContentClient>,
    key: string,
    document: StaffDraftSave['document'],
    command: StaffDraftFreeze['command'],
) {
    await api.saveAuthoringDraft(key, { document });
    return api.freezeAuthoringDraft(key, { command });
}

describe('volatile sample content host', () => {
    it('captures an immediate request before reset and rejects later requests asynchronously', async () => {
        const api = createContentClient();
        const captured = api.lessonPreview(sampleContentIds.lesson);
        api.dispose();
        await expect(captured).resolves.toMatchObject({ release_id: sampleContentIds.lesson });
        const afterReset = api.lessonPreview(sampleContentIds.lesson);
        await expect(afterReset).rejects.toThrow('reset');
    });

    it('returns independent validated seed releases and dependency/category views', async () => {
        const api = createContentClient();
        const course = await api.coursePreview(sampleContentIds.course);
        const lesson = await api.lessonPreview(sampleContentIds.lesson);
        const scenario = await api.scenarios.preview(sampleContentIds.scenario);
        expect(course.steps[0]?.content?.release_id).toBe(lesson.release_id);
        expect(scenario.tree_spec.start_node).toBe('request');
        expect((await api.contentPage('course', query())).total).toBe(2);
        expect((await api.contentPage('lesson', query())).total).toBe(2);
        expect((await api.contentPage('scenario', query())).total).toBe(3);
        expect((await api.contentPage('template', query())).items).toEqual([]);
        expect(await api.courseDependency('lesson', lesson.release_id)).toMatchObject({
            step_type: 'lesson',
            content: { content_id: lesson.lesson_id },
        });
        expect(await api.courseDependency('practice_scenario', scenario.release_id)).toMatchObject({
            step_type: 'practice_scenario',
            content: { content_id: scenario.scenario_id },
        });
        expect(await api.lessonCategories(lesson.release_id)).toMatchObject({
            category_snapshots: [],
        });
        lesson.title = 'external mutation';
        expect((await api.lessonPreview(lesson.release_id)).title).not.toBe(lesson.title);
        await expect(api.authoringDraft(id(999))).rejects.toMatchObject({
            status: 404,
            code: 'not_found',
        });
        await expect(api.simulators.preview(id(1))).rejects.toMatchObject({ status: 404 });
        await expect(api.simulators.configuration()).rejects.toMatchObject({ status: 404 });
        const aborted = new AbortController();
        aborted.abort();
        await expect(api.coursePreview(course.release_id, aborted.signal)).rejects.toMatchObject({
            name: 'AbortError',
        });
        api.dispose();
        await expect(api.contentPage('course', query())).rejects.toThrow('reset');
        expect((await createContentClient().coursePreview(course.release_id)).name).toBe(
            course.name,
        );
    });

    it('freezes the reviewed exact draft once, rejects mismatches and supports idempotent execution', async () => {
        const api = createContentClient();
        const key = id(550);
        const created = await api.saveAuthoringDraft(key, { document: courseDraft });
        expect(created.state).toBe('editing');
        expect(
            (await api.saveAuthoringDraft(key, { document: { ...courseDraft, name: 'Changed' } }))
                .created_at,
        ).toBe(created.created_at);
        await expect(api.executeAuthoringDraft(key, {})).rejects.toThrow('Freeze');
        await expect(
            api.freezeAuthoringDraft(key, {
                command: { kind: 'scenario_publish', body: scenarioBody },
            }),
        ).rejects.toThrow('match');
        expect(
            (
                await api.freezeAuthoringDraft(key, {
                    command: { kind: 'course_publish', body: publication },
                })
            ).state,
        ).toBe('pending');
        await expect(
            api.freezeAuthoringDraft(key, {
                command: { kind: 'course_publish', body: publication },
            }),
        ).rejects.toThrow('already frozen');
        await expect(api.saveAuthoringDraft(key, { document: courseDraft })).rejects.toThrow(
            'already frozen',
        );
        expect(
            (await api.contentPage('course', query())).items.find((row) => row.record_id === key)
                ?.status,
        ).toBe('Publication pending');
        const resolved = await api.executeAuthoringDraft(key, {});
        expect(resolved).toMatchObject({
            state: 'resolved',
            receipt: {
                release_id: publication.release_id,
                course_id: publication.course_id,
                action: 'publish',
            },
        });
        expect(await api.executeAuthoringDraft(key, {})).toEqual(resolved);
        expect((await api.coursePreview(publication.release_id)).name).toBe(publication.name);
        expect(
            (await api.contentPage('course', query())).items.find((row) => row.record_id === key)
                ?.status,
        ).toBe('Publication recorded');
    });

    it('publishes lessons with owned category snapshots and scenarios with their exact graph', async () => {
        const api = createContentClient();
        const lesson = await api.lessonPreview(sampleContentIds.lesson);
        const body: StaffLessonPublishWithCategoriesInput = {
            release_id: id(640),
            lesson_id: lesson.lesson_id,
            version: 2,
            key: lesson.key,
            title: 'Published lesson',
            description: lesson.description,
            summary: lesson.summary,
            short_takeaway: lesson.short_takeaway,
            content_markdown: lesson.content_markdown,
            content_updated_at: null,
            content_json: lesson.content_json,
            estimated_minutes: lesson.estimated_minutes,
            category_snapshots: [
                { source_id: '1', key: 'security', name: 'Security', description: 'Verified' },
            ],
            published_at: lesson.published_at,
        };
        const draft = await api.authoringDraft(id(403));
        await pending(api, id(660), draft.document, { kind: 'lesson_publish', body });
        expect((await api.executeAuthoringDraft(id(660), {})).receipt).toMatchObject({
            release_id: body.release_id,
            lesson_id: body.lesson_id,
            action: 'publish',
        });
        expect((await api.lessonPreview(body.release_id)).title).toBe(body.title);
        expect(
            (await api.contentPage('lesson', query())).items.find(
                (row) => row.record_id === body.release_id,
            )?.category,
        ).toBe('');
        if (draft.document.kind !== 'lesson') throw new Error('Expected seeded lesson draft');
        const { category: draftCategory, ...uncategorizedDraft } = draft.document;
        expect(draftCategory).toBe('security');
        await api.saveAuthoringDraft(id(663), { document: uncategorizedDraft });
        expect(
            (await api.contentPage('lesson', query())).items.find(
                (row) => row.record_id === id(663),
            )?.category,
        ).toBe('');
        expect((await api.lessonCategories(body.release_id)).category_snapshots).toEqual(
            body.category_snapshots,
        );
        const scenario = await api.authoringDraft(id(402));
        const { category, ...uncategorizedScenario } = scenarioBody;
        expect(category).toBe('security');
        await pending(api, id(661), scenario.document, {
            kind: 'scenario_publish',
            body: uncategorizedScenario,
        });
        expect((await api.executeAuthoringDraft(id(661), {})).receipt).toMatchObject({
            scenario_id: scenarioBody.scenario_id,
            action: 'publish',
        });
        expect((await api.scenarios.preview(scenarioBody.release_id)).tree_spec).toEqual(
            scenarioBody.tree_spec,
        );
        expect(
            (await api.contentPage('scenario', query())).items.find(
                (row) => row.record_id === scenarioBody.release_id,
            )?.category,
        ).toBe('');
    });

    it('records each withdrawal without deleting published content and leaves unavailable simulator work pending', async () => {
        const api = createContentClient();
        for (const [kind, release, draft] of [
            ['course', sampleContentIds.course, id(401)],
            ['lesson', sampleContentIds.lesson, id(403)],
            ['scenario', sampleContentIds.scenario, id(402)],
        ] as const) {
            const original = await api.authoringDraft(draft);
            const key = crypto.randomUUID();
            const command: StaffDraftFreeze['command'] =
                kind === 'course'
                    ? { kind: 'course_withdraw', release_id: release, body: {} }
                    : kind === 'lesson'
                      ? { kind: 'lesson_withdraw', release_id: release, body: {} }
                      : { kind: 'scenario_withdraw', release_id: release, body: {} };
            await pending(api, key, original.document, command);
            expect(
                (await api.contentPage(kind, query())).items.find((row) => row.record_id === key)
                    ?.status,
            ).toBe('Withdrawal pending');
            expect((await api.executeAuthoringDraft(key, {})).receipt).toMatchObject({
                release_id: release,
                action: 'withdraw',
            });
            expect(
                (await api.contentPage(kind, query())).items.find(
                    (row) => row.record_id === release,
                )?.status,
            ).toBe('Withdrawn');
        }
        const template = newTemplateDraft(templateBody().device_contract);
        for (const command of [
            { kind: 'template_publish', body: templateBody() },
            { kind: 'template_withdraw', release_id: id(199), body: {} },
        ] satisfies StaffDraftFreeze['command'][]) {
            const key = crypto.randomUUID();
            await pending(api, key, template, command);
            await expect(api.executeAuthoringDraft(key, {})).rejects.toMatchObject({
                status: 422,
                code: 'invalid_request',
            });
            expect((await api.authoringDraft(key)).state).toBe('pending');
            expect(
                (await api.contentPage('template', query())).items.find(
                    (row) => row.record_id === key,
                )?.category,
            ).toBe('');
        }
    });

    it('filters scalar fields, numeric release versions and null draft versions without mixing semantics', async () => {
        const api = createContentClient();
        const published = { ...publication, release_id: id(710), category: '', version: 10 };
        await pending(api, id(711), courseDraft, { kind: 'course_publish', body: published });
        await api.executeAuthoringDraft(id(711), {});
        const cases: readonly TableFilter[] = [
            { column: 'title', operator: 'contains', value: 'security' },
            { column: 'title', operator: 'equals', value: 'Security course' },
            { column: 'title', operator: 'notEqual', value: 'other' },
            { column: 'category', operator: 'blank' },
            { column: 'category', operator: 'empty', value: null },
            { column: 'title', operator: 'notBlank' },
            { column: 'title', operator: 'notEmpty' },
            { column: 'title', operator: 'lessThan', value: 'z' },
            { column: 'title', operator: 'greaterThan', value: 'a' },
            { column: 'title', operator: 'inRange', value: 'a', to: 'z' },
            { column: 'title', operator: 'inRange', value: 'z' },
            { column: 'category', operator: 'inRange', value: '' },
            { column: 'state', operator: 'contains', value: 'published' },
            { column: 'created_on', operator: 'contains', value: '2026' },
            { column: 'version', operator: 'equals', value: 10 },
            { column: 'version', operator: 'notEqual', value: 1 },
            { column: 'version', operator: 'lessThan', value: 11 },
            { column: 'version', operator: 'greaterThan', value: 9 },
            { column: 'version', operator: 'inRange', value: 9, to: 11 },
            { column: 'version', operator: 'inRange', value: 11, to: 12 },
            { column: 'version', operator: 'contains', value: '1' },
            { column: 'version', operator: 'blank' },
        ];
        for (const filter of cases) {
            const result = await api.contentPage('course', query([filter]));
            expect(result.total).toBe(result.items.length);
        }
        expect(
            (
                await api.contentPage(
                    'course',
                    query([{ column: 'version', operator: 'equals', value: 10 }]),
                )
            ).items.map((row) => row.record_id),
        ).toEqual([published.release_id]);
        for (const operator of ['lessThan', 'greaterThan', 'inRange'] as const) {
            const result = await api.contentPage(
                'course',
                query([{ column: 'version', operator, value: 0, to: 100 }]),
            );
            expect(result.items.every((row) => row.record_type === 'release')).toBe(true);
        }
        await api.saveAuthoringDraft(id(712), { document: courseDraft });
        const asc = await api.contentPage(
            'course',
            query(
                [],
                [
                    { column: 'version', direction: 'asc' },
                    { column: 'title', direction: 'desc' },
                ],
            ),
        );
        expect(asc.items.at(-1)?.version).toBe(10);
        const desc = await api.contentPage('course', {
            ...query([], [{ column: 'version', direction: 'desc' }]),
            page: 0,
            pageSize: 1,
        });
        expect(desc.items[0]?.version).toBe(10);
        await expect(
            api.contentPage('course', query([{ column: 'unknown', operator: 'equals' }])),
        ).rejects.toThrow('Unknown content column');
        await expect(
            Reflect.apply(api.contentPage, undefined, [
                'course',
                { ...query(), filters: [{ column: 'title', operator: 'unsupported' }] },
            ]),
        ).rejects.toThrow('Unsupported content filter');
    });

    it('validates image inputs, dimensions, aborts and resource cleanup', async () => {
        const api = createContentClient();
        const revoke = vi.fn();
        const create = vi.fn().mockReturnValue('blob:sample');
        vi.stubGlobal(
            'URL',
            class extends URL {
                static override createObjectURL = create;
                static override revokeObjectURL = revoke;
            },
        );
        const close = vi.fn();
        const bitmap = vi.fn().mockResolvedValue({ width: 20, height: 10, close });
        vi.stubGlobal('createImageBitmap', bitmap);
        for (const file of [
            new File(['x'], 'bad.txt', { type: 'text/plain' }),
            new File([], 'empty.png', { type: 'image/png' }),
            new File([new Uint8Array(6_000_000)], 'large.png', { type: 'image/png' }),
        ])
            await expect(api.lessonImages.upload(file)).rejects.toThrow('5 MB');
        bitmap.mockResolvedValueOnce({ width: 5000, height: 5000, close });
        await expect(
            api.lessonImages.upload(new File(['png'], 'huge.png', { type: 'image/png' })),
        ).rejects.toThrow('16 megapixels');
        const asset = await api.lessonImages.upload(
            new File(['png'], 'small.png', { type: 'image/png' }),
        );
        expect(asset).toMatchObject({
            name: 'small.png',
            width: 20,
            height: 10,
            url: 'blob:sample',
        });
        expect((await api.lessonImages.list(undefined)).items).toEqual([asset]);
        const controller = new AbortController();
        bitmap.mockImplementationOnce(async () => {
            controller.abort();
            return { width: 1, height: 1, close };
        });
        await expect(
            api.lessonImages.upload(
                new File(['png'], 'abort.png', { type: 'image/png' }),
                controller.signal,
            ),
        ).rejects.toMatchObject({ name: 'AbortError' });
        expect(close).toHaveBeenCalledTimes(3);
        api.dispose();
        expect(revoke).toHaveBeenCalledExactlyOnceWith('blob:sample');
    });
});
