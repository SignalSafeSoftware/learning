import { z } from 'zod';
import { isRecord } from '@signalsafe/tree-spec';
import type { TableQuery } from '@signalsafe/data-table/configuration';
import { validCourseContent } from '@signalsafe/learning-core/content/courseSnapshot';
import { validScenarioSpec } from '@signalsafe/learning-core/content/scenarioSnapshot';
import { validTemplateContent } from '@signalsafe/learning-core/content/templateSnapshot';
import { validCategorySnapshots } from '@signalsafe/learning-core/content/categorySnapshots';
import { portableTemplateJson } from '@signalsafe/learning-core/content/portableJson';
import { ContentHttpError, type ContentClient } from '../../src/authoring/client.js';
import {
    zOutcomeRecord,
    zOutcomeValues,
    zCategoryRecord,
    zCategoryValues,
    zStaffContentEntry,
    zStaffCourseDependency,
    zStaffCoursePreview,
    zStaffDraftRecord,
    zStaffDraftSave,
    zStaffDraftFreeze,
    zStaffLessonPreview,
    zStaffLessonCategories,
    zStaffScenarioPreview,
    zStaffSimulatorPreview,
    zStaffSimulatorConfiguration,
} from '@signalsafe/learning-core/contracts/authoring/zod';

/** Normalized view fixtures are not HTTP response DTOs. Validate their rows
 * with the published authority without recreating retired endpoint envelopes. */
function fixturePage<Row>(items: z.ZodType<Row[]>) {
    return z
        .object({
            items,
            total: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
            page: z.number().int().nonnegative(),
            pageSize: z.number().int().min(1).max(100),
        })
        .strict();
}

