import assert from 'node:assert/strict';
import test from 'node:test';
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
