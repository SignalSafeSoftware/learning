// @vitest-environment node
import { matcherPin } from '../../../../scripts/check-paths.mjs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';
import console from 'node:console';
import {
    writeEditorCohortFixture,
    writeInstalledEditorCohortFixture,
} from './shared/editorCohortFixture.mjs';

const state = vi.hoisted(() => ({ run: vi.fn(), duplicate: false, cliRoot: '' }));
vi.mock('node:url', async (importOriginal) => {
    const original = await importOriginal();
    return {
        ...original,
        fileURLToPath: (url, options) =>
            state.cliRoot && String(url).endsWith('/')
                ? state.cliRoot
                : original.fileURLToPath(url, options),
    };
});
vi.mock('../../../../scripts/release.mjs', () => ({
    packForConsumer(directory, packed) {
        writeFileSync(join(directory, packed.filename), 'yarn-' + packed.filename);
        return 'sha512-yarn-' + packed.filename;
    },
}));
vi.mock('node:child_process', () => ({ execFileSync: state.run }));
vi.mock('node:module', () => ({
    createRequire: (location) => ({
        resolve: (name) =>
            name === 'react' &&
            state.duplicate &&
            String(location).includes('node_modules/@signalsafe')
                ? '/duplicate/react.js'
                : `/shared/${name}.js`,
    }),
}));
const originalArgv = process.argv;
const roots = [];
const temporaryPaths = [];
let files;
let installedOverride;
let failCommand;
let importedSource;
let compilerPrograms;