function queryParameters(query: TableQuery): string {
    const values = new URLSearchParams({
        page: String(query.page),
        pageSize: String(query.pageSize),
    });
    for (const sort of query.sort) values.append(`order[${sort.column}]`, sort.direction);
    for (const filter of query.filters) {
        const name = `${filter.column}[${filter.operator}]`;
        if ('value' in filter) {
            const options = Array.isArray(filter.value) ? filter.value : [filter.value];
            for (const value of options) values.append(name, String(value));
        } else values.append(name, 'true');
    }
    return values.toString();
}
/** Adapt existing recorded fake-server scripts to ContentClient ports. These URLs are test fixture protocol only. */
export class ContentFixtureClient implements ContentClient {
    constructor(private readonly fetcher: typeof fetch = globalThis.fetch) {}
    private invalid(): never {
        throw new ContentHttpError(200, 'invalid_response', 'Invalid fixture response.');
    }
    private async decoded<T>(
        schema: z.ZodType<T>,
        path: string,
        method = 'GET',
        body?: unknown,
        signal?: AbortSignal,
    ): Promise<T> {
        const response = await this.fetcher('/api' + path, {
            method,
            ...(body === undefined ? {} : { body: JSON.stringify(body) }),
            ...(signal === undefined ? {} : { signal }),
        });
        const raw: unknown = await response.clone().json();
        if (!response.ok)
            throw new ContentHttpError(
                response.status,
                isRecord(raw) && typeof raw.code === 'string' ? raw.code : 'fixture_failure',
                isRecord(raw) && typeof raw.message === 'string'
                    ? raw.message
                    : 'Fixture request rejected',
            );
        const parsed = schema.safeParse(raw);
        if (!parsed.success) return this.invalid();
        return parsed.data;
    }
    readonly lessonImages: ContentClient['lessonImages'] = {
        list: async () => {
            throw new Error('Use a direct image port fixture for image transport cases');
        },
        upload: async () => {
            throw new Error('Use a direct image port fixture for image transport cases');
        },
    };
    readonly categories: ContentClient['categories'] = (query, signal) =>
        this.decoded(
            fixturePage(z.array(zCategoryRecord)),
            '/categories/?' + queryParameters(query),
            'GET',
            undefined,
            signal,
        );
    readonly createCategory: ContentClient['createCategory'] = (body) =>
        this.decoded(zCategoryRecord, '/categories/', 'POST', zCategoryValues.parse(body));
    readonly updateCategory: ContentClient['updateCategory'] = (id, body) =>
        this.decoded(zCategoryRecord, `/categories/${id}/`, 'PUT', zCategoryValues.parse(body));
    readonly outcomes: ContentClient['outcomes'] = (query, signal) =>
        this.decoded(
            fixturePage(z.array(zOutcomeRecord)),
            '/outcomes/?' + queryParameters(query),
            'GET',
            undefined,
            signal,
        );
    readonly createOutcome: ContentClient['createOutcome'] = (body) =>
        this.decoded(zOutcomeRecord, '/outcomes/', 'POST', zOutcomeValues.parse(body));
    readonly updateOutcome: ContentClient['updateOutcome'] = (id, body) =>
        this.decoded(zOutcomeRecord, `/outcomes/${id}/`, 'PUT', zOutcomeValues.parse(body));
    readonly contentPage: ContentClient['contentPage'] = (kind, query, signal) =>
        this.decoded(
            fixturePage(z.array(zStaffContentEntry).max(100)),
            `/content/${kind}/?${queryParameters(query)}`,
            'GET',
            undefined,
            signal,
        );
    readonly authoringDraft: ContentClient['authoringDraft'] = (id, signal) =>
        this.decoded(
            zStaffDraftRecord,
            `/authoring-drafts/${encodeURIComponent(id)}/`,
            'GET',
            undefined,
            signal,
        );
    readonly saveAuthoringDraft: ContentClient['saveAuthoringDraft'] = (id, body, signal) => {
        zStaffDraftSave.parse(body);
        return this.decoded(
            zStaffDraftRecord,
            `/authoring-drafts/${encodeURIComponent(id)}/`,
            'PUT',
            body,
            signal,
        );
    };
    readonly freezeAuthoringDraft: ContentClient['freezeAuthoringDraft'] = (id, body, signal) => {
        zStaffDraftFreeze.parse(body);
        return this.decoded(
            zStaffDraftRecord,
            `/authoring-drafts/${encodeURIComponent(id)}/freeze/`,
            'POST',
            body,
            signal,
        );
    };
    readonly executeAuthoringDraft: ContentClient['executeAuthoringDraft'] = (id, body, signal) =>
        this.decoded(
            zStaffDraftRecord,
            `/authoring-drafts/${encodeURIComponent(id)}/execute/`,
            'POST',
            body,
            signal,
        );
    readonly courseDependency: ContentClient['courseDependency'] = async (kind, id, signal) => {
        const value = await this.decoded(
            zStaffCourseDependency,
            `/course-dependencies/${kind}/${id}/`,
            'GET',
            undefined,
            signal,
        );
        if (value.step_type !== kind || value.content.release_id !== id) return this.invalid();
        return value;
    };
    readonly coursePreview: ContentClient['coursePreview'] = async (id, signal) => {
        const value = await this.decoded(
            zStaffCoursePreview,
            `/courses/${id}/`,
            'GET',
            undefined,
            signal,
        );
        if (value.release_id !== id || !validCourseContent(value)) return this.invalid();
        return value;
    };
    readonly lessonPreview: ContentClient['lessonPreview'] = async (id, signal) => {
        const value = await this.decoded(
            zStaffLessonPreview,
            `/lessons/${id}/`,
            'GET',
            undefined,
            signal,
        );
        if (value.release_id !== id) return this.invalid();
        return value;
    };
    readonly lessonCategories: ContentClient['lessonCategories'] = async (id, signal) => {
        const value = await this.decoded(
            zStaffLessonCategories,
            `/lessons/${id}/categories/`,
            'GET',
            undefined,
            signal,
        );
        if (value.release_id !== id || !validCategorySnapshots(value.category_snapshots))
            return this.invalid();
        return value;
    };
    readonly scenarios: ContentClient['scenarios'] = {
        preview: async (id, signal) => {
            const value = await this.decoded(
                zStaffScenarioPreview,
                `/scenarios/${id}/`,
                'GET',
                undefined,
                signal,
            );
            if (
                value.release_id !== id ||
                !portableTemplateJson(value) ||
                !validScenarioSpec(value.tree_spec)
            )
                return this.invalid();
            return value;
        },
    };
    readonly simulators: ContentClient['simulators'] = {
        configuration: (signal) =>
            this.decoded(
                zStaffSimulatorConfiguration,
                '/simulators/configuration/',
                'GET',
                undefined,
                signal,
            ),
        preview: async (id, signal) => {
            const value = await this.decoded(
                zStaffSimulatorPreview,
                `/simulators/${id}/`,
                'GET',
                undefined,
                signal,
            );
            if (value.release_id !== id || !validTemplateContent(value)) return this.invalid();
            return value;
        },
    };
}
