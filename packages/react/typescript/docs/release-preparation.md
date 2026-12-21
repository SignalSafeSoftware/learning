# @signalsafe/learning-react 0.3.0 npm release preparation

This is a historical preparation record. Current release identity, dependency floors and gates are defined by [RELEASING.md](../../RELEASING.md) and the checked-in manifest/workflows.

Release version: `0.3.0`. Publication was authorized on 2026-11-29; matching release workflows and verified registry archives establish availability. No deployment is included.

## Current warning follow-up — 2026-11-30

Version 0.3.0 remains unpublished. The manifest and normal lock now use public content-editor-react 0.1.8 with slide-editor-react 0.1.5. Final qualification requires the visible full owner suite, packed consumers and complete Node 24/26 CI on this exact graph. The earlier source, archives and passing CI receipts remain preserved as historical evidence.

Lesson completion identity and simulation request lifetimes bind before committed actions can run, preserving account verification and cancellation on departure. Queued scenario searches stop at the owning picker lifetime boundary, including client replacement; the real-widget regression verifies the requested search term before selection. The simulator preview now preserves an absent send callback instead of manufacturing a successful no-op. Unavailable Send stays disabled and retains the draft; real callbacks retain normalization and their result. Tests await real asynchronous library, canvas, navigation and preview transitions. Portable section-routing, graph read-only, saved-library and image-picker regressions are owned here, with the obsolete image-form emulator retired. Visible focused runs verify 301 integrated warning cases and 75 portable regression cases with no React act messages; these selections overlap and do not replace the pending full package coverage run against corrected public dependencies. Console output must remain visible. Packed React consumers also forward successful test diagnostics, use the supported bundle config loader, and retain every strict type, UI, provider and Select2 assertion.

## Candidate boundary

This is an intentional 0.x minor break: old `./form`, `./lessons` and `./styles.css` entry points and the superseded LessonForm are removed. Metadata Markdown uses content-editor-react. Current authoring/recovery, semantic lessons, scenarios/simulators and learner delivery use defining modules and typed host ports. React 18/19 support remains required.

The historical preparation below used an earlier `0.2.0` workspace lock. Do not broaden dependency ranges, restore retired APIs or weaken types/coverage to make installation succeed. Python distribution versions and releases are independent.

## Historical registry observation

Checked `2026-11-30T02:15:28.000Z` against `https://registry.npmjs.org`. At that observation the package's own version was not published. Required SignalSafe dependency results were:

| Dependency                              | Declared requirement | Registry result            |
| --------------------------------------- | -------------------- | -------------------------- |
| `@signalsafe/api-philosophy`            | `0.3.6`              | Unavailable: registry E404 |
| `@signalsafe/content-editor-react`      | `0.1.6`              | Unavailable: registry E404 |
| `@signalsafe/data-table`                | `^0.1.9`             | Unavailable: registry E404 |
| `@signalsafe/learning-core`             | `^0.2.0`             | Unavailable: registry E404 |
| `@signalsafe/platform-core`             | `^0.1.3`             | Unavailable: registry E404 |
| `@signalsafe/platform-react`            | `^0.4.0`             | Unavailable: registry E404 |
| `@signalsafe/simulator-core`            | `0.7.4`              | Available                  |
| `@signalsafe/simulator-device`          | `0.22.2`             | Unavailable: registry E404 |
| `@signalsafe/simulator-editor-react`    | `0.1.5`              | Unavailable: registry E404 |
| `@signalsafe/simulator-react`           | `0.22.2`             | Unavailable: registry E404 |
| `@signalsafe/simulator-theme-bootstrap` | `0.13.6`             | Available                  |
| `@signalsafe/slide-editor-react`        | `0.1.3`              | Unavailable: registry E404 |
| `@signalsafe/tree-spec`                 | `0.4.6`              | Available                  |
| `@signalsafe/tree-spec-assessment`      | `0.4.5`              | Unavailable: registry E404 |
| `@signalsafe/tree-spec-editor`          | `0.5.3`              | Unavailable: registry E404 |
| `@signalsafe/tree-spec-editor-core`     | `0.2.6`              | Unavailable: registry E404 |
| `@signalsafe/tree-spec-editor-react`    | `0.3.6`              | Unavailable: registry E404 |

The failed normal lock probe uses Node 24.16.0, npm 11.21.2, `--package-lock-only --ignore-scripts --strict-peer-deps`, normal registry resolution and no sibling archive, file/link substitution, override, forced resolution or fabricated integrity. Its first unavailable requirement is recorded in `/private/tmp/npm-domain-owner-release-preparation/learning-react/normal-lock-probe.log`. Availability is a timestamped observation and must be rechecked before proceeding.

## Lock regeneration and release order

At the historical preparation observation, `package-lock.json` was stale for: `version`, `dependencies`, `devDependencies`, `peerDependencies`. Its workspace record was `0.2.0` while the manifest was `0.3.0`. It was deliberately left unchanged then because required registry versions were unavailable; a hand-edited version field would not produce a valid resolution graph.

API Philosophy 0.3.6 and platform-core 0.1.3 must be available before learning-core 0.2.0 can resolve normally. Data-table 0.1.9 must be available before platform-react 0.4.0. Learning-react 0.3.0 follows both owners and every declared editor/simulator dependency; each lower owner's guide determines its own upstream ordering. Existing 0.x caret ranges remain narrow: `^0.2.0` excludes 0.3, `^0.4.0` excludes 0.5, and `^0.1.x` excludes 0.2.

