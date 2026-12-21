import assert from 'node:assert/strict';
import { EDITOR_THEMES } from '@signalsafe/content-editor-react/editorThemes';

const contrast = 'lesson-controls-contrast.spec.ts';
// Rounded mean seconds per case from Learning verification runs 6–8. Unlisted files
// cost about four seconds. These are scheduling weights, never timeout budgets.
const seconds = new Map([
    [contrast, 16],
    ['lesson-picker.spec.ts', 20],
    ['lesson-regressions.spec.ts', 12],
    ['lesson-model-regressions.spec.ts', 10],
    ['outcome-catalog.spec.ts', 9],
]);

function cases(suites, path = []) {
    return suites.flatMap((suite) => {
        const titles = [...path, suite.title];
        return [
            ...suite.specs.map((spec) => ({
                ...spec,
                selector: [...titles, spec.title].join(' › '),
            })),
            ...cases(suite.suites ?? [], titles),
        ];
    });
}

export function plan(report) {
    const inventory = cases(report.suites);
    assert.ok(inventory.length >= 107, 'Missing cases from the 107-test Learning browser suite');
    assert.equal(new Set(inventory.map((spec) => spec.selector)).size, inventory.length);
    assert.equal(new Set(EDITOR_THEMES).size, 10);
    const variants = EDITOR_THEMES.flatMap((theme) => [`${theme} light`, `${theme} dark`]);
    const matrix = inventory.filter((spec) => spec.file === contrast);
    assert.deepEqual(matrix.map((spec) => spec.title.split(':')[0]).sort(), variants.sort());

    const inspectors = inventory.filter(
        (spec) =>
            spec.file === 'lesson-regressions.spec.ts' && spec.title.includes(': lesson inspector'),
    );
    assert.deepEqual(
        inspectors.map((spec) => spec.title.split(':')[0]).sort(),
        [...EDITOR_THEMES].sort(),
    );

    // Distribute the contrast matrix evenly first, then assign the longest remaining
    // cases to the lightest shard. Break ties by selector for deterministic scheduling.
    const weight = (spec) => seconds.get(spec.file) ?? 4;
    inventory.sort(
        (a, b) =>
            Number(b.file === contrast) - Number(a.file === contrast) ||
            weight(b) - weight(a) ||
            a.selector.localeCompare(b.selector, 'en'),
    );
    const shards = Array.from({ length: 4 }, () => ({ selectors: [], load: 0 }));
    for (const spec of inventory) {
        const target = shards.reduce((a, b) => (b.load < a.load ? b : a));
        target.selectors.push(spec.selector);
        target.load += weight(spec);
    }
    return shards.map((shard) => shard.selectors);
}

export function verify(selected, report) {
    const executed = cases(report.suites);
    assert.deepEqual(executed.map((spec) => spec.selector).sort(), [...selected].sort());
    for (const { selector, file, tests } of executed) {
        assert.equal(tests.length, 1, selector);
        const [test] = tests;
        assert.equal(test.expectedStatus, 'passed', selector);
        assert.equal(test.results.length, 1, selector);
        const [result] = test.results;
        assert.equal(result.status, 'passed', selector);
        if (file === contrast) {
            assert.deepEqual(
                result.steps.map((step) => step.title),
                ['375px', '576px', '768px', '992px', '1200px', '1400px'],
                selector,
            );
        }
    }
}
