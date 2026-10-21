import { describe, expect, it } from 'vitest';
import { validateLessonContent } from '../src/lessonContentValidation.js';

describe('validateLessonContent', () => {
    it('accepts valid checkpoint, sim_ref, and scenario_ref blocks', () => {
        const markdown = [
            '# Lesson title',
            ':::checkpoint id="cp_1" question="Ready?" options="Yes|No" answer="Yes" :::',
            ':::sim_ref channel="email" run_id="42" label="Simulation" :::',
            ':::scenario_ref scenario_id="scenario_1" label="Scenario" :::',
        ].join('\n');

        expect(validateLessonContent(markdown)).toEqual({
            errors: [],
            warnings: [],
        });
    });

    it('reports invalid dynamic block lines as errors', () => {
        const markdown = ':::checkpoint question="Missing closer"';
        const result = validateLessonContent(markdown);

        expect(result.errors).toEqual([
            'Line 1: Unclosed or invalid dynamic block. Use :::type attr="val" ... ::: on one line (checkpoint, sim_ref, or scenario_ref).',
        ]);
    });

    it('reports duplicate checkpoint ids and markdown warnings', () => {
        const markdown = [
            '# Title',
            '# Another title',
            ':::checkpoint id="dup" question="Q1" options="A|B" answer="A" :::',
            ':::checkpoint id="dup" question="Q2" options="A|B" answer="B" :::',
            '## ',
            'Trailing whitespace here ',
        ].join('\n');

        const result = validateLessonContent(markdown);

        expect(result.errors).toEqual([]);
        expect(result.warnings).toContain(
            'Checkpoint id "dup" is repeated on lines 3, 4. Use unique ids.',
        );
        expect(result.warnings).toContain(
            'Multiple H1 headings (2). Consider using a single H1 for the title.',
        );
        expect(result.warnings).toContain('Line 5: Empty heading. Add heading text.');
        expect(result.warnings).toContain('Trailing whitespace on line(s) 5, 6.');
    });

    it('strips html tags before validating lesson content', () => {
        const markdown = '<p>:::scenario_ref scenario_id="scenario_1" label="Scenario" :::</p>';

        expect(validateLessonContent(markdown)).toEqual({
            errors: [],
            warnings: [],
        });
    });

    it('reports checkpoint validation errors', () => {
        const result = validateLessonContent(
            ':::checkpoint id="cp" question="Q?" options="Only" answer="Only" :::',
        );

        expect(result.errors).toContain(
            'Line 1: Checkpoint options must have at least 2 pipe-separated choices.',
        );
    });

    it('reports invalid sim_ref channel', () => {
        const result = validateLessonContent(
            ':::sim_ref channel="fax" run_id="42" label="Sim" :::',
        );

        expect(result.errors).toContain('Line 1: sim_ref channel must be email, sms, or browser.');
    });

    it('reports invalid sim_ref run_id', () => {
        const result = validateLessonContent(
            ':::sim_ref channel="email" run_id="abc" label="Sim" :::',
        );

        expect(result.errors).toContain('Line 1: sim_ref run_id must be a numeric run id.');
    });

    it('reports scenario_ref missing label', () => {
        const result = validateLessonContent(':::scenario_ref scenario_id="s1" :::');

        expect(result.errors).toContain('Line 1: scenario_ref must have label="...".');
    });

    it('reports scenario_ref missing scenario id', () => {
        const result = validateLessonContent(':::scenario_ref label="Scenario" :::');

        expect(result.errors).toContain('Line 1: scenario_ref must have scenario_id="...".');
    });

    it('reports checkpoint answer mismatch', () => {
        const result = validateLessonContent(
            ':::checkpoint id="cp" question="Q?" options="A|B" answer="C" :::',
        );

        expect(result.errors).toContain(
            'Line 1: Checkpoint answer must exactly match one of the options.',
        );
    });

    it('reports unknown dynamic block types', () => {
        const result = validateLessonContent(':::unknown_type foo="bar" :::');

        expect(result.errors).toContain(
            'Line 1: Unknown dynamic block type "unknown_type". Use :::checkpoint, :::sim_ref, or :::scenario_ref.',
        );
    });

    it('warns on long lines', () => {
        const longLine = 'x'.repeat(201);
        const result = validateLessonContent(longLine);

        expect(result.warnings).toContain('Line 1: Line longer than 200 characters (201).');
    });

    it('does not apply checkpoint rules to other block types', () => {
        const result = validateLessonContent(
            ':::sim_ref channel="email" run_id="42" label="Sim" :::',
        );

        expect(result.errors).toEqual([]);
    });

    it('reports invalid checkpoint id format', () => {
        const result = validateLessonContent(
            ':::checkpoint id="bad id" question="Q?" options="A|B" answer="A" :::',
        );

        expect(result.errors).toContain(
            'Line 1: Checkpoint id must be alphanumeric, dashes, or underscores only.',
        );
    });

    it('warns on trailing tab characters', () => {
        const result = validateLessonContent('Line with tab\t');

        expect(result.warnings).toContain('Trailing whitespace on line(s) 1.');
    });

    it('warns on heading trailing spaces and summarizes many trailing lines', () => {
        const markdown = ['# Heading ', 'line 2 ', 'line 3 ', 'line 4 '].join('\n');
        const result = validateLessonContent(markdown);

        expect(result.warnings).toContain('Line 1: Trailing whitespace after heading.');
        expect(result.warnings).toContain('Trailing whitespace on 4 lines (e.g. 1, 2).');
    });
});
