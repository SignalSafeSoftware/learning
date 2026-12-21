import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Compare against a fresh, unsharded discovery on the same Node runtime. Test
// titles need not be unique for parameterised cases, but file paths must be.
export function verifyResults(files, results) {
    const expected = files.map(({ file }) => file).sort();
    assert.ok(expected.length > 0, 'No React tests discovered');
    assert.equal(new Set(expected).size, expected.length, 'Duplicate React file in discovery');
    assert.deepEqual(
        results.testResults.map(({ name }) => name).sort(),
        expected,
        'Every React test file must run exactly once',
    );
    let count = 0;
    for (const suite of results.testResults) {
        assert.equal(suite.status, 'passed', suite.name);
        assert.ok(suite.assertionResults.length > 0, suite.name);
        for (const test of suite.assertionResults) {
            assert.equal(test.status, 'passed', test.fullName);
            count++;
        }
    }
    assert.equal(results.numTotalTests, count);
    assert.equal(results.numPassedTests, count);
    assert.equal(results.success, true);
    return count;
}

if (import.meta.main) {
    const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
    const files = read(process.argv[2]);
    const count = verifyResults(files, read(process.argv[3]));
    console.log(`Verified ${count} passing React tests across all ${files.length} files`);
}
