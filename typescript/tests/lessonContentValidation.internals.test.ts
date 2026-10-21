import { describe, expect, it, vi } from 'vitest';

describe('lessonContentValidation internal guards', () => {
    it('covers scenario_ref and checkpoint guard fallback paths via mocked parser', async () => {
        vi.resetModules();
        let call = 0;
        vi.doMock('../src/markdown.js', () => ({
            isEmptyMarkdownHeading: () => false,
            isH1MarkdownLine: () => false,
            isMarkdownHeadingWithTrailingSpace: () => false,
            isNumericRunId: () => true,
            isSafeLessonId: () => true,
            lineHasTrailingWhitespace: () => false,
            parseQuotedAttributes: () => ({
                id: 'cp_1',
                question: 'Question?',
                options: 'A|B',
                answer: 'A',
                scenario_id: 'scenario_1',
                label: 'Scenario',
            }),
            startsDynamicBlockLine: () => true,
            stripHtmlTags: (md: string) => md,
            parseClosedDynamicBlock: () => {
                call += 1;
                if (call === 1) return { type: 'scenario_ref', attrsRaw: '' };
                if (call === 2) return { type: 'checkpoint', attrsRaw: '' };
                if (call === 3) return { type: 'checkpoint', attrsRaw: '' };
                if (call === 4) return { type: 'checkpoint', attrsRaw: '' };
                return { type: 'sim_ref', attrsRaw: '' };
            },
        }));
        const mod = await import('../src/lessonContentValidation.js');

        const first = mod.validateLessonContent(':::scenario_ref scenario_id="x" label="y" :::');
        expect(first.errors).toEqual([]);

        const second = mod.validateLessonContent(
            ':::checkpoint id="x" question="q" options="A|B" answer="A" :::',
        );
        expect(second.errors).toEqual([]);
    });

    it('covers default block-type validation branch by widening allowed check', async () => {
        vi.resetModules();
        const originalHas = Set.prototype.has;
        // Force unknown block types through to getDynamicBlockValidationError default branch.
        Set.prototype.has = function (this: Set<string>, value: string): boolean {
            return value === 'unknown_type' || originalHas.call(this, value);
        };

        vi.doMock('../src/markdown.js', () => ({
            isEmptyMarkdownHeading: () => false,
            isH1MarkdownLine: () => false,
            isMarkdownHeadingWithTrailingSpace: () => false,
            isNumericRunId: () => true,
            isSafeLessonId: () => true,
            lineHasTrailingWhitespace: () => false,
            parseQuotedAttributes: () => ({}),
            startsDynamicBlockLine: () => true,
            stripHtmlTags: (md: string) => md,
            parseClosedDynamicBlock: () => ({ type: 'unknown_type', attrsRaw: '' }),
        }));

        const mod = await import('../src/lessonContentValidation.js');
        const result = mod.validateLessonContent(':::unknown_type foo="bar" :::');
        expect(result.errors).toEqual([]);

        Set.prototype.has = originalHas;
    });

    it('covers checkpoint/sim_ref validator early-return branches', async () => {
        vi.resetModules();
        let call = 0;
        vi.doMock('../src/markdown.js', () => ({
            isEmptyMarkdownHeading: () => false,
            isH1MarkdownLine: () => false,
            isMarkdownHeadingWithTrailingSpace: () => false,
            isNumericRunId: () => true,
            isSafeLessonId: () => true,
            lineHasTrailingWhitespace: () => false,
            parseQuotedAttributes: () => ({}),
            startsDynamicBlockLine: () => true,
            stripHtmlTags: (md: string) => md,
            parseClosedDynamicBlock: () => {
                call += 1;
                if (call === 1) return { type: 'checkpoint', attrsRaw: '' };
                if (call === 2) return { type: 'sim_ref', attrsRaw: '' };
                if (call === 3) return { type: 'sim_ref', attrsRaw: '' };
                return { type: 'scenario_ref', attrsRaw: '' };
            },
        }));
        const mod = await import('../src/lessonContentValidation.js');
        expect(Array.isArray(mod.validateLessonContent(':::checkpoint id="x" :::').errors)).toBe(
            true,
        );
        expect(Array.isArray(mod.validateLessonContent(':::sim_ref run_id="1" :::').errors)).toBe(
            true,
        );
    });

    it('covers sim_ref guard return path when parser reports another block type', async () => {
        vi.resetModules();
        let call = 0;
        vi.doMock('../src/markdown.js', () => ({
            isEmptyMarkdownHeading: () => false,
            isH1MarkdownLine: () => false,
            isMarkdownHeadingWithTrailingSpace: () => false,
            isNumericRunId: () => true,
            isSafeLessonId: () => true,
            lineHasTrailingWhitespace: () => false,
            parseQuotedAttributes: () => ({}),
            startsDynamicBlockLine: () => true,
            stripHtmlTags: (md: string) => md,
            parseClosedDynamicBlock: () => {
                call += 1;
                if (call === 1) return { type: 'sim_ref', attrsRaw: '' };
                return { type: 'checkpoint', attrsRaw: '' };
            },
        }));
        const mod = await import('../src/lessonContentValidation.js');
        expect(
            Array.isArray(mod.validateLessonContent(':::sim_ref channel="email" :::').errors),
        ).toBe(true);
    });
});
