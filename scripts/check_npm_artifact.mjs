import assert from 'node:assert/strict';
import process from 'node:process';
import console from 'node:console';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
export function npmCliPath(executable = process.execPath, platform = process.platform) {
    const location =
        platform === 'win32'
            ? 'node_modules/npm/bin/npm-cli.js'
            : '../lib/node_modules/npm/bin/npm-cli.js';
    return resolve(dirname(executable), location);
}
export function checkNpmArtifact(root = fileURLToPath(new URL('../', import.meta.url))) {
    const npmCli = npmCliPath();
    assert.ok(statSync(npmCli).isFile(), 'The active Node installation must include npm');
    const temporary = mkdtempSync(join(tmpdir(), 'learning-react-artifact-'));
    try {
        const [packed] = JSON.parse(
            execFileSync(
                process.execPath,
                [
                    npmCli,
                    'pack',
                    '--json',
                    '--ignore-scripts',
                    '--pack-destination',
                    temporary,
                    '--workspace',
                    '@signalsafe/learning-react',
                ],
                { encoding: 'utf8', cwd: root },
            ),
        );
        assert.ok(
            !packed.files.some((file) => file.path.startsWith('src/') || file.path.endsWith('.py')),
            'Artifact contains wrong-language/source files',
        );
        assert.ok(
            packed.files.some((file) => file.path.endsWith('.d.ts')),
            'Missing declarations',
        );
        const manifest = JSON.parse(readFileSync(join(root, 'typescript/package.json'), 'utf8'));
        assert.ok(manifest.exports && Object.keys(manifest.exports).length, 'Missing exports');
        for (const dependency of [
            '@signalsafe/platform-core',
            '@signalsafe/platform-react',
            '@signalsafe/learning-core',
        ]) {
            assert.ok(!Object.hasOwn(manifest.dependencies ?? {}, dependency));
            assert.ok(!Object.hasOwn(manifest.peerDependencies ?? {}, dependency));
        }
        // A normal clean install exercises npm's actual peer parser and resolver.
        // Hoisted/symlinked source dependencies cannot detect invalid published ranges.
        const dependencies = {
            '@signalsafe/learning-react': `file:${join(temporary, packed.filename)}`,
            react: '18.3.1',
            'react-dom': '18.3.1',
            'react-bootstrap': '2.10.10',
            '@mdxeditor/editor': '4.2.5',
        };
        writeFileSync(
            join(temporary, 'package.json'),
            JSON.stringify({
                private: true,
                type: 'module',
                dependencies,
            }),
        );
        execFileSync(
            process.execPath,
            [
                npmCli,
                'install',
                '--ignore-scripts',
                '--strict-peer-deps',
                '--no-audit',
                '--no-fund',
            ],
            { cwd: temporary, stdio: 'pipe' },
        );
        const installedRoot = join(temporary, 'node_modules', '@signalsafe/learning-react');
        const installed = JSON.parse(readFileSync(join(installedRoot, 'package.json'), 'utf8'));
        assert.equal(installed.version, manifest.version);
        assert.deepEqual(installed.exports, manifest.exports);
        for (const entry of Object.values(installed.exports)) {
            if (typeof entry === 'string') {
                assert.ok(statSync(join(installedRoot, entry)).isFile());
            } else {
                assert.ok(statSync(join(installedRoot, entry.types)).isFile());
                assert.ok(statSync(join(installedRoot, entry.import)).isFile());
                // MDX imports CSS: execute these browser modules in the browser artifact rehearsal.
            }
        }
        console.log('Clean installed artifact boundaries, peers and public exports passed');
    } finally {
        rmSync(temporary, { recursive: true, force: true });
    }
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
    checkNpmArtifact();
}
