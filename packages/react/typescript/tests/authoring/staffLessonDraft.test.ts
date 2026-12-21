// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { lessonDraft, lessonCommand } from '../../src/lessons/lessonDraft.js';
import { preview } from './staffLessonFixture.js';

describe('local lesson draft adapter', () => {
    it('preserves exact authored text, zero minutes and logical identity across versions', () => {
        const draft = lessonDraft(preview);
        expect(draft.version).toBe('2');
        expect(draft.minutes).toBe('0');
        const command = lessonCommand(
            { ...draft, content_markdown: '  # Exact\n\nText.  \n' },
            preview,
        );
        expect(command.lesson_id).toBe(preview.lesson_id);
        expect(command.release_id).not.toBe(preview.release_id);
        expect('00000000-0000-0000-0000-000000000099').not.toBe(command.release_id);
        expect(command.content_markdown).toBe('  # Exact\n\nText.  \n');
        expect(command.published_at).toBe(command.content_updated_at);
        expect(preview.version).toBe(1);
    });
    it('preserves multiple categories and upgrades old selections', () => {
        const draft = lessonDraft(preview);
        expect(draft.categories).toEqual([preview.category]);
        const command = lessonCommand({ ...draft, categories: ['security', 'verification'] });
        expect(command.categories).toEqual(['security', 'verification']);
        expect(command.category).toBe('');
    });
    it('uses explicit null for unspecified duration and distinct generated identities', () => {
        const command = lessonCommand({ ...lessonDraft(preview), minutes: '' });
        expect(command.estimated_minutes).toBeNull();
        expect(
            new Set(['00000000-0000-0000-0000-000000000099', command.release_id, command.lesson_id])
                .size,
        ).toBe(3);
    });
    it.each([
        { version: '' },
        { version: '01' },
        { version: '1.0' },
        { version: '1e2' },
        { version: '0' },
        { version: '2147483648' },
        { version: 'Infinity' },
        { minutes: '00' },
        { minutes: '1.5' },
        { minutes: '-1' },
        { minutes: '32768' },
        { minutes: ' 1' },
        { minutes: 'NaN' },
        { title: ' ' },
        { key: '\t' },
        { categories: ['\n'] },
        { content_json_text: '{"version":true}' },
        { title: 'x'.repeat(201) },
        { categories: ['x'.repeat(65)] },
        { key: 'x'.repeat(51) },
        { short_takeaway: 'x'.repeat(201) },
        { description: 'x'.repeat(16001) },
        { summary: 'x'.repeat(32001) },
        { content_markdown: 'x'.repeat(1000001) },
    ])('rejects invalid form values using exact parsing and generated bounds: %j', (patch) => {
        expect(() => lessonCommand({ ...lessonDraft(preview), ...patch })).toThrow();
    });
    it('does not silently insert nullable or old publication metadata into a draft', () => {
        const draft = lessonDraft({ ...preview, estimated_minutes: null });
        expect(draft.minutes).toBe('');
        expect(draft).not.toHaveProperty('published_at');
        expect(draft).not.toHaveProperty('digest');
        expect(draft).not.toHaveProperty('operation_id');
    });
    it('keeps fresh timestamps out of retained commands after construction', () => {
        const time = vi
            .spyOn(Date.prototype, 'toISOString')
            .mockReturnValue('2026-10-16T01:00:00.000Z');
        try {
            const body = lessonCommand(lessonDraft(preview));
            time.mockReturnValue('2026-10-16T02:00:00.000Z');
            expect(body.published_at).toBe('2026-10-16T01:00:00.000Z');
        } finally {
            time.mockRestore();
        }
    });
});

it('restores all categories from a retained lesson draft', () => {
    const source = { ...preview, categories: ['security', 'verification'] };
    const draft = lessonDraft(source);
    expect(draft.categories).toEqual(source.categories);
    draft.categories.pop();
    expect(source.categories).toEqual(['security', 'verification']);
    expect(lessonCommand({ ...draft, categories: [] }).categories).toEqual([]);
});
