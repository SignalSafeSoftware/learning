## TypeScript 0.7.0

- Move Puck to an optional peer. Hosts using lesson authoring or slide playback must install `@puckeditor/core@0.24.3`.
- Share Content Editor React 0.2.0 with Slide Editor React 0.1.13 so standalone scenario graphs can omit the Puck engine.

## TypeScript 0.6.2 — Prepared 2026-12-18

- Allow lesson review and publication after a save omits empty categories or other documented defaults. Recovery still rejects changed content and commands.
- Export `sameDraftValue` from `@signalsafe/learning-react/authoring/sameDraftValue` so hosts can apply the same comparison to validated draft responses.
- Include the existing main branch updates to Data Table 0.1.12 and libphonenumber-js 1.13.18.

## TypeScript 0.6.1 — Prepared 2026-12-17

- Await React's asynchronous render and restart-review updates in the course delivery regression tests. Preserve restart confirmation/cancellation, lost-response/remount assertions, console-failure enforcement and existing timeout settings.
- Retain the 0.6.0 runtime, public exports and public dependency cohort unchanged. The immutable 0.6.0 tag failed its Node 24 test lane before publication; 0.6.1 requires fresh qualification and is not yet published. See [the correction record](docs/changes/0.6.1-course-test-synchronization.md).

## TypeScript 0.6.0 — Prepared 2026-12-17

- Move managed Page catalog/properties editing into `pages/PagesPage`, retaining the existing content-editor-react workspace rather than creating a second editor. Add the same Pages collection to the showcase.
- Preserve saved Page rendering, retained versions and browser navigation across simulator authoring, scenario preview and learner delivery. Add Page library/version capabilities without moving host authentication or transport into the package.
- Render captured named/custom outcome background and foreground colors consistently. Catalog fields show both color channels, readable names and swatches. Completed attempts retain their own presentation.
- Keep acknowledgement and decision-history controls on course details instead of below an active simulator. Preserve current scenario selection, shared graph controls and the prepared ReactFlow 13 editor migration.
- Prepare exact API Philosophy npm 0.4.0, canonical learning-core TypeScript 0.5.0 Page/outcome contracts, content-editor-react 0.1.21 and simulator-react 0.22.4 and simulator-device 0.22.3 with authoring editor 0.1.6. Required prerequisites publish before learning-react; qualification archives and release registry locks remain distinct.

The prerequisite packages are published and independently registry-verified. The normal npm lockfile now resolves this cohort; fresh review-5 qualification is in progress. LearningReact remains unpublished, and prior review archives are immutable evidence for their own source/dependency cohort. See [the dependency change record](docs/changes/0.6.0-api040-cohort.md).

## TypeScript 0.5.0 — 2026-12-08

Adopt learning-core 0.3.0 and the sealed category snapshot authoring/delivery migration. Catalogue ports use counted collection pages; lesson forms and release readers use category snapshots. Preserve navigation, recovery, accessibility and provider boundaries. Hosts must supply the corresponding migrated contracts.

## TypeScript 0.4.3 — 2026-12-03

Adopt content editor 0.1.18 so empty and rejected media embeds stay fully sandboxed without Chromium warnings. Preserve validated external-player behavior and all editor and preview contracts.

## TypeScript 0.4.2 — 2026-12-03

Resolve editor contrast, panel scrolling, asynchronous test warnings and Sonar findings while preserving navigation and draft behavior. Enforce unexpected console failures and bounded CI execution. Adopt the verified core, platform, content, slide, graph, canvas and theme quality releases, including the content 0.1.17 card typography correction.

## 0.4.1 — 2026-12-03

Adopt the shared sidebar disclosure fix from content-editor-react 0.1.14. Fixed-header panel layout retains independent sidebar visibility.

# Changelog

## TypeScript 0.4.0 — 2026-12-03

**Host migration:** ContentClient now requires the outcome list/create/update operations supplied by OutcomesClient. Update host adapters before adopting this minor release.

Restore current-draft scenario previews with decision progress, per-choice outcome counts and feedback. Add shared outcome catalog forms, theme-aware background/text colors, graph label navigation and consistent editor controls. Share category/outcome identity fields, preserve preview choice contrast on hover and focus, and require platform-react 0.4.1 for correct AG Grid 35/36 table height.

## TypeScript 0.3.4 — 2026-12-02

Unified editor chrome, selectable node/choice trees, editable keys, rich minimal text fields and coordinated TreeSpec continuation support. Requires learning-core 0.2.1 for current scenario document validation.

## TypeScript 0.3.3 — 2026-12-01

- Move gallery project links into the page footer and keep the footer at the bottom of short pages.
- Adopt Content Editor 0.1.11 and Slide Editor 0.1.8 for the unified Bootswatch-style editor tab row.

## TypeScript 0.3.2 — 2026-12-01