function fixture(name = '@signalsafe/learning-react') {
    const root = mkdtempSync(join(tmpdir(), 'platform-tooling-test-'));
    roots.push(root);
    mkdirSync(join(root, 'typescript'));
    mkdirSync(join(root, 'scripts/fixtures'), { recursive: true });
    const editorCohort = writeEditorCohortFixture(root);
    command.rootCohort = editorCohort.cohort;
    const manifest = {
        name,
        version: '1.2.3',
        devDependencies: { typescript: '7.0.2', ...editorCohort.devDependencies },
        dependencies: {
            '@signalsafe/learning-core': '0.2.0',
            '@signalsafe/platform-core': '^0.1.3',
            '@signalsafe/platform-react': '^0.4.0',
            ...editorCohort.dependencies,
        },
        exports: {
            './scenarios/ScenarioGraphTabs': {
                types: './dist/scenarios/ScenarioGraphTabs.d.ts',
                import: './dist/scenarios/ScenarioGraphTabs.js',
            },
            './styles.css': './dist/styles.css',
        },
    };
    writeFileSync(join(root, 'typescript/package.json'), JSON.stringify(manifest));
    for (const file of [
        'react-peer-consumer.tsx',
        'bootstrap-provider-consumer.jsx',
        'check-bootstrap-provider.mjs',
    ]) {
        writeFileSync(join(root, 'scripts/fixtures', file), '/* actual fixture data */');
    }
    return { root, manifest };
}
function command(_executable, args, options) {
    if (
        (failCommand === 'installed-path' && args[1] === 'audit') ||
        (failCommand === 'generated-path' && args[0].endsWith('/vitest.mjs'))
    ) {
        writeFileSync(join(options.cwd, 'invalid\nname'), '');
    }
    const compiler = args.some((arg) => arg.endsWith('/fixture-compiler.cjs'));
    if (compiler)
        compilerPrograms.push(JSON.parse(readFileSync(join(options.cwd, 'tsconfig.json'), 'utf8')));
    if (args[1] === 'pack') {
        const temporary = args[args.indexOf('--pack-destination') + 1];
        temporaryPaths.push(temporary);
        if (failCommand === 'pack') throw new Error('Pack failed');
        if (options.cwd.endsWith('core/typescript')) {
            writeFileSync(join(temporary, 'core.tgz'), 'paired');
            return JSON.stringify([
                {
                    name: '@signalsafe/learning-core',
                    version: failCommand === 'core-pin' ? '0.3.0' : '0.2.0',
                    filename: 'core.tgz',
                    integrity: 'sha512-fixture',
                    files: [{ path: 'dist/index.d.ts' }, { path: 'dist/index.js' }],
                },
            ]);
        }
        writeFileSync(join(temporary, 'candidate.tgz'), 'tested');
        return JSON.stringify([{ filename: 'candidate.tgz', integrity: 'sha512-fixture', files }]);
    }
    if (args[1] === 'install') {
        if (failCommand === 'install') throw new Error('Install failed');
        const consumer = JSON.parse(readFileSync(join(options.cwd, 'package.json'), 'utf8'));
        const rootManifest = command.rootManifest;
        const { name } = rootManifest;
        const installedRoot = join(options.cwd, 'node_modules', name);
        writeInstalledEditorCohortFixture(options.cwd, command.rootCohort);
        const lock = join(options.cwd, 'package-lock.json');
        const contents = JSON.parse(readFileSync(lock, 'utf8'));
        if (consumer.overrides) contents.packages['node_modules/picomatch'] = matcherPin;
        const integrity = (filename) =>
            readFileSync(join(temporaryPaths.at(-1), filename), 'utf8').startsWith('yarn-')
                ? 'sha512-yarn-' + filename
                : 'sha512-fixture';
        contents.packages['node_modules/' + name] = {
            resolved: 'file:../candidate.tgz',
            integrity: failCommand === 'react-integrity' ? 'wrong' : integrity('candidate.tgz'),
        };
        if (consumer.dependencies['@signalsafe/learning-core'].startsWith('file:')) {
            const location = 'node_modules/@signalsafe/learning-core';
            contents.packages[location] = {
                resolved:
                    failCommand === 'core-registry'
                        ? 'https://registry.npmjs.org/core'
                        : 'file:../core.tgz',
                integrity: failCommand === 'core-integrity' ? 'other' : integrity('core.tgz'),
            };
            if (failCommand === 'core-duplicate') contents.packages['nested/' + location] = {};
            const core = join(options.cwd, location);
            mkdirSync(join(core, 'dist'), { recursive: true });
            writeFileSync(
                join(core, 'package.json'),
                JSON.stringify({
                    name: '@signalsafe/learning-core',
                    exports: {
                        './index': { import: './dist/index.js', types: './dist/index.d.ts' },
                    },
                }),
            );
            writeFileSync(join(core, 'dist/index.js'), 'export {};');
            if (failCommand !== 'core-types')
                writeFileSync(join(core, 'dist/index.d.ts'), 'export {};');
        } else {
            const baseline = JSON.parse(
                readFileSync(
                    new URL('../../../../docs/release-baseline.json', import.meta.url),
                    'utf8',
                ),
            )['@signalsafe/learning-core'];
            contents.packages['node_modules/@signalsafe/learning-core'] = {
                version: consumer.dependencies['@signalsafe/learning-core'],
                integrity: failCommand === 'registry-integrity' ? 'wrong' : baseline.integrity,
                resolved: `https://registry.npmjs.org/@signalsafe/learning-core/-/learning-core-${baseline.version}.tgz`,
            };
        }
        writeFileSync(lock, JSON.stringify(contents));
        const compiler = {
            name: 'typescript',
            version: consumer.devDependencies?.typescript,
            bin: { tsc: 'fixture-compiler.cjs' },
        };
        if (failCommand === 'compiler-name') compiler.name = 'unrelated';
        if (failCommand === 'compiler-version') compiler.version = '0.0.0';
        if (failCommand === 'compiler-bin') compiler.bin.tsc = 1;
        if (failCommand === 'compiler-escape') compiler.bin.tsc = '../outside';
        mkdirSync(join(options.cwd, 'node_modules/typescript'));
        writeFileSync(
            join(options.cwd, 'node_modules/typescript/package.json'),
            JSON.stringify(compiler),
        );
        mkdirSync(join(installedRoot, 'dist'), { recursive: true });
        writeFileSync(
            join(installedRoot, 'package.json'),
            JSON.stringify(installedOverride ?? rootManifest),
        );
        function writeInstalled(file, text) {
            const target = join(installedRoot, file);
            mkdirSync(dirname(target), { recursive: true });
            writeFileSync(target, text);
        }
        for (const entry of Object.values(rootManifest.exports)) {
            if (typeof entry === 'string') writeInstalled(entry, 'body {}');
            else {
                if (entry.types)
                    writeInstalled(entry.types, 'export declare function View(): void;');
                if (entry.import) writeInstalled(entry.import, importedSource);
            }
        }
    } else if (['ci', 'audit'].includes(args[1]) && failCommand === args[1]) {
        throw new Error('Consumer dependency check failed');
    } else if (failCommand === 'types' && compiler) {
        throw new Error('Type check failed');
    } else if (failCommand === 'tests' && args[0].endsWith('/vitest.mjs')) {
        throw new Error('Consumer test failed');
    }
    return '';
}
beforeEach(() => {
    files = [{ path: 'dist/Form.js' }, { path: 'dist/Form.d.ts' }];
    installedOverride = undefined;
    failCommand = undefined;
    importedSource = 'export function Form() {}';
    compilerPrograms = [];
    state.duplicate = false;
    state.cliRoot = '';
    state.run.mockReset().mockImplementation(command);
    vi.spyOn(console, 'log').mockImplementation(() => {});
});
afterEach(() => {
    process.argv = originalArgv;
    vi.restoreAllMocks();
    for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
    for (const temporary of temporaryPaths.splice(0)) {
        expect(existsSync(temporary)).toBe(false);
    }
});

