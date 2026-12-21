import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Extract only the upstream minimalist distribution. The full bundle embeds Ajv and uri-js.
assert.equal(process.argv.length, 2, 'No output path is accepted');
const directory = 'showcase/public/jsoneditor';
const editor = join(directory, 'jsoneditor-minimalist.min.js');
const expected = '7c667c4d4eb2fb0538b012bbad1669562cd07574f650afab1260574ae56d9964';
const cached = existsSync(editor);
let bytes;
if (cached) {
    bytes = readFileSync(editor);
} else {
    const archive = execFileSync('/usr/bin/curl', [
        '-q', '--proto', '=https', '-fsS', '--retry', '3', '--max-time', '60',
        'https://registry.npmjs.org/jsoneditor/-/jsoneditor-9.10.0.tgz',
    ], { maxBuffer: 4 * 1024 * 1024 });
    assert.equal(createHash('sha512').update(archive).digest('base64'),
        'vmVSD3ubZ8jwkiDKVW5MB5ESI/MUm4trVUw5WnT4j5FV6m81liA2YfQ0l84PlN4qJ3DCeYWFWfprOUoCjzkDhQ==',
        'Unexpected JSONEditor archive');
    bytes = execFileSync('/usr/bin/tar', ['-xzOf', '-', 'package/dist/jsoneditor-minimalist.min.js'], {
        input: archive,
        env: { PATH: '/usr/bin:/bin' }, // GNU tar invokes gzip to decompress the archive.
    });
}
assert.equal(createHash('sha256').update(bytes).digest('hex'), expected, 'Invalid minimalist JSONEditor asset');
const ace = fileURLToPath(new URL('../node_modules/ace-builds/', import.meta.url));
mkdirSync(join(directory, 'ace'), { recursive: true });
if (!cached) writeFileSync(editor, bytes);
copyFileSync(join(ace, 'LICENSE'), join(directory, 'ace/LICENSE'));
for (const name of ['ace', 'mode-json', 'ext-language_tools', 'ext-searchbox', 'worker-json']) {
    copyFileSync(join(ace, 'src-min-noconflict', name + '.js'), join(directory, 'ace', name + '.js'));
}
