import { describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import { readCustomTemplates } from '../../src/lessons/editor/CustomTemplateMenu.js';
import { createSlideDocument } from '../../src/lessons/editor/slideDocument.js';

function library(id: unknown): string {
    const document = createSlideDocument();
    const slide = document.lesson.slides[0];
    if (!slide) throw new Error('Missing UUID fixture slide');
    return JSON.stringify({
        version: 1,
        templates: [
            { id, name: 'Saved UUID boundary', slide, content: document.content[slide.id] },
        ],
    });
}

const validIds = [
    '00000000-0000-0000-0000-000000000000',
    'ffffffff-ffff-ffff-ffff-ffffffffffff',
    ...Array.from({ length: 8 }, (_, index) => `123e4567-e89b-${index + 1}2d3-a456-426614174000`),
    '123E4567-E89B-42D3-A456-426614174000',
];

describe('persisted custom-template UUID boundary', () => {
    it.each(validIds)('retains accepted UUID %s without changing its case', (id) => {
        const templates = readCustomTemplates(library(id));
        expect(templates).toHaveLength(1);
        expect(templates[0]?.id).toBe(id);
    });

    it.each([
        '',
        'not-a-uuid',
        '123e4567-e89b-02d3-a456-426614174000',
        '123e4567-e89b-92d3-a456-426614174000',
        '123e4567-e89b-42d3-7456-426614174000',
        '123e4567e89b42d3a456426614174000',
        ' 123e4567-e89b-42d3-a456-426614174000',
        '123e4567-e89b-42d3-a456-426614174000 ',
        '123e4567-e89b-42d3-a456-426614174000\n',
    ])('rejects malformed stored UUID %j at the original library path', (id) => {
        expect(() => readCustomTemplates(library(id))).toThrow(ZodError);
        try {
            readCustomTemplates(library(id));
        } catch (error) {
            if (!(error instanceof ZodError)) throw error;
            expect(error.issues).toHaveLength(1);
            expect(error.issues[0]).toMatchObject({
                code: 'invalid_format',
                format: 'uuid',
                message: 'Invalid UUID',
                path: ['templates', 0, 'id'],
            });
        }
    });

    it.each([undefined, null, 0, false, [], {}])('rejects non-string stored identity %j', (id) => {
        expect(() => readCustomTemplates(library(id))).toThrow(ZodError);
        try {
            readCustomTemplates(library(id));
        } catch (error) {
            if (!(error instanceof ZodError)) throw error;
            expect(error.issues).toHaveLength(1);
            expect(error.issues[0]).toMatchObject({
                code: 'invalid_type',
                expected: 'string',
                path: ['templates', 0, 'id'],
            });
        }
    });
});