- Adopt Content Editor 0.1.10 and Slide Editor 0.1.7 so the published learning gallery receives the same toolbar geometry and shared rendering fixes as the standalone galleries.
- Preserve the existing parent lesson editor, slide editor routes, host-owned appearance controls and immutable publication history.

## TypeScript 0.3.1 — 2026-12-01

- Separate parent lesson metadata from the slide editor, preserving shared draft/history and reviewed immutable publication workflows.
- Correct scenario edit access, category styling, read-only player sizing and editor/footer bounds. Use grip-based slide reordering and compact consistent toolbar controls.
- Reuse the package-owned workspace in Pages with host-owned sidebar navigation, bundled theme/variation choices and no simulator-management section. Theme controls remain opt-in for hosts.
- Require Content Editor 0.1.9 and Slide Editor 0.1.6 for the shared layout, inspector, popup and lifecycle contracts.

## 0.2.1 — 2026-11-23

- Publish npm releases through GitHub Actions OIDC trusted publishing.
- Document the designated publisher, validation and token retirement process.

## TypeScript 0.2.0 — 2026-11-15 published React compatibility release

- Published through immutable `ts-v0.2.0` after Node 22/24 CI; actual npm archive verification matched all 10 reviewed members.
- Support coherent React 18.3.1 and 19.3.1 consumers; align development runtime, DOM, renderer and their types.
- Add strict packed-consumer types and real UI checks for both peer families to the Node 22/24 CI matrix.
- Retain the existing artifact inventory and immutable-tag publication gates. No production component behavior changes.

## TypeScript 0.1.2 — 2026-11-15 maintenance candidate

- Combine compatible dependency updates with strict checks; retain unsupported major updates as open PRs.
- Replace registry-sensitive publication dry runs with package-content dry runs while preserving installed artifact and immutable release checks.
- Refresh current registry, verification and compatibility documentation; public source contracts are unchanged.

## Coordinated release — approved 2026-10-21

- Refresh README and release instructions against current source version authorities; preserve historical verification dates.
- Record first-publication, registry-lock and host-adoption gates separately.
- Patch Vitest and its coverage package to 4.1.12 after fresh advisory checks; preserve runtime dependencies and public APIs.
- Preserve existing controlled presentation exports and independent peer boundaries; no runtime API changes.

## 0.1.0 — unpublished extraction

Initial domain operations extracted from existing host code; see docs/README.md for exact scope and remaining work.

## 0.1.1 — unpublished candidate

The 0.1.1 candidate exports LessonMetadataEditor from `/lessons`, shared CSS from `/styles.css`, and the controlled LessonForm from `/form`. Projects supply form state, validation feedback, metadata change/blur callbacks, submission/cancellation and the content-editor slot. DeliveryPlus administration and workspace both consume this form through their existing page adapters. react-bootstrap is a peer matching the existing host renderer.

### Candidate tooling verification

Updated Vitest and its coverage package to 4.1.11 to remove inherited development-tool advisories; npm audit reports zero vulnerabilities in this candidate dependency graph. Strict checks, package tests and builds passed.

- Repair npm peer-range syntax (space-separated comparisons instead of rejected comma syntax), preserving the same supported peer versions.

## TypeScript 0.3.0 — authorized breaking release (2026-11-29)

Extract current authoring/recovery and learner delivery behind typed host providers. Retire superseded form exports and move generic metadata Markdown to content-editor-react.

- Keep opaque simulator snapshots and saved root metadata outside the editable Puck projection; restore them from the current authoritative document after stable identity/type reconciliation.
- Require `fromCanvasData(projected, authoritative)` for direct canvas codec consumers. Preserve saved values through movement, rejection, undo/redo and source recovery; read-only rendering is unchanged.
- Keep the content-editor pre-engine field boundary required before a canvas mounts or accepts external data.
- Keep Send unavailable when a simulator-preview host supplies no send callback, retaining the message draft. Real callbacks retain number normalization and their exact result.
- Initialize lesson completion identity and simulation request lifetimes before committed actions can run; preserve account checks and cancel pending loads on departure.
- Ignore queued scenario searches after picker departure or client replacement while preserving live-query cancellation and search/pagination behavior.
- Await actual library, canvas renderer, navigation and preview lifecycles in tests without hiding console messages or weakening assertions and coverage.
- Move portable JSON-section routing, graph read-only, saved-library and real image-picker regressions into their owner; retire the test-only image-form emulator.
- Run every release check on Node 24 and 26 with engine-strict installation, matching the declared Node 24 minimum. Actual passing CI establishes qualification.
- Hold publication for the warning-corrected content-editor-react 0.1.8 and slide-editor-react 0.1.5 prerequisites and a full visible warning-free package run.

See typescript/docs/current-release-candidate.md for breaking migration details and required gates. Matching CI and registry archive receipts establish the authorized release.
