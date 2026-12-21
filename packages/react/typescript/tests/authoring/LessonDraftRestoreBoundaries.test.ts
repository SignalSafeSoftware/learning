// @vitest-environment node
import { expect, it } from 'vitest';
import type { StaffLessonDraftInput } from '@signalsafe/learning-core/contracts/authoring/types';
import { zStaffLessonDraftInput } from '@signalsafe/learning-core/contracts/authoring/zod';
import { lessonCommand, lessonDraft, restoreLessonDraft } from '../../src/lessons/lessonDraft.js';
import { createSlideDocument, slideMarkdown } from '../../src/lessons/editor/slideDocument.js';
import { preview } from './staffLessonFixture.js';

function saved(overrides: Partial<StaffLessonDraftInput> = {}) {
    return zStaffLessonDraftInput.parse({
        kind: 'lesson',
        key: 'restored',
        title: 'Retained lesson',
        short_takeaway: 'Takeaway',
        description: 'Description',
        summary: 'Summary',
        content_markdown: 'Retained markdown',
        version: '4',
        minutes: '0',
        source_release_id: null,
        category_snapshots: [],
        ...overrides,
    });
}

it('restores a minimal validated draft with empty optional categories and JSON', () => {
    const result = restoreLessonDraft(saved());
    expect(result).toEqual({
        content_json: null,
        content_json_text: '',
        key: 'restored',
        title: 'Retained lesson',
        short_takeaway: 'Takeaway',
        description: 'Description',
        category: '',
        categories: [],
        summary: 'Summary',
        content_markdown: 'Retained markdown',
        version: '4',
        minutes: '0',
    });
    expect(result).not.toHaveProperty('source_release_id');
    expect(result).not.toHaveProperty('category_snapshots');
});

it('regenerates absent saved JSON text from validated structured content', () => {
    const document = createSlideDocument();
    const input = saved({ content_json: document, category: 'security' });
    const result = restoreLessonDraft(input);
    expect(result.content_json).toEqual(document);
    expect(result.content_json_text).toBe(JSON.stringify(input.content_json, null, 2));
    expect(result.category).toBe('security');
    expect(result.categories).toEqual(['security']);
});

it.each(['', 'Retain an unfinished JSON edit'])(
    'preserves explicit saved JSON text %j over structured content',
    (text) => {
        const input = saved({
            content_json: createSlideDocument(),
            content_json_text: text,
            categories: ['security', 'verification'],
            minutes: '',
        });
        const result = restoreLessonDraft(input);
        expect(result.content_json_text).toBe(text);
        expect(result.content_json).toEqual(input.content_json);
        expect(result.categories).toEqual(['security', 'verification']);
        expect(result.minutes).toBe('');
    },
);

it('restores explicit null JSON and text without inventing a slide document', () => {
    const result = restoreLessonDraft(
        saved({ content_json: null, content_json_text: null, category: '' }),
    );
    expect(result.content_json).toBeNull();
    expect(result.content_json_text).toBe('');
    expect(result.categories).toEqual([]);
});

it('retains zero duration while treating a nullable source duration as unspecified', () => {
    expect(lessonDraft(preview).minutes).toBe('0');
    expect(lessonDraft({ ...preview, estimated_minutes: null }).minutes).toBe('');
    expect(lessonDraft().minutes).toBe('');
});

it('projects structured released content into the next editable version', () => {
    const document = createSlideDocument();
    const result = lessonDraft({ ...preview, content_json: document });
    expect(result.content_json).toEqual(document);
    expect(result.content_json_text).toBe(JSON.stringify(document, null, 2));
    expect(result.version).toBe(String(preview.version + 1));
    expect(result.content_markdown).toBe(preview.content_markdown);
});

it.each(['structured', 'source'] as const)(
    'derives publication markdown from %s slide content without changing the draft',
    (format) => {
        const document = createSlideDocument();
        const draft = {
            ...lessonDraft(preview),
            content_json: document,
            content_json_text: format === 'source' ? JSON.stringify(document) : '',
        };
        const command = lessonCommand(draft, preview);
        expect(command.content_json).toEqual(document);
        expect(command.content_markdown).toBe(slideMarkdown(document));
        expect(draft.content_markdown).toBe(preview.content_markdown);
        expect(command.lesson_id).toBe(preview.lesson_id);
    },
);
