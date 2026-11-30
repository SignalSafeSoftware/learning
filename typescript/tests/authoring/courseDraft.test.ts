import { zStaffCoursePublish } from '../../src/contracts/authoring/zod.gen.js';
import { describe, it, expect } from 'vitest';
import {
    newCourseDraft,
    prepareCoursePublication,
    moveCourseStep,
    appendCourseStep,
} from '../../src/content/courseDraft.js';
import {
    validCourseContent,
    validCoursePublication,
    matchesCourseSnapshot,
} from '../../src/content/courseSnapshot.js';
import { publication, preview, entry, OP, RELEASE, STEP, COURSE } from './staffCourseFixture.js';

describe('course draft snapshot semantics', () => {
    it('copies the complete verified previous version without sharing mutable references', () => {
        const draft = newCourseDraft(preview);
        expect(draft.courseId).toBe(COURSE);
        expect(draft.version).toBe('2');
        expect(draft.steps).toEqual(preview.steps);
        expect(draft.steps).not.toBe(preview.steps);
        expect(draft.steps[0]?.content).not.toBe(preview.steps[0].content);
        const step = draft.steps[0];
        if (step === undefined) throw new Error('Missing fixture step');
        step.content.version = 9;
        expect(preview.steps[0].content.version).toBe(1);
    });
    it('prepares exact explicit identities and timestamps only once', () => {
        const draft = newCourseDraft(preview);
        draft.baselineScenario = {
            ...preview.steps[0],
            step_id: OP,
            step_type: 'baseline_test',
            required: false,
        };
        draft.finalScenario = {
            ...preview.steps[0],
            step_id: RELEASE,
            step_type: 'final_test',
            required: false,
        };
        const value = prepareCoursePublication(draft, publication.published_at, RELEASE);
        expect(value).not.toHaveProperty('operation_id');
        expect(value.release_id).toBe(RELEASE);
        expect(value.steps).toEqual(draft.steps);
        expect(value.version).toBe(2);
        expect(value.published_at).toBe(publication.published_at);
    });
    it.each(['', '0', '01', '-1', '1.0', '2147483648', 'true'])(
        'refuses invalid exact draft versions: %s',
        (version) => {
            expect(() =>
                prepareCoursePublication(
                    { ...newCourseDraft(preview), version },
                    publication.published_at,
                    RELEASE,
                ),
            ).toThrow();
        },
    );
    it('refuses cloning beyond the immutable version bound', () => {
        expect(() => newCourseDraft({ ...preview, version: 2 ** 31 - 1 })).toThrow('version limit');
    });
    it('preserves IDs and content when explicitly reordering authored steps', () => {
        const second = { ...preview.steps[0], step_id: OP, order: 10, name: 'Second' };
        const result = moveCourseStep([preview.steps[0], second], OP, -1);
        expect(result.map((step) => step.step_id)).toEqual([OP, STEP]);
        expect(result.map((step) => step.order)).toEqual([0, 10]);
        expect(preview.steps[0].order).toBe(0);
        expect(result[0]?.content).toEqual(second.content);
        expect(moveCourseStep(result, OP, -1)).toEqual(result);
        expect(moveCourseStep(result, RELEASE, 1)).toEqual(result);
    });
    it('allows repeated exact dependencies but rejects conflicting release/version provenance', () => {
        const repeat = { ...preview.steps[0], step_id: OP, order: 10 };
        expect(validCourseContent({ ...preview, steps: [preview.steps[0], repeat] })).toBe(true);
        expect(
            validCourseContent({
                ...preview,
                steps: [
                    preview.steps[0],
                    { ...repeat, content: { ...repeat.content, digest: 'b'.repeat(64) } },
                ],
            }),
        ).toBe(false);
        expect(
            validCourseContent({
                ...preview,
                steps: [
                    preview.steps[0],
                    { ...repeat, content: { ...repeat.content, release_id: OP } },
                ],
            }),
        ).toBe(false);
    });
    it('correlates all immutable catalogue metadata before version cloning', () => {
        expect(matchesCourseSnapshot(entry, preview)).toBe(true);
        expect(matchesCourseSnapshot(entry, { ...preview, digest: 'b'.repeat(64) })).toBe(false);
        expect(matchesCourseSnapshot(entry, { ...preview, course_id: OP })).toBe(false);
        expect(matchesCourseSnapshot(entry, { ...preview, name: 'Other' })).toBe(false);
    });
    it('counts Unicode codepoints in the explicit aggregate wire text bound', () => {
        const steps = Array.from({ length: 63 }, (_, index) => ({
            ...preview.steps[0],
            step_id: `${String(index).padStart(8, '0')}-0000-0000-0000-000000000000`,
            order: index,
            name: 'N',
            completion_mode: 'manual',
            description: '😀'.repeat(15000),
        }));
        expect(validCourseContent({ ...preview, steps })).toBe(true);
        const tooLarge = [
            ...steps,
            ...steps.map((step, index) => ({
                ...step,
                step_id: `${String(index + 100).padStart(8, '0')}-0000-0000-0000-000000000000`,
                order: index + 100,
            })),
        ];
        expect(validCourseContent({ ...preview, steps: tooLarge })).toBe(false);
    });
});

