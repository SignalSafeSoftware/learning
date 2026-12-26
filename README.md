# Learning

## Verify the native Page Editor

The registry version lacks the native API. Learning verifies against the private
Page build from Content Editors `90d71d614a17115092b67600f55cdf8394e55f0f`.
The pinned Learning ref `codex/page-inputs-26` holds just the source,
licensed theme inputs, package documents, build helpers and Yarn workspace
metadata from that commit. It has no parents. The Slide manifest is needed
for the immutable workspace install. The build regenerates the scoped CSS.

Use Node 24 with the Yarn 4.19.0 shim and npm 11.21.2 installed alongside
Node in a fresh Learning checkout on macOS or Linux. Fetch the snapshot
or use a clone that already contains it. Prepare the three generated contracts
from the same Content Editors revision in an ignored directory.

```sh
git cat-file -e e063038179f4dbe67cf5656b7cd774ebdddd998b^{commit} || git fetch origin refs/heads/codex/page-inputs-26
mkdir artifacts
git -C ../content-editors -c tar.umask=0022 archive --format=tar \
  90d71d614a17115092b67600f55cdf8394e55f0f -- packages/page/react/src/contracts > artifacts/contracts.tar
node scripts/prepare-page.mjs < artifacts/contracts.tar
```

The build verifies both tar files by SHA-256 before extraction, then checks
the exact Yarn archive against the reviewed SHA-512 for the packing OS.
Hosted checks use the masked `LEARNING_26_PAGE_CONTRACTS` input in
`pr-checks` (base64 of gzipped contracts.tar). The producer builds the package and runs
the independent rebuild and substitution test with full coverage. Only
`page.tgz` and `page.lcov` travel in the same-run artifact. The producer
removes the decoded contracts after the test. Each consumer checks the
package before extraction and immutable install. The audit job combines
the producer report with the remaining tooling coverage. No job needs a
Content Editors credential.

Keep the pinned source branch and masked contract input available for
same-repository pull requests and protected main builds. The source commit
has no parent, and CI checks its archive before executing the build. Jobs
without the reviewed inputs fail closed. The Sonar reader remains restricted
to the protected environment. The private build cannot authorize a release.

When a compatible Page Editor package is available, verify the public API
and packed bytes, replace the local resolution, regenerate the lockfile and
remove the private build and its workflow steps. Retire the source branch and
masked input only after full verification with the replacement passes on main.
Never substitute a registry package under the same version.

Private verification workspace for [Learning Core](packages/core/docs/README.md) and [Learning React](packages/react/docs/README.md). The import has both [source commits](upstreams.json) as parents. The libraries keep their original names and versions.

| Distribution | Version | Source |
| --- | --- | --- |
| @signalsafe/learning-core | 0.5.0 | [Core TypeScript](packages/core/typescript) |
| signalsafe-learning-core | 0.9.0 | [Core Python](packages/core/python) |
| @signalsafe/learning-react | 0.7.0 | [React](packages/react/typescript) |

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

React uses the local Core workspace. Keep its version in sync with the published dependency. For isolated archive checks restore the reviewed editor fixtures from the imported React parent in a clean checkout using the [CI steps](.github/workflows/ci.yml). The workspace supplies the same missing peer providers as the original npm installs. Remove each version-specific Yarn package extension when the upstream declares the provider and both installed consumer checks pass.

For Python 3.12–3.15, run `uv sync --frozen --group dev --no-build --no-install-project` under packages/core/python. The [Python matrix](.github/workflows/python.yml) checks minimum and latest compatible versions with wheel hashes. Use only a disposable PostgreSQL database for integration tests.

## Parallel verification

[React tests](.github/workflows/react-tests.yml) run in three shards each on Node 24 and 26. Each runtime merges its own V8 reports, checks every discovered file ran once with no skipped tests, and enforces the normal 100% per-file thresholds. Use `yarn workspace @signalsafe/learning-react test:coverage` for the same coverage checks locally without sharding.

The Node 24 build supplies both the installed consumer checks and four browser jobs. To reproduce a browser shard after building Core, run `yarn showcase:build`, `yarn playwright install chromium` and `node tests/browser/runShard.mjs 1/4` from `packages/react/typescript`. Replace `1/4` with each shard in turn for a full run. The [browser schedule](packages/react/typescript/tests/browser/shards.mjs) uses historical timings and verifies all ten inspector themes plus light and dark contrast at six widths per theme.

## Private release rehearsal

Run the existing verification workflow in this private repository. The Node 24 paired install supplies both npm archives. React must depend on the exact Core candidate.
The Python 3.12 minimum job fingerprints its wheel and source distribution before consumer tests and checks both afterward. The other runtime, coverage, audit and browser checks remain required where applicable.

The rehearsal downloads only this run and attempt’s candidates. It checks the revision, digests, embedded metadata, [reviewed registry baselines](docs/release-baseline.json) and proposed distribution-specific tags. It never invokes package lifecycle hooks or writes to a registry. After an upstream release, review the registry hashes against independent release evidence before updating the baseline.

Inspect the private `rehearsal-<run>-<attempt>` receipt and its artifact ID and digest in the job summary. Candidates expire after one day and the receipt after seven. Rerun the entire workflow for a new attempt. A receipt always records `publish: false` and can precede a failed gate. Occupied versions require a new version. An absent version conveys no release authorization or provenance.

## Release boundary

These workflows verify the packages and the browser showcase. They have no registry publisher or Pages deployment. Release documents inside the imported packages describe their original repositories. Keep new releases paused when retiring the original workflows until publisher grants and release verification have been reviewed separately.

Main uses the protected sonar-verification environment. PRs run without the private reader. The Sonar quality gate and the full inventory are separate checks. Rotate the reader before expiry.

## Label-controlled Yarn 4 releases (paused)

The [private npm policy](.codex/skills/sonar-code-audit/references/publishing-enforcement.md#private-npm-cutover-requirements)
requires signed private build evidence, stage-only OIDC and individual npm
2FA approval. This workflow only rehearses the checks. It cannot stage or publish.

The private Page verification path currently accepts only ordinary checks.
Retire it before requesting a labeled rehearsal.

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
python .codex/skills/sonar-code-audit/scripts/verify_publishing.py --root . --yarn-rehearsal --repository SignalSafeSoftware/learning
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

Production requires a fresh dispatch for the stable version. No label enables
registry writes. Live publishing requires a separately reviewed change with
current publisher inventory, trusted authentication, verified provenance and all
release checks. There is no publish switch, token fallback or OIDC write permission.
