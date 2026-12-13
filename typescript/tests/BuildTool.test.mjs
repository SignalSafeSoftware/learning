// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import process from 'node:process';

const state = vi.hoisted(() => ({ run: vi.fn(), compilerManifest: '' }));
vi.mock('node:child_process', () => ({ execFileSync: state.run }));
vi.mock('node:module', () => ({
    createRequire: () => ({ resolve: () => state.compilerManifest }),
}));
const originalArgv = process.argv;
let root;

function compiler(manifest) {
    writeFileSync(state.compilerManifest, JSON.stringify(manifest));
}
beforeEach(() => {
    vi.resetModules();
    root = mkdtempSync(join(tmpdir(), 'learning-build-test-'));
    for (const directory of ['src/nested', 'scripts', 'compiler/bin']) {
        mkdirSync(join(root, directory), { recursive: true });
    }
    for (const [file, text] of Object.entries({
        'src/nested/theme.css': 'body { color: black; }',
        'src/value.ts': 'export const value = 1;',
        'src/contracts.d.ts': 'export declare const value: number;',
        'scripts/build.mjs': '// build input',
        'package.json': '{"name":"build-fixture"}',
        'tsconfig.json': '{"compilerOptions":{"strict":true}}',
    })) {
        writeFileSync(join(root, file), text);
    }
    state.compilerManifest = join(root, 'compiler/package.json');
    compiler({ name: 'typescript', bin: { tsc: 'bin/tsc.js' } });
    state.run.mockReset().mockImplementation((_executable, _args, options) => {
        mkdirSync(join(options.cwd, 'dist'), { recursive: true });
    });
});
afterEach(() => {
    process.argv = originalArgv;
    vi.restoreAllMocks();
    rmSync(root, { recursive: true, force: true });
});

it('uses the declared compiler and fingerprints the exact sources, scripts and manifests', async () => {
    const { buildPackage } = await import('../scripts/build.mjs');
    buildPackage(root, []);
    expect(state.run).toHaveBeenCalledWith(
        process.execPath,
        [join(root, 'compiler/bin/tsc.js'), '-p', join(root, 'tsconfig.json')],
        { cwd: root, stdio: 'inherit' },
    );
    expect(readFileSync(join(root, 'dist/nested/theme.css'), 'utf8')).toBe(
        readFileSync(join(root, 'src/nested/theme.css'), 'utf8'),
    );
    expect(readFileSync(join(root, 'dist/contracts.d.ts'), 'utf8')).toBe(
        readFileSync(join(root, 'src/contracts.d.ts'), 'utf8'),
    );
    expect(existsSync(join(root, 'dist/value.ts'))).toBe(false);
    const fingerprint = JSON.parse(readFileSync(join(root, 'dist/source-manifest.json'), 'utf8'));
    const inputs = [
        'package.json',
        join('scripts', 'build.mjs'),
        join('src', 'contracts.d.ts'),
        join('src', 'nested', 'theme.css'),
        join('src', 'value.ts'),
        'tsconfig.json',
    ];
    expect(Object.keys(fingerprint)).toEqual(inputs);
    for (const input of inputs) {
        expect(fingerprint[input]).toBe(
            createHash('sha256')
                .update(readFileSync(join(root, input)))
                .digest('hex'),
        );
    }
});
it('honors an explicit project while retaining the same asset and fingerprint rules', async () => {
    const { buildPackage } = await import('../scripts/build.mjs');
    buildPackage(root, ['node', 'build.mjs', '--tsconfig=tsconfig.custom.json']);
    expect(state.run.mock.calls[0][1]).toEqual([
        join(root, 'compiler/bin/tsc.js'),
        '-p',
        join(root, 'tsconfig.custom.json'),
    ]);
});
it.each([
    { name: 'other-compiler', bin: { tsc: 'bin/tsc.js' } },
    { name: 'typescript' },
    { name: 'typescript', bin: { tsc: false } },
])('rejects an invalid declared compiler manifest before execution: %j', async (manifest) => {
    compiler(manifest);
    const { buildPackage } = await import('../scripts/build.mjs');
    expect(() => buildPackage(root, [])).toThrow(
        'The declared TypeScript compiler binary is required.',
    );
    expect(state.run).not.toHaveBeenCalled();
});
it('rejects a compiler binary outside its own package', async () => {
    compiler({ name: 'typescript', bin: { tsc: '../outside/tsc.js' } });
    const { buildPackage } = await import('../scripts/build.mjs');
    expect(() => buildPackage(root, [])).toThrow(
        'The declared TypeScript compiler binary escapes its package.',
    );
    expect(state.run).not.toHaveBeenCalled();
});
it('keeps the normal CLI entry and default process arguments working', async () => {
    vi.spyOn(process, 'cwd').mockReturnValue(root);
    process.argv = [
        process.execPath,
        fileURLToPath(new URL('../scripts/build.mjs', import.meta.url)),
    ];
    await import('../scripts/build.mjs');
    expect(state.run).toHaveBeenCalledOnce();
    expect(existsSync(join(root, 'dist/source-manifest.json'))).toBe(true);
});
it('can be imported without a command-line script argument', async () => {
    process.argv = [process.execPath];
    await import('../scripts/build.mjs');
    expect(state.run).not.toHaveBeenCalled();
});
