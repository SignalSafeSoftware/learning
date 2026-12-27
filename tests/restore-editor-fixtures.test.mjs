import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { hash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { restoreEditorFixtures } from '../scripts/restore-editor-fixtures.mjs';

const manifest = 'packages/react/docs/reactflow13-cohort.json';

function trial(t) {
    const root = mkdtempSync(join(realpathSync(tmpdir()), 'editor-fixtures-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    mkdirSync(join(root, 'packages/react/docs'), { recursive: true });
    const cohort = JSON.parse(readFileSync(manifest, 'utf8'));
    const contents = new Map();
    for (const entry of Object.values(cohort.packages)) {
        const data = Buffer.from(entry.path);
        contents.set(entry.registryTarball, data);
        entry.sha256 = hash('sha256', data);
        entry.integrity = 'sha512-' + hash('sha512', data, 'base64');
    }
    const fetch = t.mock.method(globalThis, 'fetch', (url, options) => {
        assert.equal(options.redirect, 'error');
        assert.ok(options.signal instanceof AbortSignal);
        return new Response(contents.get(url));
    });
    return {
        root, fetch, cohort,
        run() {
            writeFileSync(join(root, manifest), JSON.stringify(cohort));
            return restoreEditorFixtures(join(root, 'packages/react'));
        },
    };
}

test('restore both sealed npm archives without extracting them', async t => {
    const f = trial(t);
    await f.run();
    assert.equal(f.fetch.mock.callCount(), 2);
    await assert.rejects(f.run(), { code: 'EEXIST' });
    for (const { path } of Object.values(f.cohort.packages)) {
        assert.equal(readFileSync(join(f.root, 'packages/react', path), 'utf8'), path);
    }
});

test('reject a linked vendor directory before downloading', async t => {
    const f = trial(t);
    symlinkSync(f.root, join(f.root, 'packages/react/vendor'));
    await assert.rejects(f.run(), /Unsafe fixture directory/);
    assert.equal(f.fetch.mock.callCount(), 0);
});

for (const [field, replacement] of [
    ['registryPublished', false],
    ['registryTarball', 'https://example.invalid/'],
    ['path', '../escape'],
    ['version', '../escape'],
    ['sha256', 'changed'],
    ['integrity', 'changed'],
]) {
    test('reject modified fixture ' + field, async t => {
        const f = trial(t);
        f.cohort.packages['@signalsafe/tree-spec-editor'][field] = replacement;
        await assert.rejects(f.run(), { code: 'ERR_ASSERTION' });
    });
}

test('reject excess streamed data regardless of claimed content length', async t => {
    const f = trial(t);
    f.fetch.mock.mockImplementation(() => new Response(Buffer.alloc(256 * 1024 + 1), { headers: { 'Content-Length': '1' } }));
    await assert.rejects(f.run(), /Oversized editor fixture/);
});

test('reject a failed registry request', async t => {
    const f = trial(t);
    f.fetch.mock.mockImplementation(() => new Response('', { status: 404 }));
    await assert.rejects(f.run(), /Missing editor release/);
});

test('the CLI requires its checked-in cohort declaration', t => {
    const { root } = trial(t);
    const cli = join(import.meta.dirname, '../scripts/restore-editor-fixtures.mjs');
    assert.throws(() => execFileSync(process.execPath, [cli], { cwd: root, stdio: 'pipe' }), /ENOENT.*reactflow13-cohort/);
});
