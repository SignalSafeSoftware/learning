import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { closeSync, mkdtempSync, openSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';

test('rebuilds the exact Page package and rejects substituted contracts before extraction', {timeout: 180000}, t => {
    const cwd = mkdtempSync(join(tmpdir(), 'learning-page-test-'));
    t.after(() => rmSync(cwd, { recursive: true, force: true }));
    const script = resolve('scripts/prepare-page.mjs');
    const contracts = openSync('artifacts/contracts.tar', 'r');
    t.after(() => closeSync(contracts));
    assert.throws(() => execFileSync(process.execPath, [script], {
        cwd, stdio: 'pipe', input: 'substituted contract archive',
    }), /Unexpected Page contracts/);
    execFileSync(process.execPath, [script], { cwd, stdio: [contracts, 'inherit', 'inherit'] });
    assert.deepEqual(readFileSync(join(cwd, 'artifacts/page.tgz')), readFileSync('artifacts/page.tgz'));
    assert.deepEqual(readFileSync(join(cwd, 'artifacts/page/package.json')), readFileSync('artifacts/page/package.json'));
});