it('appends a step without changing existing authored gaps or mutating reference objects', () => {
    const existing = { ...preview.steps[0], order: 32766 };
    const result = appendCourseStep([existing], { ...preview.steps[0], step_id: OP });
    expect(result.map((step) => step.order)).toEqual([32766, 32767]);
    expect(result[0]).toBe(existing);
    expect(result[1]?.content).not.toBe(preview.steps[0].content);
});

it('refuses overflowing step order and count without silently reordering existing steps', () => {
    expect(() =>
        appendCourseStep([{ ...preview.steps[0], order: 32767 }], preview.steps[0]),
    ).toThrow('Reorder');
    expect(() =>
        appendCourseStep(
            Array.from({ length: 1000 }, () => preview.steps[0]),
            preview.steps[0],
        ),
    ).toThrow('1,000');
});

it('accepts exactly the aggregate Unicode codepoint bound and rejects one additional codepoint', () => {
    let remaining = 1_000_000 - 1 - 63 * 7;
    const steps = Array.from({ length: 63 }, (_, index) => {
        const count = Math.min(remaining, 16000);
        remaining -= count;
        return {
            ...preview.steps[0],
            step_id: `${String(index).padStart(8, '0')}-0000-0000-0000-000000000000`,
            order: index,
            name: 'N',
            completion_mode: 'manual',
            description: '😀'.repeat(count),
        };
    });
    expect(remaining).toBe(0);
    expect(validCourseContent({ ...preview, name: 'X', steps })).toBe(true);
    expect(validCourseContent({ ...preview, name: 'X', steps, categories: ['😀'] })).toBe(false);
    const last = steps[steps.length - 1];
    if (last === undefined) throw new Error('Missing final fixture step');
    last.description += '😀';
    expect(validCourseContent({ ...preview, name: 'X', steps })).toBe(false);
});

it('allows either assessment independently and rejects assessments inside the ordered steps', () => {
    const baseline = {
        ...publication.steps[0],
        step_id: OP,
        step_type: 'baseline_test' as const,
        required: false,
    };
    const final = {
        ...publication.steps[0],
        step_id: RELEASE,
        step_type: 'final_test' as const,
        required: false,
    };
    expect(validCoursePublication(publication)).toBe(true);
    expect(validCoursePublication({ ...publication, baseline_scenario: baseline })).toBe(true);
    expect(validCoursePublication({ ...publication, final_scenario: final })).toBe(true);
    expect(
        validCoursePublication({
            ...publication,
            baseline_scenario: baseline,
            final_scenario: final,
        }),
    ).toBe(true);
    expect(
        validCoursePublication({
            ...publication,
            baseline_scenario: { ...baseline, required: true },
        }),
    ).toBe(false);
    expect(validCoursePublication({ ...publication, steps: [baseline] })).toBe(false);
    expect(
        validCourseContent({
            ...publication,
            baseline_scenario: { ...baseline, step_id: publication.steps[0].step_id },
        }),
    ).toBe(false);
});

