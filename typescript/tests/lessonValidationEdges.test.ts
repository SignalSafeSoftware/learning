import { describe, expect, it } from 'vitest';
import { validateLessonContent } from '../src/lessonContentValidation.js';
import {
    parseOrderedListItem,
    parseQuotedAttributes,
    isMarkdownHeadingWithTrailingSpace,
} from '../src/markdown.js';

describe('authored dynamic block boundaries', () => {
    it.each([
        [':::checkpoint :::', 'question="..."'],
        [':::checkpoint question="Q" :::', 'options="...|..."'],
        [':::checkpoint question="Q" options="A|B" :::', 'answer="..."'],
        [':::checkpoint question="Q" options=" | " answer="A" :::', 'at least 2'],
        [':::sim_ref :::', 'channel must be'],
        [':::sim_ref channel="sms" :::', 'numeric run id'],
        [':::scenario_ref scenario_id="bad.id" label="Scenario" :::', 'alphanumeric'],
        [':::scenario_ref :::', 'scenario_id="..."'],
    ])('rejects %s at the first failing field', (markdown, message) => {
        const result = validateLessonContent(markdown);
        expect(result.errors).toHaveLength(1);
        expect(result.errors[0]).toContain(message);
    });

    it('allows checkpoints without optional identifiers and keeps warning order unique', () => {
        expect(
            validateLessonContent(':::checkpoint question="Q" options=" A | B " answer="A" :::'),
        ).toEqual({ errors: [], warnings: [] });
        const markdown =
            '# Title \n# Other \n:::checkpoint id="a" question="Q" options="A|B" answer="A" :::\n:::checkpoint id="a" question="Q" options="A|B" answer="B" :::';
        const warnings = validateLessonContent(markdown).warnings;
        expect(warnings).toHaveLength(5);
        expect(new Set(warnings).size).toBe(warnings.length);
        expect(warnings.at(-1)).toBe('Trailing whitespace on line(s) 1, 2.');
    });

    it('retains the established empty result for nullish JavaScript input', () => {
        expect(Reflect.apply(validateLessonContent, undefined, [null])).toEqual({
            errors: [],
            warnings: [],
        });
        expect(Reflect.apply(validateLessonContent, undefined, [undefined])).toEqual({
            errors: [],
            warnings: [],
        });
    });

    it('retains permissive unterminated quoted values and rejects incomplete list/heading markers', () => {
        expect(parseQuotedAttributes('label=" unfinished', new Set(['label']))).toEqual({
            label: 'unfinished',
        });
        expect(isMarkdownHeadingWithTrailingSpace('#')).toBe(false);
        expect(parseOrderedListItem('1')).toBeNull();
        expect(parseOrderedListItem('1.')).toBeNull();
        expect(parseOrderedListItem('1.x')).toBeNull();
    });
});
