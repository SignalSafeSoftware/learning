import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve, join, dirname } from 'node:path';
const require = createRequire(import.meta.url);
const project =
    process.argv.find((value) => value.startsWith('--tsconfig='))?.slice('--tsconfig='.length) ??
    'tsconfig.json';
execFileSync(process.execPath, ['scripts/generate-device-contract.mjs', '--check'], {
    stdio: 'inherit',
});
rmSync('dist', { recursive: true, force: true });
const compilerManifestPath = require.resolve('typescript/package.json');
const compilerManifest = JSON.parse(readFileSync(compilerManifestPath, 'utf8'));
const compilerEntry = compilerManifest.bin?.tsc;
if (typeof compilerEntry !== 'string') {
    throw new TypeError('The installed TypeScript package does not declare its tsc executable.');
}
const compilerBinary = resolve(dirname(compilerManifestPath), compilerEntry);
execFileSync(process.execPath, [compilerBinary, '-p', resolve(project)], {
    stdio: 'inherit',
});
function files(directory) {
    return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
        const source = join(directory, entry.name);
        return entry.isDirectory() ? files(source) : [source];
    });
}
for (const source of files('src')) {
    if (source.endsWith('.css') || source.endsWith('.d.ts')) {
        const output = source.replace(/^src[\\/]/, 'dist/');
        mkdirSync(dirname(output), { recursive: true });
        cpSync(source, output);
    }
}
const fingerprint = Object.fromEntries(
    [...files('src'), ...files('scripts'), 'package.json', 'tsconfig.json']
        .sort((left, right) => Number(left > right) - Number(left < right))
        .map((file) => [file, createHash('sha256').update(readFileSync(file)).digest('hex')]),
);
writeFileSync('dist/source-manifest.json', JSON.stringify(fingerprint, null, 2) + '\n');
