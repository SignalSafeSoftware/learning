# Learning

## Verify the native editors

Learning uses exact Page and Slide releases from npm. Verify both tarballs, their
provenance, lockfile checksums and single installed copies before accepting an
update. Do not use source overrides, local archives or cross-repository credentials.

Publishing remains paused. This successor preserves the import history with sanitized commit IDs. Original signatures apply only to the private originals, which must remain private.

Verification workspace for [Learning Core](packages/core/docs/README.md) and [Learning React](packages/react/docs/README.md). The import has both [source commits](upstreams.json) as parents. The libraries keep their original names and versions.

| Distribution | Version | Source |
| --- | --- | --- |
| @signalsafe/learning-core | 0.6.0-beta.0 | [Core TypeScript](packages/core/typescript) |
| signalsafe-learning-core | 0.9.0 | [Core Python](packages/core/python) |
| @signalsafe/learning-react | 0.8.0-beta.0 | [React](packages/react/typescript) |

## Local verification

Use Node 24 or 26, Yarn 4.19.0 and npm 11.21.2. Run these from the repository root.

```sh
yarn install --immutable --mode=skip-build
yarn dedupe --check
yarn npm audit --all --recursive
npm run audit:dependencies
yarn build:workspaces
yarn lint:tooling
yarn workspaces foreach -A run lint
yarn workspace @signalsafe/learning-react showcase:lint
yarn workspace @signalsafe/learning-core test
yarn workspace @signalsafe/learning-core coverage:contracts
yarn workspace @signalsafe/learning-react test:coverage
yarn workspace @signalsafe/learning-react showcase:build
```

React uses the local Core workspace. Keep its version in sync with the published dependency. For isolated archive checks, run `node scripts/restore-editor-fixtures.mjs` in a clean checkout to verify and restore the sealed TreeSpec fixtures. The workspace supplies the same missing peer providers as the original npm installs. Remove each version-specific Yarn package extension when the upstream declares the provider and both installed consumer checks pass.

For Python 3.12–3.15, run `uv sync --frozen --group dev --no-build --no-install-project` under packages/core/python. The [Python matrix](.github/workflows/python.yml) checks minimum and latest compatible versions with wheel hashes. Use only a disposable PostgreSQL database for integration tests.

## Parallel verification

[React tests](.github/workflows/react-tests.yml) run in three shards each on Node 24 and 26. Each runtime merges its own V8 reports, checks every discovered file ran once with no skipped tests, and enforces the normal 100% per-file thresholds. Use `yarn workspace @signalsafe/learning-react test:coverage` for the same coverage checks locally without sharding.

The Node 24 build supplies both the installed consumer checks and four browser jobs. To reproduce a browser shard after building Core, run `yarn showcase:build`, `yarn playwright install chromium` and `node tests/browser/runShard.mjs 1/4` from `packages/react/typescript`. Replace `1/4` with each shard in turn for a full run. The [browser schedule](packages/react/typescript/tests/browser/shards.mjs) uses historical timings and verifies all ten inspector themes plus light and dark contrast at six widths per theme.

## Release rehearsal

Run the existing verification workflow. The Node 24 paired install supplies both npm archives. React accepts the exact stable Core baseline or the paired Core beta. Verify both combinations.
The Python 3.12 minimum job fingerprints its wheel and source distribution before consumer tests and checks both afterward. The other runtime, coverage, audit and browser checks remain required where applicable.

The rehearsal downloads only this run and attempt’s candidates. It checks the revision, digests, embedded metadata, [reviewed registry baselines](docs/release-baseline.json) and proposed distribution-specific tags. It never invokes package lifecycle hooks or writes to a registry. After an upstream release, review the registry hashes against independent release evidence before updating the baseline.

Inspect the `rehearsal-<run>-<attempt>` receipt and its artifact ID and digest in the job summary. Candidates expire after one day and the receipt after seven. Rerun the entire workflow for a new attempt. A receipt always records `publish: false` and can precede a failed gate. Occupied versions require a new version. An absent version conveys no release authorization or provenance.

## Release boundary

These workflows verify the packages and the browser showcase. The optional beta job can request npm staging only. Pages deployment stays separate. Release documents inside the imported packages describe their original repositories. Keep new releases paused when retiring the original workflows until publisher grants and release verification have been reviewed separately.

The Sonar quality gate and the full inventory are separate checks. Both must pass.

Pull requests run without a credentialed environment. Only protected main can transfer the reviewed coverage reports to a fresh analysis runner. Bind verification to the reviewed successor repository ID. Use `sonar-verification` during private preparation and `public-sonar-verification` after public transition. Restrict each environment to protected main. Use distinct project-scoped scanner and reader credentials and rotate both before expiry. Keep detailed inventory artifacts private.

## Label-controlled Yarn 4 releases (paused)

**Next React package version.** Hosts must supply matching versions of `ag-grid-community` and `ag-grid-react`,
plus `@tanstack/react-query`, `@xyflow/react`, `bootstrap` and
`@signalsafe/tree-spec-editor-theme-bootstrap`. Review the [peer ranges](packages/react/typescript/package.json)
against the target application before upgrading. Treat these newly declared
requirements as a consumer contract change and use a fresh version.

