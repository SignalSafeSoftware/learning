# Current learning-react state

Version 0.3.0 is the breaking release. Earlier publication evidence remains in dated release documents. Publication was authorized on 2026-11-29; matching release workflows and verified registry archives establish availability. No deployment is included.

## Owned implementations

- `typescript/src/authoring`: content collection presentation, draft recovery and reviewed publication UI, host navigation/appearance interfaces and categories.
- `typescript/src/courses`, `lessons`, `scenarios`, `simulators`: current controlled authoring workflows and semantic adapters to existing editor, TreeSpec and simulator owners.
- `typescript/src/delivery`: learner course progression, assessment/simulation orchestration and exact-source lesson reading/completion behind narrow typed client and host ports.

Learning-core owns canonical generated authoring/delivery/lesson contracts and pure domain rules. Platform packages own identity/text/time primitives and generic forms, tables, actions, focus and dialog behavior. Content-editor-react owns generic Markdown/canvas editing, including MetadataMarkdownEditor. Slide-editor-react owns generic deck, timing, playback and measurement. Simulator and TreeSpec owners remain the same; this extraction does not duplicate them.

## Host boundaries

DeliveryPlus administration and workspace mount the content workspace through ContentLibraryHost, which supplies its browser router, unsaved-change guard and saved appearance. CustomerCourseLearning supplies LearningDeliveryHost for authentication error identity, assignment navigation and retained evidence/history/attestation/decision slots. HTTP URLs, authenticated transport, authorization, repositories, transactions and product security/certificate/report workflows stay in DeliveryPlus.

The old LessonForm/LessonMetadataEditor exports and obsolete local definitions are removed. There are no forwarding aliases for retired APIs. Historical lesson Markdown reading is isolated in learning-core/content/legacyMarkdown; current authoring follows current domain contracts.

## Verification and release

Strict owner source/declaration checks, unchanged 100% per-file handwritten coverage, exact artifact/React 18/19 consumer checks and real host lint/types/builds are required. Generated output is checked against canonical Python authority and current-backend drift. Local artifacts prove review/installability, not registry publication or deployment.

See [TypeScript boundaries](../typescript/docs/README.md), [candidate migration](../typescript/docs/current-release-candidate.md) and [release policy](../RELEASING.md). Future naming or unrelated persistence migrations are separate work and must not be inferred from old tenant/company notes.

## Historical trusted-publishing release: @signalsafe/learning-react 0.2.1

The trusted-publishing migration prepares patch `0.2.1` under immutable
GitHub tag `ts-v0.2.1`. Current release and authentication instructions are in
[RELEASING.md](../RELEASING.md); the migration uses GitHub Actions OIDC rather than
a permanent npm publishing token. Runtime exports and dependency ranges are
unchanged by this patch. Host adoption and Python releases remain independent.

The release workflow is the source of publication evidence. This documentation
follow-up does not reseal or republish an immutable package archive or move a tag.
