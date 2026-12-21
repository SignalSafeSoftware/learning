import { contentCategories } from '@signalsafe/learning-core/content/categories';
import { slideDocumentSchema, slideMarkdown } from './editor/slideDocument.js';
import { authoringUuid } from '@signalsafe/content-editor-react/authoringUuid';
import type {
    StaffLessonPreview,
    StaffLessonDraftInput,
    StaffLessonPublishWithCategoriesInput,
} from '@signalsafe/learning-core/contracts/authoring/types';
import { zStaffLessonPublishWithCategoriesInput } from '@signalsafe/learning-core/contracts/authoring/zod';

type TextField =
    | 'key'
    | 'title'
    | 'short_takeaway'
    | 'description'
    | 'category'
    | 'summary'
    | 'content_markdown'
    | 'content_json';
export type LessonDraft = Pick<StaffLessonPublishWithCategoriesInput, TextField> & {
    categories: string[];
    content_json_text: string;
    version: string;
    minutes: string;
};
export const MAX_LESSON_VERSION = 2147483647;
export function lessonDraft(source?: StaffLessonPreview): LessonDraft {
    return {
        content_json: source?.content_json ?? null,
        content_json_text: source?.content_json ? JSON.stringify(source.content_json, null, 2) : '',
        key: source?.key ?? '',
        title: source?.title ?? '',
        short_takeaway: source?.short_takeaway ?? '',
        description: source?.description ?? '',
        category: source?.category ?? '',
        categories: contentCategories(source ?? {}),
        summary: source?.summary ?? '',
        content_markdown: source?.content_markdown ?? '',
        version: String(source ? source.version + 1 : 1),
        minutes: source?.estimated_minutes == null ? '' : String(source.estimated_minutes),
    };
}
function integer(value: string, nullable: boolean): number | null {
    if (nullable && value === '') return null;
    if (!/^(?:0|[1-9]\d*)$/.test(value))
        throw new Error('Enter whole numbers without leading zeros.');
    return Number(value);
}
export function lessonCommand(
    draft: LessonDraft,
    source?: StaffLessonPreview,
): StaffLessonPublishWithCategoriesInput {
    if ([draft.key, draft.title].some((value) => !value.trim()))
        throw new Error('Lesson key and title must contain text.');
    const { minutes, version, content_json_text, ...content } = draft;
    const content_json = content_json_text
        ? slideDocumentSchema.parse(JSON.parse(content_json_text))
        : content.content_json;
    if (content_json) content.content_markdown = slideMarkdown(content_json);

    const now = new Date().toISOString();
    return zStaffLessonPublishWithCategoriesInput.parse({
        ...content,
        category_snapshots: [],
        category: '',
        content_json,
        version: integer(version, false),
        estimated_minutes: integer(minutes, true),
        release_id: authoringUuid(),
        lesson_id: source?.lesson_id ?? authoringUuid(),
        published_at: now,
        content_updated_at: now,
    });
}

/** Restore editable fields without copying persistence metadata into publication input. */
export function restoreLessonDraft(document: StaffLessonDraftInput): LessonDraft {
    return {
        content_json: document.content_json ?? null,
        content_json_text:
            document.content_json_text ??
            (document.content_json ? JSON.stringify(document.content_json, null, 2) : ''),
        key: document.key,
        title: document.title,
        short_takeaway: document.short_takeaway,
        description: document.description,
        category: document.category ?? '',
        categories: contentCategories(document),
        summary: document.summary,
        content_markdown: document.content_markdown,
        version: document.version,
        minutes: document.minutes,
    };
}
