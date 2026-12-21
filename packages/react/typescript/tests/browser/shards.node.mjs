import assert from 'node:assert/strict';
import test from 'node:test';
import { EDITOR_THEMES } from '@signalsafe/content-editor-react/editorThemes';
import { plan, verify } from './shards.mjs';

function suite(file, titles) {
    return { title: file, specs: titles.map((title) => ({ file, title })) };
}

const contrast = 'lesson-controls-contrast.spec.ts';
const matrix = suite(
    contrast,
    EDITOR_THEMES.flatMap((theme) => [`${theme} light: contrast`, `${theme} dark: contrast`]),
);
const lesson = suite('lesson-regressions.spec.ts', [
    ...EDITOR_THEMES.map((theme) => `${theme}: lesson inspector`),
    ...Array.from({ length: 21 }, (_, i) => `lesson ${i}`),
]);
const other = suite(
    'showcase.spec.ts',
    Array.from({ length: 56 }, (_, i) => `case ${i}`),
);

test('all browser tests, including new tests, are assigned exactly once across runners', () => {
    const suites = [matrix, lesson, other, suite('new.spec.ts', ['one more'])];
    const shards = plan({ suites });
    assert.deepEqual(shards, plan({ suites: suites.toReversed() }));
    assert.equal(shards.length, 4);
    assert.deepEqual(
        shards.flat().sort(),
        suites.flatMap((s) => s.specs.map((spec) => `${s.title} › ${spec.title}`)).sort(),
    );
    for (const shard of shards) {
        assert.equal(shard.filter((item) => item.startsWith(contrast)).length, 5);
        const lessons = shard.filter((item) => item.startsWith(lesson.title));
        assert.ok(lessons.length === 7 || lessons.length === 8);
    }
});

test('discovery rejects missing theme combinations, duplicate cases or incomplete inventory', () => {
    const extra = suite('new.spec.ts', ['new']);
    assert.throws(() => plan({ suites: [matrix, lesson] }));
    assert.throws(() => plan({ suites: [matrix, lesson, other, other] }));
    for (const source of [matrix, lesson]) {
        const copy = structuredClone([matrix, lesson, other, extra]);
        copy.find((s) => s.title === source.title).specs.shift();
        assert.throws(() => plan({ suites: copy }));
    }
});

test('a scheduled contrast test must pass exactly once at all six widths', () => {
    const specs = matrix.specs.slice(0, 1);
    const selected = [`${contrast} › ${specs[0].title}`];
    const steps = ['375px', '576px', '768px', '992px', '1200px', '1400px'].map((title) => ({
        title,
    }));
    const pass = { status: 'passed', steps };
    function report(results) {
        return {
            suites: [
                {
                    title: contrast,
                    specs: [{ ...specs[0], tests: [{ expectedStatus: 'passed', results }] }],
                },
            ],
        };
    }
    verify(selected, report([pass]));
    assert.throws(() => verify(selected, { suites: [] }));
    assert.throws(() => verify(selected, report([])));
    assert.throws(() => verify(selected, report([pass, pass])));
    assert.throws(() => verify(selected, report([{ ...pass, status: 'skipped' }])));
    assert.throws(() => verify(selected, report([{ ...pass, steps: steps.slice(1) }])));
});
