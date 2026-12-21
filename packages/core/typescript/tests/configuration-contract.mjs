import assert from 'node:assert/strict';
import { test } from 'node:test';
import main from '../vitest.config.ts';
import generated from '../vitest.contract-coverage.config.ts';

test('runtime, tooling and generated validators retain complete per-file coverage', () => {
    const thresholds = {
        statements: 100,
        branches: 100,
        functions: 100,
        lines: 100,
        perFile: true,
    };
    assert.deepEqual(main.test.coverage.thresholds, thresholds);
    assert.deepEqual(generated.test.coverage.thresholds, thresholds);
    assert.equal(main.test.coverage.provider, 'v8');
    assert.equal(generated.test.coverage.provider, 'v8');
    assert.equal(main.test.coverage.allowExternal, true);
    assert.deepEqual(main.test.coverage.include, [
        'src/**/*.ts',
        'scripts/**/*.mjs',
        '../scripts/**/*.mjs',
    ]);
    assert.deepEqual(main.test.coverage.exclude, ['src/**/*.gen.ts']);
    assert.deepEqual(generated.test.coverage.include, ['src/**/*.gen.ts']);
    assert.equal(generated.test.coverage.reportsDirectory, 'coverage/contracts');
    assert.ok(main.test.coverage.reporter.includes('lcov'));
    assert.ok(generated.test.coverage.reporter.includes('lcovonly'));
    assert.deepEqual(main.test.setupFiles, ['tests/setup.mjs']);
    assert.equal(main.test.maxWorkers, 2);
});