it('resolves npm beside each supported Node installation', async () => {
    const { npmCliPath } = await import('../../scripts/check_npm_artifact.mjs');
    expect(npmCliPath('/runtime/bin/node', 'linux')).toBe(
        '/runtime/lib/node_modules/npm/bin/npm-cli.js',
    );
    expect(npmCliPath('/runtime/node.exe', 'win32')).toBe(
        '/runtime/node_modules/npm/bin/npm-cli.js',
    );
    expect(existsSync(npmCliPath())).toBe(true);
});
it('validates every packed module/style export and performs a strict clean install', async () => {
    const { root, manifest } = fixture();
    command.rootManifest = manifest;
    const { checkNpmArtifact } = await import('../../scripts/check_npm_artifact.mjs');
    await checkNpmArtifact(root);
    expect(state.run).toHaveBeenCalledTimes(3);
    expect(state.run.mock.calls[1][1]).toContain('--strict-peer-deps');
});
it('retains exact reviewed registry versions for a normal packed consumer', async () => {
    const { root, manifest } = fixture();
    command.rootManifest = manifest;
    const { checkNpmArtifact, editorCohortDependencies } =
        await import('../../scripts/check_npm_artifact.mjs');
    checkNpmArtifact(root, editorCohortDependencies(root));
    expect(state.run).toHaveBeenCalledTimes(3);
});
it.each([
    ['TypeScript source', [{ path: 'src/Form.ts' }], 'wrong-language'],
    ['Python source', [{ path: 'module.py' }], 'wrong-language'],
    ['missing declarations', [{ path: 'dist/Form.js' }], 'Missing declarations'],
])('rejects invalid packed contents: %s', async (_name, entries, message) => {
    const { root, manifest } = fixture();
    command.rootManifest = manifest;
    files = entries;
    const { checkNpmArtifact } = await import('../../scripts/check_npm_artifact.mjs');
    expect(() => checkNpmArtifact(root)).toThrow(message);
});
it.each([undefined, {}])('rejects absent/empty exports %s', async (exports) => {
    const { root, manifest } = fixture();
    manifest.exports = exports;
    writeFileSync(join(root, 'typescript/package.json'), JSON.stringify(manifest));
    command.rootManifest = manifest;
    const { checkNpmArtifact } = await import('../../scripts/check_npm_artifact.mjs');
    expect(() => checkNpmArtifact(root)).toThrow('Missing exports');
});
it.each(['version', 'exports'])('detects installed artifact mismatch: %s', async (mismatch) => {
    const { root, manifest } = fixture();
    command.rootManifest = manifest;
    if (mismatch === 'version') installedOverride = { ...manifest, version: '0.0.0' };
    if (mismatch === 'exports') installedOverride = { ...manifest, exports: {} };
    const { checkNpmArtifact } = await import('../../scripts/check_npm_artifact.mjs');
    expect(() => checkNpmArtifact(root)).toThrow();
});
it.each(['pack', 'install', 'audit'])(
    'cleans temporary artifact consumer when %s fails',
    async (failure) => {
        const { root, manifest } = fixture();
        command.rootManifest = manifest;
        failCommand = failure;
        const { checkNpmArtifact } = await import('../../scripts/check_npm_artifact.mjs');
        expect(() => checkNpmArtifact(root)).toThrow('failed');
    },
);
it.each(['@signalsafe/platform-react', '@signalsafe/learning-react'])(
    'checks React18/19 peer consumers for %s',
    async (name) => {
        const { root, manifest } = fixture(name);
        command.rootManifest = manifest;
        const { checkReactPeers } = await import('../../scripts/check_react_peers.mjs');
        checkReactPeers(root);
        expect(state.run).toHaveBeenCalledTimes(32);
        expect(state.run.mock.calls.filter((call) => call[1][1] === 'install')).toHaveLength(5);
        expect(state.run.mock.calls.filter((call) => call[1][1] === 'ci')).toHaveLength(5);
        expect(state.run.mock.calls.filter((call) => call[1][1] === 'audit')).toHaveLength(5);
        expect(console.log).toHaveBeenCalledTimes(5);
    },
);
it.each([
    'pack',
    'install',
    'ci',
    'audit',
    'types',
    'tests',
    'duplicate',
    'registry-integrity',
    'core-pin',
    'core-registry',
    'core-integrity',
    'react-integrity',
    'core-duplicate',
    'core-types',
    'compiler-name',
    'compiler-version',
    'compiler-bin',
    'compiler-escape',
])('fails closed and cleans React consumers: %s', async (failure) => {
    const { root, manifest } = fixture();
    command.rootManifest = manifest;
    failCommand = failure;
    state.duplicate = failure === 'duplicate';
    const { checkReactPeers } = await import('../../scripts/check_react_peers.mjs');
    expect(() => checkReactPeers(root)).toThrow();
});
it('explicitly compiles every shipped declaration with both compilers and supported React peers', async () => {
    const { root, manifest } = fixture();
    command.rootManifest = manifest;
    files = [
        { path: 'dist/public.d.ts' },
        { path: 'dist/internal/private.d.ts' },
        { path: 'dist/public.js' },
    ];
    const { checkReactPeers } = await import('../../scripts/check_react_peers.mjs');
    checkReactPeers(root, undefined, root);
    expect(readFileSync(join(root, 'core.tgz'), 'utf8')).toBe('yarn-core.tgz');
    expect(readFileSync(join(root, 'candidate.tgz'), 'utf8')).toBe('yarn-candidate.tgz');
    for (const file of ['candidate.tgz', 'core.tgz']) {
        expect(readFileSync(join(root, file + '.sri'), 'utf8')).toBe('sha512-yarn-' + file);
    }
    expect(compilerPrograms).toHaveLength(5);
    expect(
        state.run.mock.calls
            .filter(([, args]) => args.includes('--max-old-space-size=6656'))
            .map(([, , options]) => options.cwd),
    ).toEqual([
        expect.stringContaining('react-18.3.1-typescript-5.9.3'),
        expect.stringContaining('react-19.3.1-typescript-5.9.3'),
    ]);
    for (const [index, program] of compilerPrograms.entries()) {
        expect(program.compilerOptions.skipLibCheck).toBe(false);
        expect(program.compilerOptions.strict).toBe(true);
        expect(program.compilerOptions.exactOptionalPropertyTypes).toBe(true);
        expect(program.compilerOptions.noUncheckedIndexedAccess).toBe(true);
        expect(program.files).toEqual([
            'consumer.test.tsx',
            join('node_modules', manifest.name, 'dist/public.d.ts'),
            join('node_modules', manifest.name, 'dist/internal/private.d.ts'),
            ...(index === 4 ? ['node_modules/@signalsafe/learning-core/dist/index.d.ts'] : []),
        ]);
    }
    expect(
        state.run.mock.calls.filter((call) => call[1][1] === 'install').map((call) => call[2].cwd),
    ).toEqual([
        expect.stringContaining('react-18.3.1-typescript-5.9.3'),
        expect.stringContaining('react-18.3.1-typescript-7.0.2'),
        expect.stringContaining('react-19.3.1-typescript-5.9.3'),
        expect.stringContaining('react-19.3.1-typescript-7.0.2'),
        expect.stringContaining('/paired'),
    ]);
});
it('rejects a packed peer candidate without shipped declarations before installing it', async () => {
    const { root, manifest } = fixture();
    command.rootManifest = manifest;
    files = [{ path: 'dist/public.js' }];
    const { checkReactPeers } = await import('../../scripts/check_react_peers.mjs');
    expect(() => checkReactPeers(root)).toThrow('must check shipped declarations');
    expect(state.run).toHaveBeenCalledTimes(1);
});
it('can import both tooling modules without a process entry path', async () => {
    vi.resetModules();
    process.argv = [];
    await import('../../scripts/check_npm_artifact.mjs');
    await import('../../scripts/check_react_peers.mjs');
    expect(state.run).not.toHaveBeenCalled();
});
it.each(['check_npm_artifact.mjs', 'check_react_peers.mjs'])(
    'retains direct CLI ownership for %s',
    async (file) => {
        vi.resetModules();
        const { root, manifest } = fixture();
        state.cliRoot = root;
        command.rootManifest = manifest;
        process.argv = [process.execPath, resolve('..', 'scripts', file)];
        if (file === 'check_npm_artifact.mjs') await import('../../scripts/check_npm_artifact.mjs');
        else await import('../../scripts/check_react_peers.mjs');
        expect(state.run).toHaveBeenCalled();
    },
);

