# Page and outcome ownership release

Release targets: TypeScript `0.4.0`, Python `0.7.0` (2026-12-16). Package publication is authorized; availability is established by the completed registry workflow and immutable artifact receipt, separately from source preparation.

## Migration

Import Page values and column mixins from `learning_core.content.models.pages`; import digest, verification and reference parsing from `learning_core.content.pages`. Import pure outcome catalog overlay from `learning_core.content.outcome_snapshots` and pass typed `OutcomeValues` rather than host ORM objects. Browser consumers import `pinnedPageValues` and `verifyPinnedPage` from `@signalsafe/learning-core/content/pages`.

The host continues to own access checks, transactions, retention callbacks, HTTP collection envelopes and immutable attempt capture. No data backfill or active-test rewrite is required. An intentionally empty captured outcome list remains distinct from an absent historical snapshot.

## Verification

The owner suites exercise strict Page validation, escaped and Unicode canonical digests, tamper rejection, recursive compact references, named/custom hex colors, catalog overlay and capture independence. Run both language suites with complete native coverage, strict types, lint/format checks, builds and installed artifact checks. Dependent releases and GitHub Pages examples consume this version only after its registry receipt is verified. Package CI may run SonarCloud; DeliveryPlus must not.
