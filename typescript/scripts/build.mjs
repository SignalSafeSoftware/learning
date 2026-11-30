import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve, join, dirname, sep } from 'node:path';
const require = createRequire(import.meta.url);
const project =
    process.argv.find((value) => value.startsWith('--tsconfig='))?.slice('--tsconfig='.length) ??
    'tsconfig.json';
rmSync('dist', { recursive: true, force: true });
const compilerManifest = require.resolve('typescript/package.json');
const compilerPackage = JSON.parse(readFileSync(compilerManifest, 'utf8'));
if (compilerPackage.name !== 'typescript' || typeof compilerPackage.bin?.tsc !== 'string')
    throw new Error('The declared TypeScript compiler binary is required.');
const compilerRoot = dirname(compilerManifest);
const compiler = resolve(compilerRoot, compilerPackage.bin.tsc);
if (!compiler.startsWith(compilerRoot + sep))
    throw new Error('The declared TypeScript compiler binary escapes its package.');
execFileSync(process.execPath, [compiler, '-p', resolve(project)], { stdio: 'inherit' });
function files(directory) {
    return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
        const source = join(directory, entry.name);
        return entry.isDirectory() ? files(source) : [source];
    });
}
for (const source of files('src')) {
    if (/\.css$/.test(source) || source.endsWith('.d.ts')) {
        const output = source.replace(/^src[\\/]/, 'dist/');
        mkdirSync(dirname(output), { recursive: true });
        cpSync(source, output);
    }
}
const fingerprint = Object.fromEntries(
    [...files('src'), ...files('scripts'), 'package.json', 'tsconfig.json']
        .sort()
        .map((file) => [file, createHash('sha256').update(readFileSync(file)).digest('hex')]),
);
writeFileSync('dist/source-manifest.json', JSON.stringify(fingerprint, null, 2) + '\n');
