# Changelog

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
- Require content-editor-react 0.1.7's pre-engine field boundary before publishing this release.

See typescript/docs/current-release-candidate.md for breaking migration details and required gates. Matching CI and registry archive receipts establish the authorized release.
