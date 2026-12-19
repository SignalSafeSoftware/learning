# Current learning-react state

Version 0.6.2 shares draft comparison across review, recovery and host response checks. It preserves the managed Page and retained outcome runtime and exact public API Philosophy npm 0.4.0, learning-core TypeScript 0.5.0 and content-editor-react 0.1.21 dependencies. These prerequisites are published and independently registry-verified. The previous 0.6.1 correction awaits React's asynchronous course restart test lifecycle without weakening assertions or checks. The immutable 0.6.0 tag failed its Node 24 publication test lane and remains unpublished; retain its failed evidence. Actual availability is established only by the matching OIDC release workflow and verified served registry archive; source text or local qualification alone does not establish publication. Prior archives and receipts remain evidence for their own revision. See the [0.6.1 correction record](changes/0.6.1-course-test-synchronization.md) and historical [dependency change record](changes/0.6.0-api040-cohort.md).

## Owned implementations

- `typescript/src/authoring`: content collection presentation, draft recovery and reviewed publication UI, host navigation/appearance interfaces and categories.
- `typescript/src/courses`, `lessons`, `scenarios`, `simulators`: current controlled authoring workflows and semantic adapters to existing editor, TreeSpec and simulator owners.
- `typescript/src/pages`: managed Page catalog/properties, an adapter to the existing content editor and shared saved-Page rendering.
- `typescript/src/delivery`: learner course progression, assessment/simulation orchestration and exact-source lesson reading/completion behind narrow typed client and host ports.

Learning-core owns canonical generated authoring/delivery/lesson contracts and pure domain rules. Platform packages own identity/text/time primitives and generic forms, tables, actions, focus and dialog behavior. Content-editor-react owns generic Markdown/canvas editing, including MetadataMarkdownEditor. Slide-editor-react owns generic deck, timing, playback and measurement. Simulator and TreeSpec owners remain the same; this extraction does not duplicate them.

## Host boundaries

DeliveryPlus administration and workspace mount the content workspace through ContentLibraryHost, which supplies its browser router, unsaved-change guard and saved appearance. CustomerCourseLearning supplies LearningDeliveryHost for authentication error identity, assignment navigation and retained evidence/history/attestation/decision slots. HTTP URLs, authenticated transport, authorization, repositories, transactions and product security/certificate/report workflows stay in DeliveryPlus.

The old LessonForm/LessonMetadataEditor exports and obsolete local definitions are removed. There are no forwarding aliases for retired APIs. Historical lesson Markdown reading is isolated in learning-core/content/legacyMarkdown; current authoring follows current domain contracts.

## Verification and release

Strict owner source/declaration checks, 100% per-file authored runtime, showcase and tooling coverage, exact artifact/React 18/19 consumer checks and real host lint/types/builds are required. Generated output is checked against canonical Python authority and current-backend drift. Local artifacts prove review/installability, not registry publication or deployment.

The owning coverage command also measures the actual Vitest and Vite configuration through Node's native test coverage, because Vitest excludes its own configuration from instrumentation. `sonar-coverage.json` reconciles tracked eligible files with the real LCOV/XML records and Sonar source ownership. Exact type-only modules, the licensed fingerprinted third-party JSONEditor distribution and genuine browser/consumer assertion harnesses retain documented non-runtime ownership; authored host and build implementations remain covered source.

The required CI job runs the shared completion verifier and the maintained `scripts/read_sonar_inventory.py` collector with complete Python branch coverage. The collector uses `sonar-projects.json` to reconcile repositories, provider keys, default branches and explicit exclusions, and rejects incomplete access instead of reporting zero findings. Metric reads use the project-level `measures/component` response, never a file-tree aggregate. Each declared project uses the shared verifier's anonymously verified public identity when available, otherwise the existing authorized credential; unavailable private evidence remains incomplete. The audit-only workflow remains a read-only inventory path: it cannot scan, publish or deploy packages. Coverage, code issues, hotspot reviews and all-severity dependency risks require explicit final-revision evidence; a green gate alone does not qualify completion.

The showcase keeps the current hash route as the authority for its navigation chrome, so leaving a scenario editor restores the status and project footer even when the collection has not changed. Theme asset resolution is tested through the owning resolver and hook, including failed loads and resource cleanup.

The volatile content adapter keeps the same Promise rejection contract and immediate in-memory operations without declaring synchronous requests `async`. Requests captured before disposal complete from that captured snapshot; subsequent requests reject. Gallery notices use native status outputs, its appearance context value is memoized, and the theme hook restores the host's prior Bootstrap dataset value during cleanup.

See [TypeScript boundaries](../typescript/docs/README.md), [candidate migration](../typescript/docs/current-release-candidate.md) and [release policy](../RELEASING.md). Future naming or unrelated persistence migrations are separate work and must not be inferred from old tenant/company notes.

## Historical trusted-publishing release: @signalsafe/learning-react 0.2.1

The trusted-publishing migration prepares patch `0.2.1` under immutable
GitHub tag `ts-v0.2.1`. Current release and authentication instructions are in
[RELEASING.md](../RELEASING.md); the migration uses GitHub Actions OIDC rather than
a permanent npm publishing token. Runtime exports and dependency ranges are
unchanged by this patch. Host adoption and Python releases remain independent.

The release workflow is the source of publication evidence. This documentation
follow-up does not reseal or republish an immutable package archive or move a tag.

## 0.6.0 Page and outcome ownership

The [release notes](release-notes-0.6.0.md) summarize Page/outcome behavior and prerequisite order.
Page fields and content use canonical learning-core contracts. `PagesClient` and
`SimulatorPageLibrary` express portable capabilities; hosts keep authenticated transport,
realm identity checks, persistence and immutable attempt/source binding. Outcome rendering
uses captured presentation rather than consulting a mutable catalog.
