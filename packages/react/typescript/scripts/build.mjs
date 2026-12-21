import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve, join, dirname, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url);

export function buildPackage(root = process.cwd(), args = process.argv) {
    const project =
        args.find((value) => value.startsWith('--tsconfig='))?.slice('--tsconfig='.length) ??
        'tsconfig.json';
    rmSync(resolve(root, 'dist'), { recursive: true, force: true });
    const compilerManifest = require.resolve('typescript/package.json');
    const compilerPackage = JSON.parse(readFileSync(compilerManifest, 'utf8'));
    if (compilerPackage.name !== 'typescript' || typeof compilerPackage.bin?.tsc !== 'string')
        throw new Error('The declared TypeScript compiler binary is required.');
    const compilerRoot = dirname(compilerManifest);
    const compiler = resolve(compilerRoot, compilerPackage.bin.tsc);
    if (!compiler.startsWith(compilerRoot + sep))
        throw new Error('The declared TypeScript compiler binary escapes its package.');
    execFileSync(process.execPath, [compiler, '-p', resolve(root, project)], {
        cwd: root,
        stdio: 'inherit',
    });
    function files(directory) {
        return readdirSync(resolve(root, directory), { withFileTypes: true }).flatMap((entry) => {
            const source = join(directory, entry.name);
            return entry.isDirectory() ? files(source) : [source];
        });
    }
    for (const source of files('src')) {
        if (source.endsWith('.css') || source.endsWith('.d.ts')) {
            const output = source.replace(/^src[\\/]/, 'dist/');
            mkdirSync(dirname(resolve(root, output)), { recursive: true });
            cpSync(resolve(root, source), resolve(root, output));
        }
    }
    const fingerprint = Object.fromEntries(
        [...files('src'), ...files('scripts'), 'package.json', 'tsconfig.json']
            .sort((left, right) => {
                if (left < right) return -1;
                return Number(left > right);
            })
            .map((file) => [
                file,
                createHash('sha256')
                    .update(readFileSync(resolve(root, file)))
                    .digest('hex'),
            ]),
    );
    writeFileSync(
        resolve(root, 'dist/source-manifest.json'),
        JSON.stringify(fingerprint, null, 2) + '\n',
    );
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
    buildPackage();
}