Upstream publication is a prerequisite and is part of the separately staged authorized release. Once all requirements resolve, regenerate the lock with npm, inspect its actual resolved URLs/integrities and workspace version, then require `npm ci` and the complete unchanged CI gates. Do not copy the sealed cohort's archive hashes into a registry lock.

## Normal release verification after prerequisites exist

Run from this repository root, using the full Node 24 and 26 jobs in `.github/workflows/typescript.yml`. Both jobs must actually pass; the declared runtime minimum is Node 24. The UI workflow explicitly installs npm 11.21.2; use that normal toolchain when regenerating and checking its lock.

```sh
npm install --package-lock-only --ignore-scripts --strict-peer-deps --engine-strict --no-audit --no-fund
npm ci --ignore-scripts --engine-strict
npm run typecheck --workspace @signalsafe/learning-react
npm run lint --workspace @signalsafe/learning-react
npm run format:check --workspace @signalsafe/learning-react
npm run test:coverage --workspace @signalsafe/learning-react -- --silent=false
npm run build
npm run pack:dry-run --workspace @signalsafe/learning-react
node scripts/check_npm_artifact.mjs
node scripts/check_react_peers.mjs
git diff --check
```

Only actual workflow and verification receipts establish which normal-registry gates passed. Artifact checks verify the package's freshly built archive using the owning CI mechanism; do not pass local sibling dependency-artifact overrides to the registry release check. UI peer consumers must keep React 18/19, real production bundling and provider-context checks; learning-react also verifies both real Select2 controls and generated response parsers.

The authorized npm publication uses the matching `ts-v0.3.0` workflow tag after required CI passes. No release tag or publication command was run during the historical read-only preparation. After registry publication, the authorized coordinated host adoption requires fresh type/build/integration checks in DeliveryPlus; host pins are updated only after all planned releases are public.

## Historical qualified-cohort evidence

The reviewed cohort passed strict source plus all 208 test-file types under actual TypeScript 7, source/test lint and formatting. Broad tests plus focused final regressions verify all 118 covered modules at 100% per-file coverage; the evidence records that composition rather than claiming a second full-suite run. Both final packed React peer families and all eight actual host flows passed, including production Select2 registration and strict synthetic response validation. That earlier documentation-only preparation did not repeat runtime tests; current registry release checks are separate.

The immutable 15-package local review manifest has SHA-256 `468d82186ad1e32e6f836b2951cb00504ffed65a0a69d42a8b45bcc919becf81`; learning-react's sealed archive has SHA-256 `8f8cdbfd913668258bc923873f54d1a585300f6144015115cbe79d55c4abf588`. The current release preserves both immutable archives and their original receipts. That historical local cohort does not substitute for the current normal registry lock or release checks.

The final archive containing release documentation, normal lock metadata and the reviewed fixes receives a new identity. Compare every runtime JavaScript, declaration, CSS and resource byte with the sealed candidate and record the new archive hash; never overwrite or relabel the preserved cohort.

## Supported Node floor

Normal installation and release tooling require Node 24 or newer, matching the declared dependency graph. Full jobs target Node 24 and 26 and enforce package engines during frozen installation. Earlier Node 22 compatibility receipts are historical and do not establish a supported strict installation. React 18/19 browser support and every substantive CI gate remain unchanged. The required-check context transition from the old Node 22 job is separately reviewed only after both new jobs and the other required PR checks are green; protection is never removed to merge.

## Instrumented test budget

The canonical `test:coverage` command gives each instrumented test case 30 seconds. A measured Puck case took 5.159 seconds under V8 instrumentation, exceeding the normal 5-second whole-case default. The normal `test` command retains that default; polling, assertion and production timeouts are unchanged. Per-file coverage remains 100% for statements, branches, functions and lines.

## Normal packed peer cohort

The existing artifact and React peer checks share `PUCK_PEER_DEPENDENCIES` in the defining artifact checker. These seven exact registry roots are within Puck 0.24.2's declared ranges and retain one React 18 or 19 runtime. The unanchored npm resolver selected nested React DOM 19 for a React 18 consumer and failed strict resolution; the explicit supported cohort resolves normally. Strict peers, registry resolution, public JSX/ref checks and production Select2/provider/cleanup assertions remain enforced, without overrides or forced resolution.

## Earlier registry qualification (0.1.7/0.1.4)

The earlier 0.3.0 registry graph resolved all 17 defining SignalSafe dependencies with npm 11.21.2 and strict peer/engine installation on Node 24.16.0, including content-editor-react 0.1.7 and slide-editor-react 0.1.4. Its passing PR/main CI and archive remain preserved; the later warning follow-up above requires new public dependency and full-suite qualification before release. The private workspace root explicitly declares the same Vitest 5.1.0 runner and coverage provider as the library workspace, so hoisted JestDOM matcher types and the runner can resolve their genuine optional peers; these are test tooling dependencies.

The reviewed course and lesson release fixes retain equal-value requests while genuine verification/status/API/error-handler changes invalidate the captured read frame and cancel stale reads. The saved-photo regression checks current DOM readiness without retaining a detached node across asynchronous hydration. The canvas adapter additionally keeps opaque simulator snapshots and saved root metadata outside editable Puck fields, restores them from the current authoritative document, preserves native root read-only controls and retains strict rejection of malformed editable data. Direct codec consumers must supply `fromCanvasData(projected, authoritative)`; this changes the codec and projection declarations in the unpublished breaking release. Read-only rendering and shared styling are unchanged. The canonical coverage suite, strict source/test typing, real packed consumers and required CI establish final readiness; publication and host adoption require their own verified receipts.