describe('course categories', () => {
    it('clones all selected categories independently and prefers them over the historical field', () => {
        const original = { ...preview, category: 'old', categories: ['security', 'reporting'] };
        const draft = newCourseDraft(original);
        expect(draft.categories).toEqual(['security', 'reporting']);
        draft.categories.pop();
        expect(original.categories).toEqual(['security', 'reporting']);
        expect(newCourseDraft({ ...preview, categories: [] }).categories).toEqual([]);
        expect(newCourseDraft({ ...preview, category: 'old', categories: [] }).categories).toEqual([
            'old',
        ]);
    });
    it('correlates every category in the inventory with the retained publication', () => {
        const categories = ['security', 'reporting'];
        expect(matchesCourseSnapshot({ ...entry, categories }, { ...preview, categories })).toBe(
            true,
        );
        expect(
            matchesCourseSnapshot(
                { ...entry, categories },
                { ...preview, categories: ['security'] },
            ),
        ).toBe(false);
        expect(
            matchesCourseSnapshot(
                { ...entry, category: 'security' },
                { ...preview, categories: ['security'] },
            ),
        ).toBe(true);
    });

    it('retains the original category when cloning and includes the selected key on review', () => {
        const draft = newCourseDraft({ ...preview, category: 'retained-category' });
        expect(draft.categories).toEqual(['retained-category']);
        draft.categories = ['security', 'reporting'];
        draft.baselineScenario = {
            ...preview.steps[0],
            step_id: OP,
            step_type: 'baseline_test',
            required: false,
        };
        draft.finalScenario = {
            ...preview.steps[0],
            step_id: RELEASE,
            step_type: 'final_test',
            required: false,
        };
        expect(
            prepareCoursePublication(draft, publication.published_at, RELEASE).categories,
        ).toEqual(['security', 'reporting']);
        draft.categories = [];
        expect(
            prepareCoursePublication(draft, publication.published_at, RELEASE),
        ).not.toHaveProperty('category');
    });
});

it.each([null, true, 3, '   ', '\n', '\r\n', '\u0085', 'a'.repeat(65)])(
    'rejects malformed category transport values: %j',
    (category) => {
        expect(zStaffCoursePublish.safeParse({ ...publication, category }).success).toBe(false);
    },
);

it('allows practice scenarios between selected lessons without requiring assessments', () => {
    const source = publication.steps[0];
    const command = {
        ...publication,
        steps: [
            source,
            { ...source, step_id: OP, step_type: 'practice_scenario' as const, order: 1 },
            { ...source, step_id: RELEASE, order: 2 },
        ],
    };
    expect(validCoursePublication(command)).toBe(true);
    expect(zStaffCoursePublish.safeParse(command).success).toBe(true);
});

it('recovers assessment fields from retained drafts without mixing them into learning steps', () => {
    const baseline = { ...preview.steps[0], step_id: OP, step_type: 'baseline_test' as const };
    const final = {
        ...preview.steps[0],
        step_id: RELEASE,
        step_type: 'final_test' as const,
        order: 2,
    };
    const draft = newCourseDraft({
        ...preview,
        steps: [baseline, { ...preview.steps[0], order: 1 }, final],
    });
    expect(draft.steps).toEqual([{ ...preview.steps[0], order: 1 }]);
    expect(draft.baselineScenario).toMatchObject({ step_id: OP, required: false });
    expect(draft.finalScenario).toMatchObject({ step_id: RELEASE, required: false });
    expect(draft.baselineScenario?.content).not.toBe(baseline.content);
    expect(baseline.required).toBe(true);
});

it('preserves Markdown course descriptions through versioning and publication', () => {
    const source = { ...preview, description: '# Overview\n\n**Safe** content.' };
    const draft = newCourseDraft(source);
    expect(draft.description).toBe(source.description);
    const publication = prepareCoursePublication(draft, '2026-01-01T00:00:00Z', OP);
    expect(publication.description).toBe(source.description);
    expect(
        matchesCourseSnapshot(
            { ...entry, description: source.description },
            { ...preview, description: 'Changed' },
        ),
    ).toBe(false);
});

it('allocates a new course and appends its first exact step', () => {
    const fresh = newCourseDraft();
    expect(fresh.version).toBe('1');
    expect(fresh.steps).toEqual([]);
    expect(fresh.baselineScenario).toBeNull();
    expect(fresh.finalScenario).toBeNull();
    expect(appendCourseStep([], preview.steps[0])[0]?.order).toBe(0);
    expect(moveCourseStep([preview.steps[0]], STEP, 1)).toEqual([preview.steps[0]]);
    expect(validCoursePublication({ ...publication, steps: [] })).toBe(false);
    expect(validCoursePublication({ ...publication, name: 'x'.repeat(1_000_001) })).toBe(false);
    const retained = preview.steps[0];
    expect(
        validCourseContent({
            ...publication,
            steps: [
                { ...retained, step_type: 'baseline_sim' },
                { ...retained, step_id: OP, order: 1, step_type: 'post_sim' },
            ],
        }),
    ).toBe(true);
});

it('leaves an incomplete sparse neighbor untouched while reordering', () => {
    const steps = [preview.steps[0]];
    steps.length = 2;
    expect(moveCourseStep(steps, STEP, 1)).toEqual([...steps]);
});
