# learning-core TypeScript

Version 0.6.0 owns framework-free course/scenario/topic draft and snapshot rules, category/portable JSON checks, learner scope/timing and run-playback refinements, self-study source matching and the historical lesson Markdown reader.

## Contract authority

Generated `contracts/authoring/{types,zod,semantics}`, `contracts/delivery/{types,zod,semantics}` and `content/lessonContracts/{types,zod,semantics}` derive from canonical Python Pydantic authority. Existing Staff-prefixed names retain schema identity and wire compatibility; ownership does not require renaming those public types. Never hand-edit generated modules or copy host HTTP schemas into components.

The generated device checksum in `content/deviceContract` comes from the Python package's owned simulator provenance. `npm run generate:device-contract` writes it and `npm run check:device-contract` verifies drift. Tests check exact schema-byte hashing against the same provenance. Device validation remains with simulator-core and canonical Python compatibility validation.

Learning Core 0.6.0 uses `@signalsafe/simulator-core` 0.8.0 at runtime. Python’s `simulator-device.provenance.json` records 0.7.4 because that release produced the schema and fixtures. Both versions export identical schema bytes and agree on all 335 cases in `simulator-device-contract.json`.

## Domain and host boundaries

Use defining `content/*` and `delivery/*` modules. They do not import React, DeliveryPlus routes, authentication, storage providers or database models. Existing platform primitives provide identity generation, native text checks and timestamp normalization. TreeSpec and simulator-core retain their own validation responsibilities.

The `content/legacyMarkdown` parser remains available only to read retained historical lesson snapshots. It is not the current authoring grammar. Current content and slide controls belong to their existing editor packages, with lesson-specific authoring orchestration in learning-react.

## Verification

Run `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`, `npm run build` and `npm run pack:dry-run` in `typescript`. Handwritten source retains 100% per-file coverage. Generated files are verified through generator parity, current-backend drift and strict compile/consumer checks. The package contains no HTTP transport or hidden host source path.

See the [current release procedure](../../RELEASING.md) and [0.5 dependency migration](0.5-api-philosophy-migration.md) for normal registry resolution and complete qualification. The [0.2 preparation record](release-preparation.md) remains historical evidence.

### Outcome catalogs

`@signalsafe/learning-core/content/outcomes` provides portable outcome defaults, `validateOutcomes`, and `outcomeAppearance`. Values use an immutable `key`, display `name`, hex `color`, and `position`; their generated types and validators come from the Pydantic-backed authoring contract closure. Python hosts inherit `OutcomeColumns` and use `OutcomeValues` from `learning_core.content.models.outcomes`, choosing their own mapped registry and authorization. Appearance is independent of scenario assessment policy.

[Mocked Page values and integrity](pages.md) documents the direct `content/pages` API and cross-language digest contract.

TypeScript 0.6 requires API Philosophy 0.4.0. See the [dependency migration](0.5-api-philosophy-migration.md) for the compiler ownership and observable validation error change.
