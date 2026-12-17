## TypeScript 0.5.0 — 2026-12-17

Adopt API Philosophy 0.4.0 with its self-contained contract compiler and explicit
`TypeError` for invalid tooling input. Preserve Core generated domain contracts,
wire schemas and Python 0.9.0. See the [migration](typescript/docs/0.5-api-philosophy-migration.md)
and [changefile](docs/releases/2026-12-17-api040-dependency.md).

## Python 0.9.0 — 2026-12-16

Move generic `JsonPath` and `nonfinite_path` utilities to the defining public
`api_philosophy.json_boundary` module in API Philosophy 0.9.2. Remove the old
Core exports without aliases. Preserve domain JSON aliases, strict object
normalization and generated schemas. TypeScript remains 0.4.0. See the
[migration](python/docs/0.9-json-boundary-migration.md) and
[changefile](docs/releases/2026-12-16-json-boundary-ownership.md).

## TypeScript 0.4.0 / Python 0.7.0 — 2026-12-16

## Python 0.8.0 — 2026-12-16

Reconcile the complete retained category publication API into the owning package:
strict snapshot values and wire DTOs, category authoring commands, v2 template
storage and verified migrated representation identity. Retire topic APIs without
aliases. Preserve Page/outcome APIs and the already published TypeScript 0.4
contracts. See [migration and verification](python/docs/0.8-category-migration.md).

- Move mocked Page values, column contracts, canonical identities and compact-reference parsing into their portable owner.
- Add `content/pages` for matching browser/server SHA-256 identities without requiring a secure browser context.
- Move authored outcome parsing and typed catalog overlay policy into learning-core; hosts retain immutable capture transactions and retention authorization.
- Regenerate current backend-derived Page and learner outcome contracts, including the previously missing `OutcomeValues` dependency.
- Update locks and current ownership docs; preserve strict validation, stored history and active tests. See [the coordinated release changefile](docs/releases/2026-12-16-pages-outcomes.md).

## TypeScript 0.3.0 — 2026-12-08

Replace public topic snapshot and draft exports with category snapshot equivalents and add the counted collection helper. Adopt the sealed category authoring/delivery contracts and preserve immutable historical evidence readers. This intentional 0.x minor release changes portable contracts; hosts migrate together.

## TypeScript 0.2.3 / Python 0.6.3 — 2026-12-03

Preserve validation and projection semantics while simplifying model validators, regenerate portable contracts with api-philosophy 0.3.7, and enforce strict console diagnostics and bounded CI.

# Changelog

## TypeScript 0.2.2 / Python 0.6.2 — 2026-12-03

Add portable outcome catalog models and strict values, Bootstrap or hexadecimal background/text colors, automatic accessible foregrounds, and generated authoring contracts.

## TypeScript 0.2.1 / Python 0.6.1 — 2026-12-02

Require current TreeSpec validators for authored multiple-response and automatic-continuation graphs. Verify both wire versions through the scenario validation boundary.

## Python 0.6.0 — authorized breaking release (2026-11-29)

- Own portable course, lesson, scenario and simulator publication values, dependency closure, immutable snapshot readers, authoring state and strict domain contracts in `learning_core.content`.
- Retire superseded reporting adapters, old mutable course lifecycle APIs and obsolete lesson master/import policies without compatibility aliases. Preserve all twelve mapped model contracts and stored history; see `python/docs/0.6-content-extraction.md` for direct migration guidance.
- Reconcile optional-only course completion consistently and preserve idempotent enrollment/certificate synchronization without inventing learner activity.
- Finalize distribution metadata from the verified `0.6.0.dev20261129` V6 candidate to `0.6.0`. Runtime source and bundled schemas remain unchanged; the development candidate and its receipts remain historical evidence. Publication and host adoption are controlled by their authorized workflows and verified archive identities.

## Python 0.5.3 — prepared 2026-11-24

- Allow SQLPhilosophy 0.4 alongside the supported 0.3 series without changing domain models, services or serialized contracts.
- Verify SQLPhilosophy 0.3.6/SQLAlchemy 2.0.58 and SQLPhilosophy 0.4.0/SQLAlchemy 2.1.9 across all supported Python versions with strict typing and the existing 100% coverage requirement.
- Publication and host adoption remain separate verified steps.

## 0.1.2 — 2026-11-23

- Publish npm releases through GitHub Actions OIDC trusted publishing.
- Document the designated publisher, validation and token retirement process.

## TypeScript 0.1.1 / Python 0.5.1 — 2026-11-15 published maintenance release

- Combine compatible dependency updates with strict checks; retain unsupported major updates as open PRs.
- Replace registry-sensitive publication dry runs with package-content dry runs while preserving installed artifact and immutable release checks.
- Refresh current registry, verification and compatibility documentation; public source contracts are unchanged.

## Coordinated release — approved 2026-10-21

