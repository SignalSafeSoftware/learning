// Rebuild only the authenticated Page inputs. No private branch or contract transport.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { checkInstalledMatcher } from './check-paths.mjs';
import { npmCliPath, pageIntegrity } from '../packages/react/scripts/check_npm_artifact.mjs';

// Accept an offline worktree or bare repository. Exclude unrelated history and
// bind all executable inputs, contracts, licenses and docs before extraction.
assert.ok(process.env.PAGE_SOURCE, 'Missing Content Editors repository');
const source = execFileSync('/usr/bin/git', [
    '--no-lazy-fetch', '--no-replace-objects', '-C', resolve(process.env.PAGE_SOURCE),
    '-c', 'tar.umask=0022', 'archive', '--format=tar', '--mtime=2026-01-01T00:00:00Z', 'HEAD^{tree}', '--',
    '.yarnrc.yml', '.yarn/patches', 'package.json', 'yarn.lock', 'packages/slide/react/package.json',
    'scripts/check-paths.mjs', 'scripts/release.mjs', 'scripts/release-policy.mjs',
    ...['LICENSE', 'CHANGELOG.md', 'RELEASING.md', 'README.md', 'tsconfig.json', 'package.json',
        'scripts/build.mjs', 'scripts/canvas-themes.mjs', 'src', 'docs', 'assets/theme-integrity.json',
        'assets/public/THEME-LICENSE.txt'].map(file => 'packages/page/react/' + file),
    // The scoped stylesheet is regenerated from sealed theme inputs below.
    ':(exclude)packages/page/react/src/themes/canvas-themes.css',
    ':(glob)packages/page/react/assets/public/*.min.css',
], {
    env: { TMPDIR: tmpdir(), GIT_ALLOW_PROTOCOL: '', GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null' },
    maxBuffer: 32 * 1024 * 1024,
});
assert.equal(createHash('sha256').update(source).digest('hex'),
    '02d7d592790058a5386f4d3602f2396653f11eb4497d1a83854b750c7333a5ef', 'Unexpected Page source');

const tarEnv = { PATH: '/usr/bin:/bin' };
const work = mkdtempSync(join(tmpdir(), 'learning-page-'));
try {
    execFileSync('/usr/bin/tar', ['-xf', '-'], { env: tarEnv, cwd: work, input: source });
    mkdirSync(join(work, 'packages/page/react/src/themes'));
    const bin = dirname(process.execPath);
    const yarn = join(bin, 'yarn');
    const npm = npmCliPath();
    // Keep user credentials, npm configuration and Node hooks out of the build.
    const env = {
        HOME: work, PATH: bin + ':/usr/bin:/bin', TMPDIR: tmpdir(),
        YARN_ENABLE_SCRIPTS: '0', YARN_IGNORE_PATH: '1', YARN_ENABLE_TELEMETRY: '0',
        YARN_ENABLE_NETWORK: process.env.YARN_ENABLE_NETWORK,
        YARN_CACHE_FOLDER: process.env.YARN_CACHE_FOLDER,
        YARN_ENABLE_GLOBAL_CACHE: process.env.YARN_ENABLE_GLOBAL_CACHE,
        YARN_ENABLE_IMMUTABLE_CACHE: process.env.YARN_ENABLE_IMMUTABLE_CACHE,
        YARN_ENABLE_MIRROR: process.env.YARN_ENABLE_MIRROR,
    };
    const options = { cwd: work, env, stdio: 'inherit' };
    assert.equal(execFileSync(process.execPath, [yarn, '--version'], { cwd: work, env, encoding: 'utf8' }).trim(), '4.19.0');
    assert.equal(execFileSync(process.execPath, [npm, '--version'], { cwd: work, env, encoding: 'utf8' }).trim(), '11.21.2');
    execFileSync(process.execPath, [yarn, 'install', '--immutable', '--mode=skip-build'], options);
    for (const dir of ['page', 'slide']) checkInstalledMatcher(join(work, 'packages', dir, 'react/node_modules/picomatch'));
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
        'Unexpected Page archive');

    // Match CI extraction permissions for the immutable Yarn directory hash.
    process.umask(0o077);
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
