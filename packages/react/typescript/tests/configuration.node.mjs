import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import configuration from '../vitest.config.ts';
import showcase from '../showcase/vite.config.ts';

test('package configuration enforces every coverage metric while serving the gallery below a relative URL', () => {
    assert.equal(configuration.test.coverage.thresholds.perFile, true);
    for (const metric of ['statements', 'branches', 'functions', 'lines'])
        assert.equal(configuration.test.coverage.thresholds[metric], 100);
    assert.ok(configuration.test.coverage.include.some((pattern) => pattern.startsWith('src/')));
    assert.ok(
        configuration.test.coverage.include.some((pattern) => pattern.startsWith('showcase/')),
    );
    assert.ok(
        configuration.test.coverage.include.some((pattern) => pattern.startsWith('scripts/')),
    );
    assert.equal(configuration.test.coverage.reportOnFailure, true);
    assert.equal(configuration.test.coverage.provider, 'v8');
    assert.equal(showcase.root, fileURLToPath(new URL('../showcase/', import.meta.url)));
    assert.equal(showcase.base, './');
    assert.equal(showcase.build.outDir, 'dist');
    assert.equal(showcase.build.cssMinify, false);
    assert.deepEqual(showcase.resolve.dedupe, ['react', 'react-dom']);
    assert.ok(showcase.plugins.length > 0);
});

test('gallery imports the canonical ReactFlow stylesheet through its installed public export', () => {
    const entry = new URL('../showcase/main.tsx', import.meta.url);
    const imports = [
        ...readFileSync(entry, 'utf8').matchAll(/import ['"](@xyflow\/react\/[^'"]+\.css)['"]/g),
    ];
    assert.deepEqual(
        imports.map((match) => match[1]),
        ['@xyflow/react/style.css'],
    );
    const require = createRequire(entry);
    const resolved = require.resolve(imports[0][1]);
    assert.ok(statSync(resolved).isFile());
    assert.ok(readFileSync(resolved, 'utf8').includes('.react-flow'));
});

test('React shards cover discovery exactly once and cannot hide a skipped case', async () => {
    const { verifyResults } = await import('./ci/verifyResults.mjs');
    const files = [{ file: 'a' }, { file: 'b' }];
    const passed = (name) => ({
        name,
        status: 'passed',
        assertionResults: [{ status: 'passed', fullName: 'same case name' }],
    });
    const report = {
        success: true,
        numTotalTests: 2,
        numPassedTests: 2,
        testResults: [passed('b'), passed('a')],
    };
    assert.equal(verifyResults(files, report), 2);
    for (const names of [['a'], ['a', 'a'], ['a', 'b', 'c']]) {
        assert.throws(
            () => verifyResults(files, { ...report, testResults: names.map(passed) }),
            /exactly once/,
        );
    }
    report.testResults[0].assertionResults[0].status = 'pending';
    assert.throws(() => verifyResults(files, report), /same case name/);
});
