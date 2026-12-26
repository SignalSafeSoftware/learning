// Build only pinned inputs from the private Learning verification snapshot.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { npmCliPath, pageIntegrity } from '../packages/react/scripts/check_npm_artifact.mjs';

// Accept bytes on stdin. No caller-supplied path is opened.
const contracts = readFileSync(0);
assert.equal(createHash('sha256').update(contracts).digest('hex'),
    'f0f97c47a7db4203144e770ff379e97f3f40e93cb985b02eccfb65e962527dfd', 'Unexpected Page contracts');
// Only the build inputs from Content Editors 90d71d6, without generated files.
const revision = 'e063038179f4dbe67cf5656b7cd774ebdddd998b';
const source = execFileSync('/usr/bin/git', [
    '--no-lazy-fetch', '--no-replace-objects', '-C', resolve(import.meta.dirname, '..'), '-c', 'tar.umask=0022',
    'archive', '--format=tar', revision,
], {
    env: { TMPDIR: tmpdir(), GIT_ALLOW_PROTOCOL: '', GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null' },
    maxBuffer: 32 * 1024 * 1024,
});
assert.equal(createHash('sha256').update(source).digest('hex'),
    '9a35328d8f801111c3a65fb31eb5eaa685819678ca7cee77f6be6ba3c9724fbe', 'Unexpected Page source');

const tarEnv = { PATH: '/usr/bin:/bin' };
const work = mkdtempSync(join(tmpdir(), 'learning-page-'));
try {
    execFileSync('/usr/bin/tar', ['-xf', '-'], { env: tarEnv, cwd: work, input: source });
    execFileSync('/usr/bin/tar', ['-xf', '-'], { env: tarEnv, cwd: work, input: contracts });
    mkdirSync(join(work, 'packages/page/react/src/themes'));
    const bin = dirname(process.execPath);
    const yarn = join(bin, 'yarn');
    const npm = npmCliPath();
    const env = { ...process.env, PATH: bin + ':/usr/bin:/bin' };
    const options = { cwd: work, env, stdio: 'inherit' };
    assert.equal(execFileSync(process.execPath, [yarn, '--version'], { cwd: work, env, encoding: 'utf8' }).trim(), '4.19.0');
    assert.equal(execFileSync(process.execPath, [npm, '--version'], { cwd: work, env, encoding: 'utf8' }).trim(), '11.21.2');
    execFileSync(process.execPath, [yarn, 'install', '--immutable', '--mode=skip-build'], options);
    execFileSync(process.execPath, ['scripts/check-paths.mjs'], options);
    execFileSync(process.execPath, [yarn, 'workspace', '@signalsafe/content-editor-react', 'themes:generate'], options);
    execFileSync(process.execPath, [yarn, 'workspace', '@signalsafe/content-editor-react', 'build'], options);
    execFileSync(process.execPath, ['scripts/check-paths.mjs'], options);
    const [seed] = JSON.parse(execFileSync(process.execPath, [
        npm, 'pack', '--ignore-scripts', '--json', '--pack-destination', work,
    ], { env, cwd: join(work, 'packages/page/react'), encoding: 'utf8' }));
    const { packForConsumer } = await import(pathToFileURL(join(work, 'scripts/release.mjs')));
    packForConsumer(work, seed);
    const bytes = readFileSync(join(work, seed.filename));
    assert.equal('sha512-' + createHash('sha512').update(bytes).digest('base64'), pageIntegrity,
        'Unexpected private Page archive');

    const output = resolve('artifacts');
    mkdirSync(output, { recursive: true });
    assert.ok(lstatSync(output).isDirectory(), 'Expected a regular artifacts directory');
    const page = join(output, 'page');
    mkdirSync(page);
    writeFileSync(join(output, 'page.tgz'), bytes, { flag: 'wx' });
    execFileSync('/usr/bin/tar', ['-xzf', '-', '--strip-components=1'], { env: tarEnv, cwd: page, input: bytes });
} finally {
    rmSync(work, { recursive: true, force: true });
}
