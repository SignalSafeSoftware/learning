import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export function writeEditorCohortFixture(root) {
    const versions = {
        '@signalsafe/tree-spec-editor': '0.6.0',
        '@signalsafe/tree-spec-editor-react': '0.4.0',
    };
    const cohort = { schemaVersion: 1, reactFlowVersion: '13.1.0', packages: {} };
    const dependencies = {};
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
            source: {
                repository: `SignalSafeSoftware/${name.split('/')[1]}`,
                revision: 'a'.repeat(40),
                qualification: 'library-candidate',
            },
        };
        dependencies[name] = `^${version}`;
        devDependencies[name] = `file:../${path}`;
    }
    mkdirSync(join(root, 'docs'), { recursive: true });
    writeFileSync(join(root, 'docs/reactflow13-cohort.json'), JSON.stringify(cohort));
    return { cohort, dependencies, devDependencies };
}

export function writeInstalledEditorCohortFixture(root) {
    for (const [name, version] of Object.entries({
        '@signalsafe/tree-spec-editor': '0.6.0',
        '@signalsafe/tree-spec-editor-react': '0.4.0',
        '@xyflow/react': '13.1.0',
    })) {
        const directory = join(root, 'node_modules', name);
        mkdirSync(directory, { recursive: true });
        writeFileSync(
            join(directory, 'package.json'),
            JSON.stringify({ name, version, peerDependencies: { '@xyflow/react': '^13.1.0' } }),
        );
    }
}
