// @vitest-environment node
import { afterEach, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
    assertInstalledEditorCohort,
    assertInstalledGraph,
    editorCohortDependencies,
} from '../../scripts/check_npm_artifact.mjs';
import {
    writeEditorCohortFixture,
    writeInstalledEditorCohortFixture,
} from './shared/editorCohortFixture.mjs';
const roots = [];
function fixture() {
    const root = mkdtempSync(join(tmpdir(), 'learning-editor-cohort-'));
    roots.push(root);
    const { cohort, dependencies, devDependencies } = writeEditorCohortFixture(root);
    mkdirSync(join(root, 'typescript'));
    const manifest = { dependencies, devDependencies };
    writeFileSync(join(root, 'typescript/package.json'), JSON.stringify(manifest));
    return { root, cohort, manifest };
}
afterEach(() => {
    for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

it('inspects scoped and nested installed packages while ignoring npm internal entries', () => {
    const { root } = fixture();
    writeInstalledEditorCohortFixture(root);
    mkdirSync(join(root, 'node_modules/.bin'));
    const nested = join(root, 'node_modules/@signalsafe/tree-spec-editor/node_modules/current');
    mkdirSync(nested, { recursive: true });
    writeFileSync(join(nested, 'package.json'), JSON.stringify({ name: 'current' }));
    expect(() => assertInstalledGraph(root)).not.toThrow();
});

it.each([
    'reactflow',
    '@reactflow/core',
    'alias-reactflow',
    'alias-core',
    'alias-puck',
    'alias-flat',
    'alias-page',
    'missing-name',
    'malformed',
    'symlink',
    'unexpected-file',
])('rejects an incorrect nested actual installed graph: %s', (failure) => {
    const { root } = fixture();
    writeInstalledEditorCohortFixture(root);
    const modules = join(root, 'node_modules/@signalsafe/tree-spec-editor/node_modules');
    mkdirSync(modules);
    const name = failure === '@reactflow/core' ? '@reactflow/core' : 'nested-alias';
    const target = join(modules, failure === 'reactflow' ? 'reactflow' : name);
    if (failure === 'unexpected-file') writeFileSync(target, 'not a package');
    else if (failure === 'symlink')
        symlinkSync(join(root, 'node_modules/@xyflow/react'), target, 'dir');
    else {
        mkdirSync(target, { recursive: true });
        const installed = { name: 'current' };
        if (failure === 'alias-reactflow') installed.name = 'reactflow';
        if (failure === 'alias-core') installed.name = '@reactflow/core';
        if (failure === 'alias-puck') installed.name = '@puckeditor/core';
        if (failure === 'alias-flat') installed.name = 'flat';
        if (failure === 'alias-page') installed.name = '@signalsafe/content-editor-react';
        if (failure === 'missing-name') delete installed.name;
        writeFileSync(
            join(target, 'package.json'),
            failure === 'malformed' ? '{' : JSON.stringify(installed),
        );
    }
    expect(() => assertInstalledGraph(root)).toThrow();
});
it('resolves portable editor archives only after checking the actual owned bytes and declarations', () => {
    const { root, cohort } = fixture();
    const actual = editorCohortDependencies(root);
    expect(actual['@xyflow/react']).toBe('13.1.0');
    for (const [name, entry] of Object.entries(cohort.packages))
        expect(actual[name]).toBe(entry.version);
    writeInstalledEditorCohortFixture(root);
    expect(() => assertInstalledEditorCohort(root, root)).not.toThrow();
});
it.each([
    'schema',
    'extra-package',
    'flow-version',
    'flow-dev-pin',
    'version',
    'runtime-range',
    'dev-pin',
    'integrity',
    'integrity-shape',
    'unpublished',
    'registry-url',
    'path',
    'hash-shape',
    'source-repository',
    'source-revision',
    'qualification',
    'digest',
    'missing',
    'symlink',
])('rejects an unqualified portable editor cohort: %s', (failure) => {
    const { root, cohort, manifest } = fixture();
    const name = '@signalsafe/tree-spec-editor';
    const entry = cohort.packages[name];
    if (failure === 'schema') cohort.schemaVersion = 2;
    if (failure === 'extra-package') cohort.packages.unexpected = entry;
    if (failure === 'flow-version') cohort.reactFlowVersion = '12.0.0';
    if (failure === 'flow-dev-pin') manifest.devDependencies['@xyflow/react'] = '12.0.0';
    if (failure === 'version') entry.version = '../outside';
    if (failure === 'runtime-range') manifest.dependencies[name] = '^0.5.6';
    if (failure === 'dev-pin') manifest.devDependencies[name] = '0.5.6';
    if (failure === 'integrity') entry.integrity = `sha512-${Buffer.alloc(64).toString('base64')}`;
    if (failure === 'integrity-shape') entry.integrity = 'sha512-wrong';
    if (failure === 'unpublished') entry.registryPublished = false;
    if (failure === 'registry-url') entry.registryTarball = 'file:../unreviewed.tgz';
    if (failure === 'path') entry.path = '../outside.tgz';
    if (failure === 'hash-shape') entry.sha256 = 'not a digest';
    if (failure === 'source-repository') entry.source.repository = 'Unrelated/package';
    if (failure === 'source-revision') entry.source.revision = 'main';
    if (failure === 'qualification') entry.source.qualification = 'assumed-clean';
    if (failure === 'digest') writeFileSync(join(root, entry.path), 'replaced bytes');
    if (failure === 'missing' || failure === 'symlink') rmSync(join(root, entry.path));
    if (failure === 'symlink')
        symlinkSync(join(root, 'typescript/package.json'), join(root, entry.path));
    writeFileSync(join(root, 'docs/reactflow13-cohort.json'), JSON.stringify(cohort));
    writeFileSync(join(root, 'typescript/package.json'), JSON.stringify(manifest));
    expect(() => editorCohortDependencies(root)).toThrow();
});
it.each([
    'name',
    'version',
    'flow-peer',
    'legacy-peer',
    'flow-name',
    'flow-version',
    'legacy-install',
    'legacy-core',
    'locked-version',
    'locked-url',
    'locked-integrity',
    'page-path',
    'page-duplicate',
    'page-alias',
    'page-replaced',
    'page-integrity',
    'page-registry',
    'page-version',
    'slide-integrity',
])('rejects incorrect installed editor identity or a legacy graph: %s', (failure) => {
    const { root } = fixture();
    writeInstalledEditorCohortFixture(root);
    const editorPath = join(root, 'node_modules/@signalsafe/tree-spec-editor/package.json');
    const editor = JSON.parse(readFileSync(editorPath, 'utf8'));
    const lockPath = join(root, 'package-lock.json');
    const lock = JSON.parse(readFileSync(lockPath, 'utf8'));
    const locked = lock.packages['node_modules/@signalsafe/tree-spec-editor'];
    if (failure === 'locked-version') locked.version = '0.5.6';
    if (failure === 'locked-url') locked.resolved = 'file:../unreviewed.tgz';
    if (failure === 'locked-integrity') locked.integrity = 'sha512-wrong';
    const location = 'node_modules/@signalsafe/content-editor-react';
    if (failure === 'slide-integrity')
        lock.packages['node_modules/@signalsafe/slide-editor-react'].integrity = 'sha512-wrong';
    const page = lock.packages[location];
    if (failure === 'page-path') page.resolved = 'file:../other.tgz';
    if (failure === 'page-duplicate') lock.packages['nested/' + location] = page;
    if (failure === 'page-alias')
        lock.packages['node_modules/alias'] = { ...page, name: '@signalsafe/content-editor-react' };
    if (failure === 'page-replaced')
        writeFileSync(join(root, location, 'package.json'), JSON.stringify({ name: 'unrelated' }));
    if (failure === 'page-integrity') page.integrity = 'sha512-wrong';
    if (failure === 'page-registry') page.resolved = 'https://registry.npmjs.org/page.tgz';
    if (failure === 'page-version') page.version = '0.1.19';
    writeFileSync(lockPath, JSON.stringify(lock));
    const flowPath = join(root, 'node_modules/@xyflow/react/package.json');
    const flow = JSON.parse(readFileSync(flowPath, 'utf8'));
    if (failure === 'name') editor.name = '@fixture/unrelated';
    if (failure === 'version') editor.version = '0.5.6';
    if (failure === 'flow-peer') editor.peerDependencies['@xyflow/react'] = '^12.0.0';
    if (failure === 'legacy-peer') editor.peerDependencies.reactflow = '^11.0.0';
    if (failure === 'flow-name') flow.name = 'reactflow';
    if (failure === 'flow-version') flow.version = '12.0.0';
    if (failure === 'legacy-install') mkdirSync(join(root, 'node_modules/reactflow'));
    if (failure === 'legacy-core')
        mkdirSync(join(root, 'node_modules/@reactflow/core'), { recursive: true });
    writeFileSync(editorPath, JSON.stringify(editor));
    writeFileSync(flowPath, JSON.stringify(flow));
    expect(() => assertInstalledEditorCohort(root, root)).toThrow();
});
