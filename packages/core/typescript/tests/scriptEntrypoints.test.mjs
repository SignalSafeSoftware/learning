import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const boundary = vi.hoisted(() => ({
    execFileSync: vi.fn(),
    readFileSync: vi.fn(),
    readdirSync: vi.fn(),
    rmSync: vi.fn(),
    mkdirSync: vi.fn(),
    cpSync: vi.fn(),
    writeFileSync: vi.fn(),
    log: vi.fn(),
}));
vi.mock('node:console', () => ({ default: { log: boundary.log } }));
vi.mock('node:child_process', () => ({ execFileSync: boundary.execFileSync }));
vi.mock('node:fs', async (original) => ({
    ...(await original()),
    ...boundary,
    mkdtempSync: () => '/temporary/artifact',
    realpathSync: (value) => value,
}));
vi.mock('node:module', () => ({
    createRequire: () => ({ resolve: () => '/toolchain/typescript/package.json' }),
}));

const originalArguments = [...process.argv];
const file = (name, directory = false) => ({ name, isDirectory: () => directory });
beforeEach(() => {
    vi.resetModules();
    vi.resetAllMocks();
    vi.spyOn(console, 'log').mockImplementation(() => {});
    boundary.readFileSync.mockImplementation((name) =>
        String(name).endsWith('typescript/package.json')
            ? JSON.stringify({ bin: { tsc: 'bin/tsc' } })
            : 'source bytes',
    );
    boundary.readdirSync.mockImplementation(
        (directory) =>
            ({
                src: [
                    file('nested', true),
                    file('theme.css'),
                    file('types.d.ts'),
                    file('index.ts'),
                ],
                'src/nested': [file('nested.ts')],
                scripts: [file('build.mjs')],
            })[directory],
    );
});
afterEach(() => {
    process.argv = [...originalArguments];
    vi.restoreAllMocks();
});

it('checks provenance before rebuilding, copies asset/declaration files and fingerprints owned inputs', async () => {
    await import('../scripts/build.mjs');
    expect(boundary.execFileSync.mock.calls).toEqual([
        [
            process.execPath,
            ['scripts/generate-device-contract.mjs', '--check'],
            { stdio: 'inherit' },
        ],
        [
            process.execPath,
            ['/toolchain/typescript/bin/tsc', '-p', resolve('tsconfig.json')],
            { stdio: 'inherit' },
        ],
    ]);
    expect(boundary.rmSync).toHaveBeenCalledWith('dist', { recursive: true, force: true });
    expect(boundary.cpSync.mock.calls).toEqual([
        ['src/theme.css', 'dist/theme.css'],
        ['src/types.d.ts', 'dist/types.d.ts'],
    ]);
    const [name, contents] = boundary.writeFileSync.mock.calls[0];
    expect(name).toBe('dist/source-manifest.json');
    expect(Object.keys(JSON.parse(contents))).toEqual([
        'package.json',
        'scripts/build.mjs',
        'src/index.ts',
        'src/nested/nested.ts',
        'src/theme.css',
        'src/types.d.ts',
        'tsconfig.json',
    ]);
});

it('passes an explicitly selected compiler project to the installed TypeScript executable', async () => {
    process.argv.push('--tsconfig=tsconfig.consumer.json');
    await import('../scripts/build.mjs');
    expect(boundary.execFileSync.mock.calls[1][1]).toEqual([
        '/toolchain/typescript/bin/tsc',
        '-p',
        resolve('tsconfig.consumer.json'),
    ]);
});

it('fingerprints Unicode filenames in stable UTF-16 order', async () => {
    boundary.readdirSync.mockImplementation((directory) =>
        directory === 'src'
            ? ['é.ts', '😀.ts', 'z.ts', 'a.ts', 'Z.ts', '𝄞.ts', 'ä.ts'].map((name) => file(name))
            : [],
    );
    await import('../scripts/build.mjs');
    const [, contents] = boundary.writeFileSync.mock.calls[0];
    expect(Object.keys(JSON.parse(contents))).toEqual([
        'package.json',
        'src/Z.ts',
        'src/a.ts',
        'src/z.ts',
        'src/ä.ts',
        'src/é.ts',
        'src/𝄞.ts',
        'src/😀.ts',
        'tsconfig.json',
    ]);
});

