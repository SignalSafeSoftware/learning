import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';

test('rebuilds the exact Page package and rejects substituted inputs before extraction', {timeout: 180000}, t => {
    const cwd = mkdtempSync(join(tmpdir(), 'learning-page-test-'));
    t.after(() => rmSync(cwd, { recursive: true, force: true }));
    const script = resolve('scripts/prepare-page.mjs');
    assert.throws(() => execFileSync(process.execPath, [script], {
        cwd, stdio: 'pipe', env: { ...process.env, PAGE_SOURCE: '' },
    }), /Missing Content Editors repository/);
    // A local attribute may remove a reviewed contract from Git's archive.
    // Test a separate Git directory so the producer checkout is never altered.
    const tree = execFileSync('/usr/bin/git', ['-C', process.env.PAGE_SOURCE, 'rev-parse', 'HEAD^{tree}']);
    const objects = execFileSync('/usr/bin/git', ['-C', process.env.PAGE_SOURCE,
        'rev-parse', '--path-format=absolute', '--git-path', 'objects']);
    execFileSync('/usr/bin/git', ['init', '--bare', '--quiet', '--template=', cwd]);
    writeFileSync(join(cwd, 'HEAD'), tree);
    writeFileSync(join(cwd, 'objects/info/alternates'), objects);
    mkdirSync(join(cwd, 'info'), { recursive: true });
    writeFileSync(join(cwd, 'info/attributes'), 'packages/page/react/src/contracts/types.gen.ts export-ignore\n');
    assert.throws(() => execFileSync(process.execPath, [script], {
        cwd, stdio: 'pipe', env: { ...process.env, PAGE_SOURCE: cwd },
    }), /Unexpected Page source/);
    execFileSync(process.execPath, [script], { cwd, stdio: 'inherit' });
    assert.deepEqual(readFileSync(join(cwd, 'artifacts/page.tgz')), readFileSync('artifacts/page.tgz'));
    assert.deepEqual(readFileSync(join(cwd, 'artifacts/page/package.json')), readFileSync('artifacts/page/package.json'));
});