- Refresh README and release instructions against current source version authorities; preserve historical verification dates.
- Record first-publication, registry-lock and host-adoption gates separately.
- Patch Vitest and its coverage package to 4.1.12 after fresh advisory checks; preserve runtime dependencies and public APIs.
- Raise servicePhilosophy/SQLPhilosophy minima to the coordinated verified candidates and use the patched setuptools build baseline; no domain API changes.

## Python 0.5.0 (unpublished candidate)

- Remove Company ownership from portable default models, fields and local repository/service APIs.
- Preserve local relationships, lifecycle guards and host-owned transactions.
- Verify Company-free schema creation and clean isolated artifacts; host adoption remains gated.

## 0.1.0 — unpublished extraction

Initial domain operations extracted from existing host code; see docs/README.md for exact scope and remaining work.

### Continued unpublished candidate extraction

`learning_core.validation` owns course step ordering validation with an explicit host-supplied ordering policy. `CourseLifecycleService` owns draft edits, start, complete, archive, revert and duplicate decisions and their established errors. `CourseLifecyclePort` keeps company-scoped reads, snapshot/timestamp persistence, bulk attempts/enrollments and learner response projection in the host adapter.

`CourseProgressService` owns completion aggregation and activity reconciliation. `EnrollmentCompletionService` owns enrollment transition and certificate issuance ordering. Their ports provide activity integration, typed completion timestamps, scoped enrollment reads and persistence. A host must retain the completed-run guard and certificate idempotence. Missing/malformed persistence timestamps are normalized at the adapter boundary. No service commits transactions.

DeliveryPlus supplies the ports and exposes overridable service factories; its original moved validation implementation was removed. Simulator activity, assessment assignment integration, entitlements, risk/remediation, learner URLs and database model ownership remain project responsibilities.

### Candidate tooling verification

Updated Vitest and its coverage package to 4.1.11 to remove inherited development-tool advisories; npm audit reports zero vulnerabilities in this candidate dependency graph. Strict checks, package tests and builds passed.

## Python 0.1.1 — unpublished candidate

Generic repository mechanics now inherit sqlPhilosophy 0.3.1; retain domain queries, scope overrides and caller-owned transactions. TypeScript remains 0.1.0.

### Consistent Python service layout

Service classes and their ports now live under `services/base.py` and domain modules in `services/`, alongside `repositories/`. Consumers, tests, documentation and isolated artifact checks use explicit defining-module imports. No legacy module aliases remain; behavior is unchanged.

## Python 0.1.2 — unpublished candidate

Moved substantial domain persistence and edit-service behavior out of DeliveryPlus. Host bindings preserve models, SQL predicates, serialization, clocks, state values and transactions. TypeScript is unchanged.

## Python 0.2.0 (unreleased)

- Own domain field contracts and ready-to-use models alongside repositories and services.
- Replace column bindings, mapped-ID callbacks, serialized view ports and per-operation service factories with direct repository composition.
- Preserve host tables, IDs, query ordering, error messages and caller-owned transactions.
- Reject mixed-session service composition; retain optional SDK factory objects without factory type parameters in domain APIs.
- Validate shipped models and persistence with disposable PostgreSQL tests.

## Python 0.3.0 (unreleased)

- Remove platform-core dependency, identity relationships and shared ORM registry; keep opaque company/profile IDs and all learning-owned fields and queries.
- Require an explicit host-resolved audience when publishing drafts; deduplicate recipient IDs and reject missing/invalid audiences before writes.
- Keep cross-domain membership and profile/department report joins in DeliveryPlus, preserving its existing database foreign keys and caller-owned transactions.
- Verify standalone persistence without platform installed and installed-host schema equality.

### Explicit learner registry names

Rename the Python registry classes to `LearnerBase` and `LearnerContract`; update all imports without compatibility aliases. Table definitions and behavior are unchanged.

### Remove obsolete extraction plumbing

Retire LearningRepository/AsyncLearningRepository and their per-column projection APIs. Course, lesson and step repositories now use sqlPhilosophy directly, preserving host scope, tie ordering, missing-key handling and transactions. Sync-only learning no longer requests async SDK extras or async-only test dependencies. The local candidate remains unpublished.

## Python 0.4.0 (unreleased)

- Replace the course-step campaign scalar with an opaque scenario-version reference across models, projection, copying and snapshot hashing. Hosts own scenario foreign keys and tenant/publication validation.
- Pass the course run ID to progress activity callbacks so an assessment completed in one run cannot satisfy another. Hosts must update the callback signature.
- Verify run isolation with standalone PostgreSQL persistence tests; TypeScript remains 0.1.0.

## TypeScript 0.2.0 — authorized breaking release (2026-11-29)

Own generated content/delivery contracts and pure models. Isolate historical Markdown reading and retire obsolete authoring validators.

See typescript/docs/current-release-candidate.md for breaking migration details and required gates. Publication is established by the matching language workflow and registry archive verification.
