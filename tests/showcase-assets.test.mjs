import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';

test('prepare the standalone JSON editor, reuse it offline and reject changed bytes', (t) => {
    const root = mkdtempSync(join(tmpdir(), 'showcase-json-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const script = resolve('scripts/showcase-assets.mjs');
    const run = (...args) => execFileSync(process.execPath, [script, ...args], {
        cwd: root, env: { ...process.env, PATH: root }, stdio: 'pipe',
    });
    assert.throws(() => run('../outside'), /No output path is accepted/);
    const directory = join(root, 'showcase/public/jsoneditor');
    const prepare = () => run();
    prepare();
    const editor = join(directory, 'jsoneditor-minimalist.min.js');
    assert.doesNotMatch(readFileSync(editor, 'utf8'), /URI\.js v4\.4\.1|removeDotSegments|pctDecChars/);
    const worker = join(directory, 'ace/worker-json.js');
    rmSync(worker);
    prepare();
    assert.deepEqual(readFileSync(worker), readFileSync('node_modules/ace-builds/src-min-noconflict/worker-json.js'));
    writeFileSync(editor, 'changed');
    assert.throws(prepare, /Invalid minimalist JSONEditor asset/);
});
