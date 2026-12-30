import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

export const sha = data => createHash('sha256').update(data).digest('hex');
const git = ref => execFileSync('/usr/bin/git', ['rev-parse', ref], { encoding: 'utf8' }).trim();
export const revision = git('HEAD');
const tree = git('HEAD^{tree}');
export function bundle(t, source = { revision, tree }) {
    const { revision, tree } = source;
    const base = mkdtempSync(join(tmpdir(), 'learning-observe-'));
    t.after(() => rmSync(base, { recursive: true, force: true }));
    const directory = join(base, 'bundle');
    mkdirSync(directory);
    const context = {
        repository: 'SignalSafeSoftware/learning', repositoryID: '1513343442', ownerID: '274973613',
        revision, tree, runId: '12', runAttempt: '1', workflow: '.github/workflows/ci.yml', workflowID: '469915050',
        event: 'push', ref: 'refs/heads/main', conclusion: 'failure', artifacts: {},
    };
    const receipt = { revision, runId: '12', runAttempt: '1', publish: false, packages: [] };
    const scan = {
        project: 'SignalSafeSoftware_learning-successor', scope: { branch: 'main' }, revision,
        revisionEvidence: { isMain: true, commit: { sha: revision } },
        task: { analysisId: 'scan', status: 'SUCCESS' }, analysisId: 'scan', qualityGate: { status: 'OK' },
        failures: ['open finding'], measures: { sca_count_any_issue: '1' }, dependencyRisks: [{ status: 'OPEN' }, { status: 'SAFE' }, { status: 'FIXED' }],
    };
    const baseline = JSON.parse(readFileSync('docs/release-baseline.json'));
    const artifacts = { paired: { 'revision.txt': revision + '\n' }, python: { 'revision.txt': revision + '\n' } };
    for (const slot of ['core', 'react', 'python']) {
        const python = slot === 'python';
        const items = python ? artifacts.python : artifacts.paired;
        const { name, version } = python
            ? { name: 'signalsafe-learning-core', version: /^version = "(.+)"$/m.exec(readFileSync('packages/core/python/pyproject.toml', 'utf8'))[1] }
            : JSON.parse(execFileSync('/usr/bin/git', ['show', revision + ':packages/' + slot + '/typescript/package.json'], { encoding: 'utf8' }));
        const files = {};
        receipt.packages.push({ name, version, previous: baseline[name], status: 'occupied', tag: name.replace('@signalsafe/', '') + '/v' + version, files });
        if (python) {
            items.SHA256SUMS = '';
            for (const suffix of ['-py3-none-any.whl', '.tar.gz']) {
                const filename = 'signalsafe_learning_core-' + version + suffix;
                items[filename] = 'test-' + suffix;
                files[filename] = { sha256: sha(items[filename]) };
                items.SHA256SUMS += files[filename].sha256 + '  ' + filename + '\n';
            }
        } else {
            const filename = 'signalsafe-learning-' + slot + '-' + version + '.tgz';
            items[filename] = source.archives?.[slot] ?? 'test-' + slot;
            const integrity = 'sha512-' + createHash('sha512').update(items[filename]).digest('base64');
            items[filename + '.sri'] = integrity;
            files[filename] = { sha256: sha(items[filename]), integrity };
        }
    }
    function seal() {
        artifacts.receipt = { 'rehearsal.json': JSON.stringify(receipt) };
        artifacts.scan = { 'sonar-verification.json': JSON.stringify(scan, null, 2) + '\n' };
        let index = 0;
        for (const [slot, items] of Object.entries(artifacts)) {
            const cwd = join(base, slot);
            mkdirSync(cwd);
            for (const [name, bytes] of Object.entries(items)) {
                if (bytes === null) symlinkSync('other', join(cwd, name));
                else writeFileSync(join(cwd, name), bytes);
            }
            const file = join(directory, slot + '.zip');
            execFileSync('/usr/bin/zip', ['-qy', file, ...Object.keys(items)], { cwd, env: { LC_ALL: 'C' } });
            context.artifacts[slot] = { id: String(++index), digest: 'sha256:' + sha(readFileSync(file)) };
        }
        const raw = JSON.stringify(context);
        writeFileSync(join(directory, 'context.json'), raw);
        return sha(raw);
    }
    return { directory, receipt, scan, artifacts, context, seal, output: join(base, 'observation') };
}

