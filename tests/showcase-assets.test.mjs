import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

test('prepare the standalone JSON editor, reuse it offline and reject changed bytes', (t) => {
    const directory = mkdtempSync(join(tmpdir(), 'showcase-json-'));
    t.after(() => rmSync(directory, { recursive: true, force: true }));
    const prepare = () => execFileSync(process.execPath, ['scripts/showcase-assets.mjs', directory], { stdio: 'pipe' });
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
