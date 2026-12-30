import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { closeSync, constants, fstatSync, lstatSync, mkdtempSync, openSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { corePin } from './release-policy.mjs';
import { approve, assertRehearsalReceipt, channel } from './release.mjs';

const slots = ['paired', 'python', 'receipt', 'scan'];
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const limit = 16 * 1024 * 1024;

function exactNames(names, expected) {
    assert.deepEqual(names.sort(), expected.sort(), 'Unexpected evidence files');
}

export function regularFile(path) {
    const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    try {
        const info = fstatSync(fd);
        assert(info.isFile() && info.size > 0 && info.size <= limit, 'Invalid evidence file');
        return readFileSync(fd);
    } finally {
        closeSync(fd);
    }
}

export function checkDirectory(directory, expected) {
    assert(lstatSync(directory).isDirectory(), 'Expected an evidence directory');
    exactNames(readdirSync(directory), expected);
}

function contextFor(directory, pin, dispatch) {
    const expected = dispatch ? [...slots, 'candidate'] : slots;
    checkDirectory(directory, ['context.json', ...expected.map(slot => slot + '.zip')]);
    const raw = regularFile(join(directory, 'context.json'));
    assert(sha256(raw) === pin, 'Untrusted collection');
    const context = JSON.parse(raw);
    assert(raw.equals(Buffer.from(JSON.stringify(context))), 'Noncanonical context');
    const { revision, tree, runId, runAttempt, conclusion, artifacts } = context;
    assert.match(revision, /^[a-f0-9]{40}$/);
    assert.match(tree, /^[a-f0-9]{40}$/);
    assert(['success', 'failure'].includes(conclusion));
    exactNames(Object.keys(artifacts), [...expected]);
    const ids = expected.map(slot => artifacts[slot].id);
    assert.equal(new Set(ids).size, expected.length);
    for (const id of [runId, runAttempt, ...ids]) assert(typeof id === 'string' && /^[1-9]\d*$/.test(id));
    assert.deepEqual(context, {
        repository: 'SignalSafeSoftware/learning', repositoryID: '1513343442', ownerID: '274973613',
        revision, tree, runId, runAttempt, conclusion, artifacts,
        workflow: '.github/workflows/ci.yml', workflowID: '469915050', event: dispatch ? 'workflow_dispatch' : 'push',
        ref: 'refs/heads/main', ...(dispatch ? { approval: context.approval } : {}),
    });
    return context;
}

// Read selected members only, from a private copy of the authenticated bytes. Never unpack into a checkout.
function members(directory, context, slot, names) {
    const bytes = regularFile(join(directory, slot + '.zip'));
    const artifact = context.artifacts[slot];
    assert.deepEqual(artifact, { id: artifact.id, digest: 'sha256:' + sha256(bytes) }, 'Changed GitHub artifact');
    const cwd = mkdtempSync(join(tmpdir(), 'learning-zip-'));
    try {
        writeFileSync(join(cwd, 'input.zip'), bytes, { flag: 'wx', mode: 0o600 });
        const unzip = (mode, ...args) => execFileSync('/usr/bin/unzip', [mode, 'input.zip', ...args],
            { cwd, env: { LC_ALL: 'C' }, stdio: 'pipe', maxBuffer: limit, timeout: 10000 });
        // Info-ZIP's long listing includes Unix file type and uncompressed length.
        const entries = unzip('-Zl').toString().trimEnd().split('\n').slice(2, -1);
        assert.equal(entries.length, names.length);
        for (const line of entries) {
            const [mode, version, host, size] = line.split(/\s+/, 4);
            assert.match(mode, /^-[rwx-]{9}$/, 'Expected regular ZIP member');
            assert.match(version, /^\d+\.\d+$/);
            assert.equal(host, 'unx');
            assert.match(size, /^\d+$/);
            assert(Number(size) <= limit, 'Oversized ZIP member');
        }
        exactNames(unzip('-Z1').toString().trimEnd().split('\n'), [...names]);
        return Object.fromEntries(names.map(name => [name, unzip('-p', name)]));
    } finally {
        rmSync(cwd, { recursive: true });
    }
}

function git(...args) {
    return execFileSync('/usr/bin/git', ['--no-lazy-fetch', '--no-replace-objects', ...args], {
        env: {
            TMPDIR: tmpdir(), GIT_ALLOW_PROTOCOL: '',
            GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null',
        },
        stdio: 'pipe', maxBuffer: limit, timeout: 10000,
    });
}

function buildInputs({ revision, tree, workflow }, dispatch) {
    assert.equal(git('rev-parse', '--verify', revision + '^{tree}').toString().trim(), tree);
    const paths = [workflow, '.github/workflows/python.yml', '.github/workflows/react-tests.yml',
        '.github/actions/setup/action.yml', '.github/actions/check-react/action.yml', '.github/actions/restore-build/action.yml',
        'yarn.lock', 'packages/core/python/uv.lock', 'package.json',
        'packages/core/typescript/package.json', 'packages/react/typescript/package.json', 'packages/core/python/pyproject.toml'];
    if (dispatch) paths.push('scripts/audit-dependencies.mjs',
        '.yarn/patches/picomatch-npm-4.0.7-2906b103fe.patch',
        'sonar-coverage.json', 'scripts/check-paths.mjs', 'scripts/release.mjs', 'scripts/release-policy.mjs', 'docs/release-baseline.json');
    const inputs = Object.fromEntries(paths.map(path => [path, git('cat-file', 'blob', revision + ':' + path)]));
    return {
        hashes: Object.fromEntries(paths.map(path => [path, sha256(inputs[path])])),
        yarn: JSON.parse(inputs['package.json']).packageManager,
        inputs,
    };
}

function distribution(slot, pkg, inputs) {
    const { name, version, status, tag } = pkg;
    assert(['occupied', 'unpublished'].includes(status));
    assert.equal(tag, name.replace('@signalsafe/', '') + '/v' + version);
    if (slot === 'python') {
        assert.equal(name, 'signalsafe-learning-core');
        assert.match(version, /^\d+\.\d+\.\d+$/);
        const project = inputs['packages/core/python/pyproject.toml'].toString().split('[project]\n')[1];
        assert(project.startsWith('name = "' + name + '"\nversion = "' + version + '"\n'));
        const stem = 'signalsafe_learning_core-' + version;
        return { pkg, registry: 'https://pypi.org', files: [stem + '-py3-none-any.whl', stem + '.tar.gz'], sidecar: 'SHA256SUMS' };
    }
    const source = JSON.parse(inputs['packages/' + slot + '/typescript/package.json']);
    assert.equal(name, '@signalsafe/learning-' + slot);
    assert.equal(source.name, name);
    assert.equal(source.version, version);
    const filename = 'signalsafe-learning-' + slot + '-' + version + '.tgz';
    return { pkg, registry: 'https://registry.npmjs.org', channel: channel(version), files: [filename], sidecar: filename + '.sri' };
}

function subjects(slot, { pkg, files, sidecar, ...target }, contents) {
    exactNames(Object.keys(pkg.files), [...files]);
    const npm = slot !== 'python';
    const result = files.map(name => {
        const bytes = contents[name];
        const digest = { sha256: sha256(bytes) };
        assert(bytes.length && pkg.files[name].sha256 === digest.sha256, 'Artifact checksum mismatch');
        if (npm) {
            const hash = createHash('sha512').update(bytes).digest();
            digest.sha512 = hash.toString('hex');
            const sri = 'sha512-' + hash.toString('base64');
            assert(pkg.files[name].integrity === sri && contents[sidecar].toString() === sri, 'Yarn integrity mismatch');
        }
        return { name, digest, size: bytes.length };
    });
    if (!npm) {
        const sums = result.map(file => file.digest.sha256 + '  ' + file.name + '\n').join('');
        assert(contents[sidecar].toString() === sums, 'Python integrity mismatch');
    }
    return { slot, name: pkg.name, version: pkg.version, status: pkg.status, ...target, files: result };
}

function producer(directory, context, slot, packages) {
    const names = packages.flatMap(target => [...target.files, target.sidecar]);
    const contents = members(directory, context, slot, [...names, 'revision.txt']);
    assert(contents['revision.txt'].equals(Buffer.from(context.revision + '\n')), 'Wrong producer revision');
    return { contents, packages: packages.map(target => subjects(slot, target, contents)) };
}

function report(bytes) {
    const value = JSON.parse(bytes);
    assert(bytes.equals(Buffer.from(JSON.stringify(value))) ||
        bytes.equals(Buffer.from(JSON.stringify(value, null, 2) + '\n')), 'Noncanonical report');
    return value;
}

function sonarEvidence(bytes, revision, scan) {
    assert.equal(scan.project, 'SignalSafeSoftware_learning-successor');
    assert.deepEqual(scan.scope, { branch: 'main' });
    assert(scan.revision === revision && scan.revisionEvidence.isMain === true && scan.revisionEvidence.commit.sha === revision);
    assert(scan.analysisId && scan.task.analysisId === scan.analysisId && scan.task.status === 'SUCCESS');
    assert(Array.isArray(scan.failures) && typeof scan.qualityGate.status === 'string');
    const findings = scan.dependencyRisks.filter(({ status }) => {
        assert(['OPEN', 'CONFIRMED', 'ACCEPTED', 'SAFE', 'FIXED'].includes(status), 'Unknown dependency status');
        return status !== 'SAFE' && status !== 'FIXED';
    }).length;
    assert.equal(scan.measures.sca_count_any_issue, String(findings), 'Incomplete dependency inventory');
    return { sha256: sha256(bytes), analysis: scan.analysisId, gate: scan.qualityGate.status,
        dependencyFindings: findings, inventoryFailures: scan.failures.length };
}

function reconstruct(directory, pin, dispatch) {
    const context = contextFor(directory, pin, dispatch);
    const { inputs, hashes, yarn } = buildInputs(context, dispatch);
    const raw = members(directory, context, 'receipt', ['rehearsal.json'])['rehearsal.json'];
    const receipt = report(raw);
    assertRehearsalReceipt(receipt);
    assert(receipt.revision === context.revision &&
        receipt.runId === context.runId && receipt.runAttempt === context.runAttempt, 'Wrong rehearsal receipt');
    assert.equal(receipt.packages.length, 3);
    const [core, react, python] = receipt.packages;
    const paired = producer(directory, context, 'paired', [
        distribution('core', core, inputs), distribution('react', react, inputs),
    ]);
    const separate = producer(directory, context, 'python', [distribution('python', python, inputs)]);
    const packages = [...paired.packages, ...separate.packages];
    const bytes = members(directory, context, 'scan', ['sonar-verification.json'])['sonar-verification.json'];
    const scan = report(bytes);
    const sonar = sonarEvidence(bytes, context.revision, scan);
    return { context, inputs, hashes, yarn, raw, receipt, packages, sonar, scan, paired: paired.contents };
}

export function statement(directory, pin) {
    const { context, hashes, yarn, raw, packages, sonar } = reconstruct(directory, pin, false);
    return {
        _type: 'https://in-toto.io/Statement/v1',
        subject: packages.flatMap(pkg => pkg.files.map(({ name, digest }) => ({ name, digest }))),
        predicateType: 'https://github.com/SignalSafeSoftware/learning/private-rehearsal/v1',
        predicate: { publish: false, contextSHA256: pin, context, inputs: hashes, yarn,
            receiptSHA256: sha256(raw), sonar, packages },
    };
}

function checkApproval(policy, context, receipt) {
    const { approval: intent, revision, runId, runAttempt, ref, repository } = context;
    assert.equal(policy.repo, 'learning');
    assert.equal(revision, policy.revision);
    assert.equal(runId, policy.runId);
    assert.equal(context.conclusion, 'success');
    assert(Number.isSafeInteger(policy.pull) && policy.pull > 0);
    assert.equal(intent.pull.number, policy.pull);
    assert.match(intent.actor, /^[a-zA-Z0-9-]+$/);
    assert.equal(typeof intent.createdAt, 'string');
    assert(Number.isFinite(Date.parse(intent.createdAt)));
    assert(intent.pull.labels.every(label => typeof label.name === 'string'));
    assert.deepEqual(intent.jobs, policy.required, 'Incomplete required checks');
    approve({
        GITHUB_ACTOR: intent.actor, GITHUB_ACTOR_ID: intent.actorId, GITHUB_TRIGGERING_ACTOR: intent.triggeringActor,
        GITHUB_RUN_ID: runId, GITHUB_RUN_ATTEMPT: runAttempt, GITHUB_REF: ref, GITHUB_SHA: revision,
        GITHUB_REPOSITORY: repository, RELEASE_CANDIDATE: policy.candidate, RELEASE_APPROVAL: policy.approval,
    }, revision, intent.pull, receipt);
}

// Supply only the requested Yarn archive to the independent transfer verifier.
// Both members of the paired build and the separate Python job must still verify.
export function dispatchInput(directory, policy, metadata) {
    const { context, inputs, hashes, yarn, receipt, packages, scan, paired } =
        reconstruct(directory, policy.contextSHA256, true);
    const pkg = packages.find(item => item.name + '@' + item.version === policy.candidate);
    assert(pkg?.slot === 'paired', 'Expected a Yarn candidate');
    checkApproval(policy, context, receipt);
    assert.equal(yarn, 'yarn@4.19.0');
    const [core] = packages;
    const react = JSON.parse(inputs['packages/react/typescript/package.json']);
    const path = 'packages/' + (pkg === core ? 'core' : 'react') + '/typescript/package.json';
    const prior = JSON.parse(git('cat-file', 'blob', context.revision + '^1:' + path));
    assert.equal(prior.name, pkg.name);
    assert.notEqual(prior.version, pkg.version, 'Expected a version change in the merged revision');
    const baseline = JSON.parse(inputs['docs/release-baseline.json']);
    for (const item of receipt.packages) assert.deepEqual(item.previous, baseline[item.name], 'Wrong release baseline');
    assert.equal(react.dependencies[core.name], corePin(core.version, baseline[core.name].version, react.version), 'Core pin mismatch');
    const previous = baseline[pkg.name];
    assert.match(previous.integrity, /^sha512-[A-Za-z0-9+/]{86}==$/);
    const [file] = pkg.files;
    const archives = members(directory, context, 'candidate', [file.name]);
    assert(archives[file.name].equals(paired[file.name]), 'Candidate differs from tested bytes');
    const { manifest } = metadata(archives[file.name]);
    assert.deepEqual(manifest, JSON.parse(inputs[path]), 'Published manifest differs from source');
    assert.deepEqual(manifest.publishConfig, { access: 'public' });
    for (const hook of ['preinstall', 'install', 'postinstall']) assert(!Object.hasOwn(manifest.scripts, hook));
    const evidence = { context, yarn, inputs: hashes, scan, coverage: JSON.parse(inputs['sonar-coverage.json']),
        receipt, pkg, priorVersion: prior.version, previous };
    return { evidence, archives };
}

// Installed on the trusted host with the independently pinned Platform verifier.
// The caller supplies a captured request, never a replacement package or evidence reader.
export function privateTransfer(directory, { authority, metadata }, services) {
    const read = () => dispatchInput(directory, services.loadPolicy(), metadata);
    const verifier = authority({ ...services, readQualified: () => read().evidence });
    return Object.freeze({
        issue: request => verifier.issue(read().archives, request),
        redeem: (proof, request) => verifier.redeem(proof, read().archives, request),
    });
}
