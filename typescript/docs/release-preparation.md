# @signalsafe/learning-core 0.2.0 npm release preparation

Release version: `0.2.0`. Publication was authorized on 2026-11-29; matching release workflows and verified registry archives establish availability. No deployment is included.

## Candidate boundary

This is an intentional 0.x minor break: the old `./markdown` entry moves to `./content/legacyMarkdown`, the superseded current-authoring `./lessons` validator is retired, and current pure domain/contracts/delivery modules become the defining exports. Historical readers remain available at their explicit owner. Generated Staff-prefixed names preserve wire/schema identity.

The previous locked workspace version is `0.1.1`. Do not broaden dependency ranges, restore retired APIs or weaken types/coverage to make installation succeed. Python distribution versions and releases are independent.

## Historical registry observation

Checked `2026-11-30T02:15:28.000Z` against `https://registry.npmjs.org`. At that observation the package's own version was not published. Required SignalSafe dependency results were:

| Dependency                   | Declared requirement | Registry result            |
| ---------------------------- | -------------------- | -------------------------- |
| `@signalsafe/api-philosophy` | `0.3.6`              | Unavailable: registry E404 |
| `@signalsafe/platform-core`  | `^0.1.3`             | Unavailable: registry E404 |
| `@signalsafe/simulator-core` | `0.7.4`              | Available                  |
| `@signalsafe/tree-spec`      | `0.4.6`              | Available                  |

The failed normal lock probe uses Node 24.16.0, npm 11.21.2, `--package-lock-only --ignore-scripts --strict-peer-deps`, normal registry resolution and no sibling archive, file/link substitution, override, forced resolution or fabricated integrity. Its first unavailable requirement is recorded in `/private/tmp/npm-domain-owner-release-preparation/learning-core/normal-lock-probe.log`. Availability is a timestamped observation and must be rechecked before proceeding.

## Lock regeneration and release order

At the historical preparation observation, `package-lock.json` was stale for: `version`, `dependencies`, `devDependencies`. Its workspace record was `0.1.1` while the manifest was `0.2.0`. It was deliberately left unchanged then because required registry versions are unavailable; a hand-edited version field would not produce a valid resolution graph.

API Philosophy 0.3.6 and platform-core 0.1.3 must be available before learning-core 0.2.0 can resolve normally. Data-table 0.1.9 must be available before platform-react 0.4.0. Learning-react 0.3.0 follows both owners and every declared editor/simulator dependency; each lower owner's guide determines its own upstream ordering. Existing 0.x caret ranges remain narrow: `^0.2.0` excludes 0.3, `^0.4.0` excludes 0.5, and `^0.1.x` excludes 0.2.

Upstream publication is a prerequisite and is part of the separately staged authorized release. Once all requirements resolve, regenerate the lock with npm, inspect its actual resolved URLs/integrities and workspace version, then require `npm ci` and the complete unchanged CI gates. Do not copy the sealed cohort's archive hashes into a registry lock.

## Normal release verification after prerequisites exist

Run from this repository root, using the Node 22 and Node 24 jobs in `.github/workflows/typescript.yml`. The core workflow uses the npm bundled with the selected Node version; check both current Node matrix jobs after regeneration. The diagnostic below used npm 11.21.2.

```sh
npm install --package-lock-only --ignore-scripts --strict-peer-deps --no-audit --no-fund
npm ci --ignore-scripts
npm run check:device-contract --workspace @signalsafe/learning-core
npm run typecheck --workspace @signalsafe/learning-core
npm run lint --workspace @signalsafe/learning-core
npm run format:check --workspace @signalsafe/learning-core
npm run test --workspace @signalsafe/learning-core
npm run build
npm run pack:dry-run --workspace @signalsafe/learning-core
node scripts/check_npm_artifact.mjs
git diff --check
```

Only actual workflow and verification receipts establish which normal-registry gates passed. Artifact checks verify the package's freshly built archive using the owning CI mechanism; do not pass local sibling dependency-artifact overrides to the registry release check. UI peer consumers must keep React 18/19, real production bundling and provider-context checks; learning-react also verifies both real Select2 controls and generated response parsers.

A future npm publication is controlled by the matching `ts-v0.2.0` workflow tag and separately granted authorization after required CI passes. No release tag or publication command was run during the historical read-only preparation. After registry publication, hosts need a separately authorized coordinated adoption and fresh type/build/integration checks; DeliveryPlus normal manifests remain unchanged here.

## Existing evidence and limits

The extraction candidate passed 471 owner tests with 100% handwritten per-file coverage, strict source/test checking, generation parity and packed/host integration. This is prior reviewed cohort evidence, not a fresh registry install.

The immutable 15-package local review manifest has SHA-256 `468d82186ad1e32e6f836b2951cb00504ffed65a0a69d42a8b45bcc919becf81`; learning-react's sealed archive has SHA-256 `8f8cdbfd913668258bc923873f54d1a585300f6144015115cbe79d55c4abf588`. This preparation does not modify either archive or its receipts. The local cohort proves candidate behavior; it does not resolve the missing registry dependencies or repair canonical locks.

A future archive containing finalized release documentation or lock metadata receives a new reviewed identity. Compare every runtime JavaScript, declaration, CSS and resource byte with the sealed candidate and record the new archive hash; never overwrite or relabel the preserved cohort.

## Supported Node floor

Normal installation and release tooling require Node 24 or newer, matching the declared dependency graph. Existing Node 22 CI jobs are supplemental compatibility checks; they do not advertise supported strict installation on Node 22. React 18/19 browser support and every existing CI gate remain unchanged.
