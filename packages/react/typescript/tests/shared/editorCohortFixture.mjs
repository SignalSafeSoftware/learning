import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const nativeEditors = {
    '@signalsafe/content-editor-react': {
        version: '0.3.0-beta.0',
        integrity:
            'sha512-uOV418m3TiH5dW5/mCdMIbsCLO/c5GXhAbKOzDuUxQU6sDuKpeFInznOCMmLO1HNlCUn0WE0EHG6EnjCygmDYg==',
    },
    '@signalsafe/slide-editor-react': {
        version: '0.2.0-beta.0',
        integrity:
            'sha512-ZArOemhqNRiyBTF7Q7iHSldVRiG40w3Qa11xru9apzY5KoF1KI9a04762ioshO1IJyaWCme48Ix3JKNKSNzgZA==',
    },
};
const nativeVersions = Object.fromEntries(
    Object.entries(nativeEditors).map(([name, entry]) => [name, entry.version]),
);

export function writeEditorCohortFixture(root) {
    const versions = {
        '@signalsafe/tree-spec-editor': '0.6.0',
        '@signalsafe/tree-spec-editor-react': '0.4.1',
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
                repository: `SignalSafeSoftware/${name.split('/')[1]}`,
                revision: 'a'.repeat(40),
                qualification: 'library-candidate',
            },
        };
        dependencies[name] = `^${version}`;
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