it.each([
    ['missing', '@signalsafe/platform-core'],
    ['missing', '@signalsafe/platform-react'],
    ['missing', '@signalsafe/learning-core'],
    ['peer-only', '@signalsafe/platform-core'],
    ['peer-only', '@signalsafe/platform-react'],
    ['peer-only', '@signalsafe/learning-core'],
])('rejects %s runtime ownership of %s before install', async (kind, name) => {
    const { root, manifest } = fixture();
    delete manifest.dependencies[name];
    if (kind === 'peer-only') manifest.peerDependencies = { [name]: '*' };
    writeFileSync(join(root, 'typescript/package.json'), JSON.stringify(manifest));
    command.rootManifest = manifest;
    const { checkNpmArtifact } = await import('../../scripts/check_npm_artifact.mjs');
    expect(() => checkNpmArtifact(root)).toThrow(`${name}: defining dependency must be declared`);
    expect(state.run).toHaveBeenCalledTimes(1);
});

it.each(['./form', './lessons'])('rejects superseded public API %s', async (retired) => {
    const { root, manifest } = fixture();
    manifest.exports[retired] = './dist/retired.js';
    writeFileSync(join(root, 'typescript/package.json'), JSON.stringify(manifest));
    command.rootManifest = manifest;
    const { checkNpmArtifact } = await import('../../scripts/check_npm_artifact.mjs');
    expect(() => checkNpmArtifact(root)).toThrow('retired form APIs must not be forwarded');
    expect(state.run).toHaveBeenCalledTimes(1);
});
it('rejects a package without defining runtime dependencies', async () => {
    const { root, manifest } = fixture();
    delete manifest.dependencies;
    writeFileSync(join(root, 'typescript/package.json'), JSON.stringify(manifest));
    command.rootManifest = manifest;
    const { checkNpmArtifact } = await import('../../scripts/check_npm_artifact.mjs');
    expect(() => checkNpmArtifact(root)).toThrow('defining dependency must be declared');
    expect(state.run).toHaveBeenCalledTimes(1);
});
it('checks declaration-only and runtime-only conditional exports', async () => {
    const { root, manifest } = fixture();
    manifest.exports['./types'] = { types: './dist/types.d.ts' };
    manifest.exports['./runtime'] = { import: './dist/runtime.js' };
    writeFileSync(join(root, 'typescript/package.json'), JSON.stringify(manifest));
    command.rootManifest = manifest;
    const { checkNpmArtifact } = await import('../../scripts/check_npm_artifact.mjs');
    checkNpmArtifact(root);
    expect(state.run).toHaveBeenCalledTimes(3);
});

it.each(['installed-path', 'generated-path'])(
    'rejects %s before the next consumer tool runs',
    async (failure) => {
        const { root, manifest } = fixture();
        command.rootManifest = manifest;
        failCommand = failure;
        const { checkReactPeers } = await import('../../scripts/check_react_peers.mjs');
        expect(() => checkReactPeers(root)).toThrow('Line terminator in build path');
        const blocked =
            failure === 'installed-path' ? '/vitest.mjs' : '/check-bootstrap-provider.mjs';
        expect(state.run.mock.calls.some(([, args]) => args[0].endsWith(blocked))).toBe(false);
    },
);
