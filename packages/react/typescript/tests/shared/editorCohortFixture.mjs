import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const nativeEditors = {
    '@signalsafe/content-editor-react': {
        version: '0.3.0',
        integrity:
            'sha512-ORRiPGm16HI9qrV0AHCMKVLZJwEhkbl2c6EoMFNM5xAS8WUw1QIHFYnyv2SKWQqhuPBTb/pE0DGiqWgCTkQftQ==',
    },
    '@signalsafe/slide-editor-react': {
        version: '0.2.0',
        integrity:
            'sha512-p7mFvSz5WwmL01XmHxChlefJwaS1iUuPN0L5NS0/davBc9kATNbiWtyKDuEvleo7aOa1vYFDlydMf70l1ZYbgQ==',
    },
};
const nativeVersions = Object.fromEntries(
    Object.entries(nativeEditors).map(([name, entry]) => [name, entry.version]),
);

export function writeEditorCohortFixture(root) {
    const versions = {
        '@signalsafe/tree-spec-editor': '0.7.0',
        '@signalsafe/tree-spec-editor-react': '0.5.0',
    };
    const cohort = { schemaVersion: 1, reactFlowVersion: '13.1.0', packages: {} };
    const dependencies = { ...nativeVersions };
    const devDependencies = { '@xyflow/react': cohort.reactFlowVersion };
    for (const [name, version] of Object.entries(versions)) {
        const path = `vendor/reactflow13/${name.slice(1).replace('/', '-')}-${version}.tgz`;
        const bytes = Buffer.from(`${name}@${version}: synthetic unit fixture`);
        mkdirSync(dirname(join(root, path)), { recursive: true });
        writeFileSync(join(root, path), bytes);
        cohort.packages[name] = {
            version,
            path,
            sha256: createHash('sha256').update(bytes).digest('hex'),
            integrity: `sha512-${createHash('sha512').update(bytes).digest('base64')}`,
            registryTarball: `https://registry.npmjs.org/${name}/-/${name.split('/')[1]}-${version}.tgz`,
            registryPublished: true,
            source: {
                repository: 'SignalSafeSoftware/tree-spec-editors',
                revision: 'a'.repeat(40),
                qualification: 'library-candidate',
            },
        };
        dependencies[name] = version;
        devDependencies[name] = version;
    }
    mkdirSync(join(root, 'docs'), { recursive: true });
    writeFileSync(join(root, 'docs/reactflow13-cohort.json'), JSON.stringify(cohort));
    return { cohort, dependencies, devDependencies };
}

export function writeInstalledEditorCohortFixture(
    root,
    cohort = JSON.parse(readFileSync(join(root, 'docs/reactflow13-cohort.json'), 'utf8')),
) {
    const lock = { packages: {} };
    const versions = Object.fromEntries(
        Object.entries(cohort.packages).map(([name, entry]) => [name, entry.version]),
    );
    versions['@xyflow/react'] = cohort.reactFlowVersion;
    Object.assign(versions, nativeVersions);
    for (const [name, entry] of Object.entries(nativeEditors)) {
        lock.packages['node_modules/' + name] = {
            ...entry,
            resolved:
                'https://registry.npmjs.org/' +
                name +
                '/-/' +
                name.split('/')[1] +
                '-' +
                entry.version +
                '.tgz',
        };
    }
    for (const [name, version] of Object.entries(versions)) {
        const directory = join(root, 'node_modules', name);
        mkdirSync(directory, { recursive: true });
        const approved = cohort.packages[name];
        if (approved)
            lock.packages[`node_modules/${name}`] = {
                version,
                resolved: approved.registryTarball,
                integrity: approved.integrity,
            };
        writeFileSync(
            join(directory, 'package.json'),
            JSON.stringify({ name, version, peerDependencies: { '@xyflow/react': '^13.1.0' } }),
        );
    }
    writeFileSync(join(root, 'package-lock.json'), JSON.stringify(lock));
}
