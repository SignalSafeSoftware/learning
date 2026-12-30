# Current learning-core source and adoption

The current published versions are Python `0.9.0` and [TypeScript `0.6.0`](https://www.npmjs.com/package/@signalsafe/learning-core/v/0.6.0). The TypeScript release uses Platform Core `0.2.0` and Simulator Core `0.8.0`. Hosts consume registry releases and verify artifact integrity.

The current validators require TreeSpec Python 0.4.6 and TypeScript 0.4.7 for multiple-response and automatic-continuation scenario documents.

## Ownership

Python owns portable course, lesson and scenario publication values; exact dependency closure and snapshot readers; draft/command/receipt models; rubric comparison; slide and simulator contract projections; and active learning repositories/services. It imports no DeliveryPlus, Phobos, Vega or platform-core. Generic finite-value diagnostics come from the public API Philosophy JSON boundary module; Core retains its domain JSON aliases, strict object adapter and schema authority. Simulator-generated schemas and receipts retain their original owning package and hashes.

TypeScript owns the corresponding authoring and delivery values, validators, snapshot checks, scenario graph adapters, learner decisions, event validation, metadata sanitization and historical Markdown parser. React authoring and learner presentation live in the maintained `@signalsafe/learning-react` package. HTTP transports, status handling, authentication, tenant selection, actor binding, native mapped integrations, transaction/command frames, signed image URLs, HTTP pages and relation projections remain host-owned.

## Current Python APIs

Twelve mapped model field contracts and defaults remain supported. Active repository modules are `courses`, `steps`, `courseattempt`, `coursebatch`, `courseenrollment`, `courseprogress`, `courserunstepprogress`, `coursecertificate` and `lessons`. Stored metrics/run-link model contracts and history remain; current hosts own scoped reporting and simulator queries.

`CourseLifecycleService` takes one course repository and an optional clock. It returns the actual course model from `create_course`, `get_course` and `update_draft`. Publication, activation, recipient assignments, archive/restart/copy commands and immutable audit frames belong to the host's current command coordinators.

`LessonService` creates independent local content. Hosts authorize the actual lesson before mutation. `CourseProgressService` checks activity using `(profile_id, step, run_id)`; another run's activity cannot complete this run. Explicit reconciliation completes a course with no required learning steps, including idempotent enrollment/certificate synchronization.

## History and migration

Existing immutable identities, baseline/post simulations, historical assessment layouts, archived device contracts, attempts, assignments and certificates remain supported. Hosts must explicitly migrate old topic representations before Python 0.8 reads them, preserving identity with verified publication-integrity evidence. The package performs no data rewrite or table removal. New publication commands use nonempty lesson/practice sequences with optional separate baseline/final assessments.

Python `0.8.0` replaces public topic snapshot and draft exports with category equivalents, adds counted collection values, and preserves retained publication identity. Read the [category migration](../python/docs/0.8-category-migration.md) and the [earlier breaking extraction notes](../python/docs/0.6-content-extraction.md) before adoption. Superseded mutation/report adapters remain retired without aliases. See [Python usage](../python/docs/README.md) and [TypeScript usage](../typescript/docs/README.md) for current defining modules and commands.

## Verification and adoption

Use a clean local wheel/tarball build, verify its complete source/resource manifest, and install normally into an isolated consumer with a compatible dependency cohort. Run strict types, lint, format, tests and unchanged coverage gates, then verify generated contracts, current-backend drift, history and real host behavior against explicitly disposable databases. Never point these checks at demo data. Local review does not publish, push, deploy or update release authority.

[Earlier release receipts and migration proposals](archive/current-state-before-content-extraction-2026-11-29.md) are retained as dated history.

## Historical trusted-publishing release: @signalsafe/learning-core 0.1.2

The trusted-publishing migration prepares patch `0.1.2` under immutable
GitHub tag `ts-v0.1.2`. Current release and authentication instructions are in
[RELEASING.md](../RELEASING.md); the migration uses GitHub Actions OIDC rather than
a permanent npm publishing token. Runtime exports and dependency ranges are
unchanged by this patch. Host adoption and Python releases remain independent.

The release workflow is the source of publication evidence. This documentation
follow-up does not reseal or republish an immutable package archive or move a tag.

## Pages and retained outcome presentation

Python owns Page value models and mapped column mixins in `learning_core.content.models.pages`, canonical digests/reference parsing in `learning_core.content.pages`, and pure catalog-overlay policy in `learning_core.content.outcome_snapshots`. TypeScript `content/pages` shares the canonical digest and verifies immutable Page bytes. Generated authoring contracts include Page values/records; generated delivery contracts include captured outcome presentation.

Hosts retain realm-owned mapped subclasses, Hydra envelopes, omitted-category HTTP compatibility, authorization, retained-version reads, attempt-start transactions and immutable snapshot storage. The extraction changes no stored identifiers, active attempts or historical colors. See [Python examples](../python/docs/pages.md) and [TypeScript examples](../typescript/docs/pages.md).

See [Python 0.8 category migration](../python/docs/0.8-category-migration.md) for category evidence, retired topic APIs and retained publication identity.

## Verified registry publication

Python `0.8.0` was published through the [trusted PyPI workflow](https://github.com/SignalSafeSoftware/learning-core/actions/runs/49929848119) at `81830483ba72d03aa3426ece7f9713af15de6cea`. Both served archives match all 75 reviewed runtime and schema files. TypeScript `0.4.0` was published through its [trusted npm workflow](https://github.com/SignalSafeSoftware/learning-core/actions/runs/49915395415); its generated contracts remain unchanged by the Python category migration.

Python `0.9.0` was published through the [trusted PyPI workflow](https://github.com/SignalSafeSoftware/learning-core/actions/runs/49993551947) at `4b7395378b36dda5ef8a9549685773c201754591`. All 80 wheel and 91 regular source-archive members match the reviewed contents, including 75 runtime/schema files. Archive metadata differs, so whole-archive reproducibility is not claimed. Generic JSON diagnostics now come from API Philosophy `0.9.2`; see the [JSON boundary migration](../python/docs/0.9-json-boundary-migration.md). TypeScript releases independently.

## TypeScript 0.6 publication

The [Learning workflow](https://github.com/SignalSafeSoftware/learning/actions/runs/52672603406)
built `0.6.0` from `46726269289c464648e52285c219f2afcb1e59fa`.
The published archive matches the approved stage and the integrity recorded in
[the release baseline](../../../docs/release-baseline.json). The npm signature,
publish attestation and signed build provenance passed independent verification.
All 31 public declarations match `0.5.0`. Application adoption is tracked separately.

## TypeScript 0.5 publication

TypeScript `0.5.0` was published from `0e43f21a838e9066b027b6d377e2ecf0415530e1`
through the [trusted npm workflow](https://github.com/SignalSafeSoftware/learning-core/actions/runs/50020202259).
The actual public archive, all 72 members and file modes match the reviewed
candidate. Python remains the independently published `0.9.0`; its runtime,
metadata, lock and schemas are unchanged. See the [publication evidence](releases/2026-12-17-typescript-050-publication.md)
and [migration](../typescript/docs/0.5-api-philosophy-migration.md). Host adoption
and its full application checks remain separate and pending.
