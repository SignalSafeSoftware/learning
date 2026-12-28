import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { generateKeyPairSync, sign } from 'node:crypto';
import { readFileSync, readdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { bundle, dispatchBundle, revision, sha } from './learning-fixture.mjs';
import { channel } from '../scripts/release.mjs';
import { dispatchInput, privateTransfer, statement } from '../scripts/learning-evidence.mjs';

const cli = (...args) => execFileSync(process.execPath, ['scripts/private-provenance.mjs', ...args],
    { encoding: 'utf8', stdio: 'pipe', env: { ...process.env, PATH: '' } }).trim();

test('CLI signs all four files offline, preserving the failed run and withholding publication', t => {
    const { directory, output, seal } = bundle(t);
    const pin = seal();
    const { predicate } = statement(directory, pin);
    assert.deepEqual(predicate.packages.map(pkg => [pkg.name, pkg.slot]), [
        ['@signalsafe/learning-core', 'paired'],
        ['@signalsafe/learning-react', 'paired'],
        ['signalsafe-learning-core', 'python'],
    ]);
    const id = cli('observe', directory, pin, output);
    assert.match(id, /^[a-f0-9]{64}$/);
    assert.deepEqual(readdirSync(output).sort(), ['observer.der', 'statement.dsse.json']);
    assert.deepEqual(JSON.parse(cli('verify', directory, pin, output, id)), {
        verifiedObservation: true, publish: false, revision, conclusion: 'failure', dependencyFindings: 1, files: 4,
    });
    assert.throws(() => cli('observe', directory, pin, output));
    assert.throws(() => cli('verify', directory, pin, output, '0'.repeat(64)));
    assert.throws(() => cli('verify', directory, pin, output));
    assert.throws(() => cli('publish', directory, pin, output));
    writeFileSync(join(output, 'extra'), 'unexpected');
    assert.throws(() => cli('verify', directory, pin, output, id));
    assert.throws(() => statement(directory, '0'.repeat(64)), /Untrusted/);
    writeFileSync(join(directory, 'paired.zip'), 'replacement');
    assert.throws(() => statement(directory, pin), /Changed GitHub artifact/);
});

test('an offline external signer supplies only the public key and detached signature', t => {
    const { directory, output, seal } = bundle(t);
    const pin = seal();
    const { privateKey, publicKey } = generateKeyPairSync('ed25519');
    const keyFile = output + '.der';
    const request = output + '.pae';
    const signature = output + '.sig';
    const key = publicKey.export({ format: 'der', type: 'spki' });
    writeFileSync(keyFile, key);
    cli('request', directory, pin, request);
    assert.throws(() => cli('request', directory, pin, request));
    writeFileSync(signature, sign(null, readFileSync(request), privateKey));
    assert.throws(() => cli('attach', directory, pin, output, keyFile, '0'.repeat(64), signature));
    assert.equal(cli('attach', directory, pin, output, keyFile, sha(key), signature), sha(key));
    assert.equal(JSON.parse(cli('verify', directory, pin, output, sha(key))).publish, false);
    const link = output + '.link';
    symlinkSync(output, link);
    assert.throws(() => cli('verify', directory, pin, link, sha(key)));
});

test('a matching ZIP digest alone cannot establish the source, run, package or scan', t => {
    const cases = [
        b => { b.context.tree = '0'.repeat(40); },
        b => { b.context.repositoryID = '1'; },
        b => { b.receipt.runAttempt = '2'; },
        b => { b.receipt.publish = true; },
        b => { b.receipt.packages[0].name = '@signalsafe/other'; },
        b => { b.artifacts.python['revision.txt'] = 'stale'; },
        b => { b.artifacts.python.SHA256SUMS = 'wrong'; },
        b => { delete b.artifacts.python[Object.keys(b.receipt.packages[2].files)[1]]; },
        b => { b.artifacts.paired[Object.keys(b.receipt.packages[1].files)[0] + '.sri'] = 'wrong'; },
        b => { delete b.artifacts.paired[Object.keys(b.receipt.packages[1].files)[0]]; },
        b => { b.artifacts.paired.extra = 'unexpected'; },
        b => { b.artifacts.paired['revision.txt'] = null; },
        b => { b.artifacts.paired[Object.keys(b.receipt.packages[0].files)[0]] = 'repacked'; },
        b => { Object.values(b.receipt.packages[1].files)[0].integrity = 'changed'; },
        b => { b.scan.dependencyRisks[0].status = 'UNKNOWN'; },
        b => { b.scan.revision = 'stale'; },
        b => { b.scan.measures.sca_count_any_issue = null; },
        b => { b.scan.measures.sca_count_any_issue = '0'; },
    ];
    for (const change of cases) {
        const b = bundle(t);
        change(b);
        const pin = b.seal();
        assert.throws(() => statement(b.directory, pin), String(change));
    }
});

// The pinned transfer engine owns tar parsing. Exercise just the reader boundary.
const wire = (_version, _tag, manifest) => ({ approved: { archive: Buffer.from(JSON.stringify(manifest)) } });
const metadata = bytes => ({ manifest: JSON.parse(bytes) });
const jobs = ['Required migration checks'];

test('the paired Core beta requires prerelease approval and its exact sibling range', t => {
    const b = dispatchBundle(t, { jobs, wire, beta: true });
    b.policy.contextSHA256 = b.seal();
    const { evidence } = dispatchInput(b.directory, b.policy, metadata);
    assert.equal(evidence.pkg.channel, 'beta');
    assert.throws(() => dispatchInput(b.directory, { ...b.policy, approval: 'production' }, metadata));
});

for (const slot of ['core', 'react']) {
    test('selects only the tested ' + slot + ' archive and retains independent evidence', t => {
        const prior = JSON.parse(readFileSync('packages/' + slot + '/typescript/package.json'));
        const b = dispatchBundle(t, { jobs, wire, slot });
        const { policy, directory, context, receipt, scan, approved, manifest } = b;
        policy.contextSHA256 = b.seal();
        const { evidence, archives } = dispatchInput(directory, policy, metadata);
        // Exercise the host boundary with a recorder. Only the tested bytes may reach either operation.
        const authority = ({ readQualified }) => ({
            issue: (files, request) => [readQualified(), files, request],
            redeem: (proof, files, request) => [proof, files, request],
        });
        const service = privateTransfer(b.directory, { authority, metadata }, { loadPolicy: () => b.policy });
        assert.deepEqual(service.issue('request'), [evidence, archives, 'request']);
        assert.deepEqual(service.redeem('proof', 'request'), ['proof', archives, 'request']);
        const [file] = evidence.pkg.files;
        assert.deepEqual(archives, { [file.name]: approved.archive });
        assert.equal(evidence.pkg.slot, 'paired');
        assert.equal(evidence.pkg.name, manifest.name);
        assert.equal(evidence.pkg.channel, 'latest');
        assert.deepEqual(evidence.context, context);
        assert.deepEqual(evidence.receipt, receipt);
        assert.deepEqual(evidence.scan, scan);
        assert.deepEqual(evidence.previous, receipt.packages.find(pkg => pkg.name === manifest.name).previous);
        assert.equal(evidence.priorVersion, prior.version);
        assert.equal(evidence.yarn, 'yarn@4.19.0');
        assert.deepEqual(evidence.coverage, JSON.parse(readFileSync('sonar-coverage.json')));
        assert.equal(Object.keys(evidence.inputs).length, 19);
        assert.ok(Object.hasOwn(evidence.inputs, 'scripts/release-policy.mjs'));
        assert.ok(Object.hasOwn(evidence.inputs, 'scripts/audit-dependencies.mjs'));
        assert.ok(Object.hasOwn(evidence.inputs, '.yarn/patches/picomatch-npm-4.0.7-2906b103fe.patch'));
        assert.ok(Object.hasOwn(evidence.inputs, 'scripts/check-paths.mjs'));
        for (const [path, hash] of Object.entries(evidence.inputs)) assert.equal(hash, sha(readFileSync(path)));
        assert.throws(() => statement(directory, policy.contextSHA256));
        assert.throws(() => dispatchInput(directory, policy, () => ({ manifest: { ...manifest, private: true } })),
            /manifest differs/);
        assert.throws(() => dispatchInput(directory, { ...policy, approval: 'prerelease' }, metadata));
    });
}

for (const [reason, change, expected] of [
    ['a repacked candidate', b => { b.artifacts.candidate[Object.keys(b.artifacts.candidate)[0]] = 'repacked'; }, /differs from tested/],
    ['a stale baseline', b => { b.receipt.packages[0].previous.version = '0.0.1'; }, /Wrong release baseline/],
    ['a failed run', b => { b.context.conclusion = 'failure'; }, /success/],
    ['a rerun', b => { b.context.runAttempt = b.receipt.runAttempt = '2'; }, /new dispatch/],
    ['a missing check', b => { b.context.approval.jobs = []; }, /Incomplete required checks/],
    ['a different actor', b => { b.context.approval.actorId = '1'; }, /release owner/],
    ['an unchanged version', b => {
        const react = b.receipt.packages[1];
        react.status = 'unpublished';
        b.policy.candidate = react.name + '@' + react.version;
        const tag = channel(react.version);
        b.context.approval.pull.labels = [{ name: 'release:' + (tag === 'latest' ? 'stable' : tag) }];
        b.policy.approval = tag === 'latest' ? 'production' : 'prerelease';
    }, /version change/],
    ['an absent package', b => { b.policy.candidate = '@signalsafe/learning-core@99.0.0'; }, /Expected a Yarn candidate/],
    ['a Python request', b => {
        const python = b.receipt.packages[2];
        b.policy.candidate = python.name + '@' + python.version;
    }, /Expected a Yarn candidate/],
]) {
    test('rejects ' + reason + ' even when the context digest matches', t => {
        const b = dispatchBundle(t, { jobs, wire });
        change(b);
        b.policy.contextSHA256 = b.seal();
        assert.throws(() => dispatchInput(b.directory, b.policy, metadata), expected);
    });
}
