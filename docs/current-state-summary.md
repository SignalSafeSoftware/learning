# Current learning-core source and adoption

The current versions are Python `0.8.0` and TypeScript `0.4.0`. Hosts review sealed local artifacts through explicit dependency selection; existing release pins and registry publication remain separate from this extraction.

The current validators require TreeSpec Python 0.4.6 and TypeScript 0.4.7 for multiple-response and automatic-continuation scenario documents.

## Ownership

Python owns portable course, lesson and scenario publication values; exact dependency closure and snapshot readers; draft/command/receipt models; rubric comparison; slide and simulator contract projections; and active learning repositories/services. It imports no DeliveryPlus, Phobos, Vega, platform-core or API Philosophy HTTP framework. Simulator-generated schemas and receipts retain their original owning package and hashes.

TypeScript owns the corresponding authoring and delivery values, validators, snapshot checks, scenario graph adapters, learner decisions, event validation, metadata sanitization and historical Markdown parser. React authoring and learner presentation live in the maintained `@signalsafe/learning-react` package. HTTP transports, status handling, authentication, tenant selection, actor binding, native mapped integrations, transaction/command frames, signed image URLs, HTTP pages and relation projections remain host-owned.

## Current Python APIs

Twelve mapped model field contracts and defaults remain supported. Active repository modules are `courses`, `steps`, `courseattempt`, `coursebatch`, `courseenrollment`, `courseprogress`, `courserunstepprogress`, `coursecertificate` and `lessons`. Stored metrics/run-link model contracts and history remain; current hosts own scoped reporting and simulator queries.

`CourseLifecycleService` takes one course repository and an optional clock. It returns the actual course model from `create_course`, `get_course` and `update_draft`. Publication, activation, recipient assignments, archive/restart/copy commands and immutable audit frames belong to the host's current command coordinators.

`LessonService` creates independent local content. Hosts authorize the actual lesson before mutation. `CourseProgressService` checks activity using `(profile_id, step, run_id)`; another run's activity cannot complete this run. Explicit reconciliation completes a course with no required learning steps, including idempotent enrollment/certificate synchronization.

## History and migration

Existing immutable identities, baseline/post simulations, historical assessment layouts, archived device contracts, attempts, assignments and certificates remain supported. Hosts must explicitly migrate old topic representations before Python 0.8 reads them, preserving identity with verified publication-integrity evidence. The package performs no data rewrite or table removal. New publication commands use nonempty lesson/practice sequences with optional separate baseline/final assessments.

The Python candidate deliberately retires superseded public mutation/report adapters without aliases. Read the [breaking migration and verification notes](../python/docs/0.6-content-extraction.md) before adopting it. See [Python usage](../python/docs/README.md) and [TypeScript usage](../typescript/docs/README.md) for current defining modules and commands.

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