// A local first-parent version change with no branch, credentials or remote.
function sourceFor(t, slot, beta) {
    const root = process.cwd();
    const scratch = mkdtempSync(join(tmpdir(), 'learning-source-'));
    t.after(() => {
        process.chdir(root);
        rmSync(scratch, { recursive: true, force: true });
    });
    process.chdir(scratch);
    const run = (...args) => execFileSync('/usr/bin/git',
        ['-c', 'user.name=fixture', '-c', 'user.email=test@example.invalid', ...args], {
            encoding: 'utf8', env: { TMPDIR: tmpdir(), GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null' },
        }).trim();
    run('init', '--quiet', '--object-format=sha1');
    const core = 'packages/core/typescript/package.json';
    const react = 'packages/react/typescript/package.json';
    for (const path of ['.github/workflows/ci.yml', '.github/workflows/python.yml', '.github/workflows/react-tests.yml',
        '.github/actions/setup/action.yml', '.github/actions/check-react/action.yml', '.github/actions/restore-build/action.yml',
        'yarn.lock', 'packages/core/python/uv.lock', 'package.json', core, react, 'packages/core/python/pyproject.toml',
        'scripts/audit-dependencies.mjs',
        '.yarn/patches/picomatch-npm-4.0.7-2906b103fe.patch',
        'sonar-coverage.json', 'scripts/check-paths.mjs', 'scripts/release.mjs', 'scripts/release-policy.mjs', 'docs/release-baseline.json']) {
        mkdirSync(dirname(path), { recursive: true });
        copyFileSync(join(root, path), path);
    }
    run('add', '.');
    const prior = run('commit-tree', run('write-tree'), '-m', 'before');
    const library = JSON.parse(readFileSync(core));
    const companion = JSON.parse(readFileSync(react));
    const manifest = slot === 'core' ? library : companion;
    manifest.version = beta ? '97.0.0-beta.0' : '97.0.0';
    const stable = JSON.parse(readFileSync('docs/release-baseline.json'))[library.name].version;
    const preview = library.version.includes('-') || companion.version.includes('-');
    companion.dependencies[library.name] = preview && library.version !== stable
        ? stable + ' || ' + library.version : library.version;
    writeFileSync(core, JSON.stringify(library));
    writeFileSync(react, JSON.stringify(companion));
    run('add', core, react);
    const tree = run('write-tree');
    const revision = run('commit-tree', tree, '-p', prior, '-m', 'after');
    return { tree, revision, manifest };
}

export function dispatchBundle(t, { jobs, wire, slot = 'core', beta = false }) {
    const { tree, revision, manifest } = sourceFor(t, slot, beta);
    const { approved, request } = wire(manifest.version, beta ? 'beta' : 'latest', manifest, revision, manifest.name);
    const b = bundle(t, { tree, revision, archives: { [slot]: approved.archive } });
    const { context, receipt, artifacts } = b;
    const pkg = receipt.packages.find(item => item.name === manifest.name);
    pkg.status = 'unpublished';
    const [file] = Object.keys(pkg.files);
    artifacts.candidate = { [file]: artifacts.paired[file] };
    context.event = 'workflow_dispatch';
    context.conclusion = 'success';
    const repo = { full_name: context.repository };
    context.approval = {
        actorId: '13615806', actor: 'owner', triggeringActor: 'owner', createdAt: new Date(Date.now() - 8000).toISOString(),
        pull: { number: 7, merged: true, merge_commit_sha: revision, base: { ref: 'main', repo }, head: { repo },
            labels: [{ name: beta ? 'release:beta' : 'release:stable' }] },
        jobs: [...jobs],
    };
    const policy = { repo: 'learning', candidate: pkg.name + '@' + pkg.version, approval: beta ? 'prerelease' : 'production',
        revision, runId: context.runId, pull: 7, required: jobs };
    return { ...b, policy, request, manifest, approved };
}