it.each([{}, { bin: { tsc: false } }])(
    'rejects a compiler manifest without an executable: %j',
    async (manifest) => {
        boundary.readFileSync.mockReturnValue(JSON.stringify(manifest));
        const build = import('../scripts/build.mjs');
        await expect(build).rejects.toThrow(TypeError);
        await expect(build).rejects.toThrow('does not declare its tsc executable');
        expect(boundary.writeFileSync).not.toHaveBeenCalled();
    },
);

const packed = (files) => JSON.stringify([{ files: files.map((path) => ({ path })) }]);
it('checks packed declarations and exports and always removes its temporary archive', async () => {
    boundary.execFileSync.mockReturnValue(packed(['dist/index.d.ts', 'README.md']));
    boundary.readFileSync.mockReturnValue(
        JSON.stringify({ exports: { './content': './dist/content.js' } }),
    );
    await import('../../scripts/check_npm_artifact.mjs');
    expect(boundary.execFileSync.mock.calls[0][1]).toContain('--ignore-scripts');
    expect(boundary.rmSync).toHaveBeenCalledWith('/temporary/artifact', {
        recursive: true,
        force: true,
    });
    expect(console.log).toHaveBeenCalledWith(
        'Packed artifact boundaries and public export declarations passed',
    );
});

it.each([
    {
        files: ['src/index.ts'],
        manifest: { exports: { './content': './dist/content.js' } },
        error: 'wrong-language/source',
    },
    {
        files: ['source.py'],
        manifest: { exports: { './content': './dist/content.js' } },
        error: 'wrong-language/source',
    },
    {
        files: ['dist/index.js'],
        manifest: { exports: { './content': './dist/content.js' } },
        error: 'Missing declarations',
    },
    { files: ['dist/index.d.ts'], manifest: {}, error: 'Missing exports' },
    { files: ['dist/index.d.ts'], manifest: { exports: {} }, error: 'Missing exports' },
])('rejects an invalid artifact and cleans it up: $error', async ({ files, manifest, error }) => {
    boundary.execFileSync.mockReturnValue(packed(files));
    boundary.readFileSync.mockReturnValue(JSON.stringify(manifest));
    await expect(import('../../scripts/check_npm_artifact.mjs')).rejects.toThrow(error);
    expect(boundary.rmSync).toHaveBeenCalledWith('/temporary/artifact', {
        recursive: true,
        force: true,
    });
});

it('cleans up even when npm cannot produce a packed artifact', async () => {
    boundary.execFileSync.mockImplementation(() => {
        throw new Error('pack failed');
    });
    await expect(import('../../scripts/check_npm_artifact.mjs')).rejects.toThrow('pack failed');
    expect(boundary.rmSync).toHaveBeenCalledWith('/temporary/artifact', {
        recursive: true,
        force: true,
    });
});

it.each([true, false])('runs the device provenance CLI with check=%s', async (check) => {
    const checksum = 'a'.repeat(64);
    const generated =
        "/** Generated from the owned Python device-contract provenance. */\nexport const SIMULATOR_DEVICE_SCHEMA_SHA256 =\n    '" +
        checksum +
        "';\n";
    boundary.readFileSync.mockImplementation((name) =>
        String(name).endsWith('provenance.json')
            ? JSON.stringify({ owner: '@signalsafe/simulator-core', schema_sha256: checksum })
            : generated,
    );
    process.argv = [
        process.execPath,
        fileURLToPath(new URL('../scripts/generate-device-contract.mjs', import.meta.url)),
        ...(check ? ['--check'] : []),
    ];
    await import('../scripts/generate-device-contract.mjs');
    expect(boundary.log).toHaveBeenCalledWith(
        expect.stringContaining('Owned device-contract checksum verified:'),
    );
    expect(boundary.writeFileSync).toHaveBeenCalledTimes(check ? 0 : 1);
});

it('does not run the device CLI when the process has no entrypoint', async () => {
    process.argv = [process.execPath];
    await import('../scripts/generate-device-contract.mjs');
    expect(boundary.readFileSync).not.toHaveBeenCalled();
});