The public workflow can replay a single consumer-tested archive on protected
main. The candidate is public for one day. Keep ordinary verification at
`none` with a blank candidate. No rehearsal can stage, publish, or grant npm
access. [Release controls](.codex/skills/sonar-code-audit/references/publishing-enforcement.md#public-successor-boundary)
require a separate cutover before registry writes.

Check that the clean installed consumers resolve one copy each of Page and Slide at the reviewed versions before requesting a labeled run.

1. Apply exactly one release label to a same-repository version PR. Use an unused
   version. A label alone cannot start a release.
2. Merge the PR. While its merge is the tip of protected `main`, the release
   owner (`denverprogrammer`, GitHub ID `13615806`) starts the existing verification
   workflow on `main`. Choose **release_approval** from the table and enter the
   exact **release_candidate**, for example `@signalsafe/example@1.2.3-beta.0`.
   Leave any package filter at its default. This single dispatch approves that
   revision and version, including when the owner authored the PR.
3. After the complete checks and Sonar inventory pass, the release job verifies
   the current PR label, channel, version, revision and same-attempt receipt. A
   rerun cannot reuse approval. Start a new run if anything changes.

| PR label | Version | Approval | Registry tag |
| --- | --- | --- | --- |
| `release:alpha` | `X.Y.Z-alpha.N` | prerelease | `alpha` |
| `release:beta` | `X.Y.Z-beta.N` | prerelease | `beta` |
| `release:next` | `X.Y.Z-next.N` or `X.Y.Z-rc.N` | prerelease | `next` |
| `release:stable` | `X.Y.Z` | production | `latest` |

Ordinary verification uses **none** and a blank candidate. The required source
check is also available locally after installing the policy requirements.

```sh
python .codex/skills/sonar-code-audit/scripts/verify_publishing.py --root . --yarn-stage-pilot --repository SignalSafeSoftware/learning
```

On Node 24, npm defines the allowed package contents. Yarn 4.19.0 packs them
offline and reports the proposed registry, access, tag and file list in a dry
run. The pack step compares every file with the npm input and permits only JSON
formatting differences in the manifest. Independent npm consumers install the
final Yarn archives, including all four React and TypeScript combinations
and a paired Core check. Python keeps its own wheel and source checks.

The receipt binds the tested archives by SHA-256 and SHA-512 integrity. Replay
requires identical compressed bytes, even for equivalent file contents. An
approved replay downloads one candidate and its receipt by separate IDs from
the verification job, verifies the receipt hash and rejects occupied versions.
The source check covers the reviewed workflow set and rehearsal helpers.
Changes require review against the shared policy before updating its digest.

A successful rehearsal cannot prove what a live Yarn request would send or
supply publisher evidence or provenance. Publishing remains paused.

### Stage a candidate for independent review

Leave `stage_candidate` off for verification. Only the `stage_package` job can
request npm OIDC. Stable staging remains disabled unless separately authorized
for the exact protected main revision. The workflow cannot approve an npm stage.

1. Review the candidate manifest, update its source fingerprint after review
   and verify every release check. Stable candidates require numeric registry
   dependency ranges without prereleases or local references. Reassess the
   picomatch backport before January 2, 2027 UTC or earlier on upstream changes.
2. Confirm the main-only `npm` environment, maintainers and every
   [publisher registration](.github/stage-policy.json) through authenticated
   npm settings. Require only `createStagedPackage`, 2FA without bypass, an
   empty queue and independent readback outside CI. Never put tokens in variables.
3. Reserve one run with repository variable `NPM_STAGE_REVIEW`. Its JSON must
   contain the exact `revision`, `candidate` (scoped name and version), `channel`
   (`latest` or the workflow’s pinned `beta`), and the next workflow run
   `number` as a decimal string. Include the complete `inventory` observed by
   `denverprogrammer` less than one hour before both checks. Set
   `tokenBypassDisabled`, `queueEmpty` and `independentReadbackReady` to true
   only after verifying them. No other fields are allowed.
4. For authorized stable staging only, set repository variable
   `NPM_PRODUCTION_STAGING_SHA` to that exact commit. Use `release:stable` and
   `production`. For the pinned beta use `release:beta` and `prerelease`.
   Alpha and next are rehearsal only. The owner must explicitly select
   `stage_candidate` on a fresh dispatch with all packages checked. Both jobs
   replay the approval and exact archive. Yarn submits the verified signed
   request once. Clear the reservation and any staging SHA after the attempt.
   Reconcile uncertain outcomes with npm before another attempt.
5. Retain the one-day proof and digest. Independently run
   [reviewStage](scripts/stage.mjs) against the signed request and authenticated
   stage download. Verify the ID, publisher, package, version, time, tag, access
   and exact bytes. Compare any returned signature. Record unavailable signature
   retention explicitly. Recheck grants and the patch review before approval.

**Approving a stage publishes it.** Wait for separate authorization. After
approval use [verifyPublished](scripts/registry-evidence.mjs) with the original
request, independent review and selected stage ID. Check the registry tag,
archive, signatures, attestation and build provenance against the signed
request. Compare the submitted and public signature bytes independently.
Verify fresh consumer installs and update the reviewed stable baseline before
another release. Keep dependent releases and adoption blocked until checks pass.
