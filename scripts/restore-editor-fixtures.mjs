// The old Git import contained binary fixtures. Verify the same release bytes
// against both reviewed seals before making them available to the consumers.
import assert from 'node:assert/strict';
import { hash } from 'node:crypto';
import { lstatSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

export async function restoreEditorFixtures(root) {
    assert.equal(realpathSync(root), resolve(root), 'Unexpected fixture root');
    const { packages } = JSON.parse(readFileSync(join(root, 'docs/reactflow13-cohort.json'), 'utf8'));
    for (const dir of ['vendor', 'vendor/reactflow13']) {
        const path = join(root, dir);
        mkdirSync(path, { recursive: true });
        assert.ok(lstatSync(path).isDirectory(), 'Unsafe fixture directory');
    }

    for (const name of ['tree-spec-editor', 'tree-spec-editor-react']) {
        const seal = packages['@signalsafe/' + name];
        assert.equal(seal.registryPublished, true);
        assert.match(seal.version, /^\d+\.\d+\.\d+$/);
        const file = name + '-' + seal.version + '.tgz';
        const url = 'https://registry.npmjs.org/@signalsafe/' + name + '/-/' + file;
        assert.equal(seal.registryTarball, url);
        assert.equal(seal.path, 'vendor/reactflow13/signalsafe-' + file);
        const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(30000) });
        assert.equal(response.status, 200, 'Missing editor release');
        const buffer = Buffer.alloc(256 * 1024);
        let offset = 0;
        for await (const chunk of response.body) {
            assert.ok(chunk.byteLength <= buffer.length - offset, 'Oversized editor fixture');
            buffer.set(chunk, offset);
            offset += chunk.byteLength;
        }
        const bytes = buffer.subarray(0, offset);
        assert.equal(hash('sha256', bytes), seal.sha256, 'Editor fixture SHA-256 mismatch');
        assert.equal('sha512-' + hash('sha512', bytes, 'base64'), seal.integrity, 'Editor fixture SRI mismatch');
        writeFileSync(join(root, seal.path), bytes, { flag: 'wx', mode: 0o600 });
    }
}

if (import.meta.main) await restoreEditorFixtures('packages/react');
