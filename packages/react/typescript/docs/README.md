# learning-react TypeScript

Version 0.3.0 owns the current course/lesson/scenario workspace, reviewed draft recovery and publication presentation, semantic lesson authoring, simulator authoring projections and controlled learner delivery. Publication was authorized on 2026-11-29; matching release workflows and verified registry archives establish availability. No deployment is included.

## Authoring

Import defining modules such as `@signalsafe/learning-react/authoring/StaffContentLibrary`, `courses/StaffCourseAuthor`, `lessons/LessonAuthor`, `lessons/editor/LessonEditor` and `scenarios/ScenarioEditor`. The `authoring/client` module defines `ContentClient`; hosts implement its operations using their authenticated HTTP adapters and generated contracts. The package does not select URLs, credentials, tenants or persistence providers.

Provide `AuthoringHostContext` from `authoring/AuthoringHost` with the observed location, navigation, link rendering and unsaved-change guard. `LearningAppearanceContext` from `authoring/LearningAppearance` carries the surrounding color scheme. Static hosts can additionally provide `href(path)` to format table action links as browser URLs while `navigate` and `location` continue using logical content paths. Browser route blocking, before-unload handling and theme persistence remain host responsibilities. `StaffContentNavigation` scopes current workspace navigation and prevents stale draft callbacks from navigating a later session.

Lesson Edit opens the parent metadata page (`edit/properties`). Its Edit lesson slides action opens `edit/slides`; the table and slide toolbar do not duplicate that action. Both routes retain one draft/history session, including pending inspector fields. Inactive slides stop playback and hide portaled dialogs. Canvas preferences live in the Canvas dropdown; Settings retains narration.

Hosts may opt into Layout theme controls through `LearningAppearanceContext.editorTheme` or the direct `LessonEditor.siteTheme` port. Pages supplies this capability and owns its bundled stylesheets and transient preferences. DeliveryPlus supplies its existing color scheme only, so these controls are absent there.

Generic Markdown/canvas controls belong to content-editor-react; deck layout, playback and timeline measurement belong to slide-editor-react. TreeSpec and simulator packages remain their implementation authorities. Learning components adapt lesson semantics and snapshot data to those existing owners.

The lesson canvas projects editable fields into the declared content-editor-react dependency. Simulator snapshots and additive saved root metadata remain in the authoritative semantic document, outside the canvas field data. Direct codec consumers call `fromCanvasData(projected, authoritative)` with the current document; saved values are restored by stable component identity before validation. The engine cannot supply replacement snapshots or saved metadata. Read-only lesson rendering keeps its existing semantic document and renderer.

## Delivery

`delivery/CourseLearning` uses `LearningDeliveryClient` from `delivery/ports`. Provide `LearningHostContext` from `delivery/LearningHost` with typed host errors and render slots for assignment navigation, retained evidence, lesson history, attestations and attempt decisions. Hosts retain their report/security/certificate workflows. The package preserves identity scope checks, request cancellation, immutable source selection, uncertain mutation handling and event ordering.

## Contracts and verification

Canonical generated domain contracts, strict parsers, pure snapshot/draft rules and delivery refinements belong to learning-core. HTTP-specific response adapters, endpoint policies and authorization remain in the host. Do not copy transport schemas or use this package to bypass a host's validation.

Run `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run test:coverage`, `npm run build` and `npm run pack:dry-run` in `typescript`. Retain 100% per-file handwritten coverage. Root artifact and React peer scripts verify packed imports, Bootstrap provider context and React 18/19 consumers. The initial review used exact sealed artifacts. Release verification uses normal registry dependencies and honest locks; no peer-resolution bypass is supported.

See [current npm release preparation](release-preparation.md) for registry blockers, stale locks and the exact pending release gates.

### Scenario draft preview

The graph toolbar’s Preview scenario action runs a snapshot of the current compiled draft using `@signalsafe/tree-spec-assessment/react/learner`. Temporary host-owned progression uses TreeSpec validation, automatic-path resolution and multiple-response matching. Authors can restart, see the outcome, and close back to the unchanged editor. Reopening captures the latest draft; preview never saves, publishes or sends learner telemetry.

Scenario choices have explicit outcome classifications in `_meta.scenario_assessment.choice_outcomes` (nodeId, choiceId, outcome). This host-owned extension is independent of terminal transition outcomes; legacy terminal outcomes remain a valid fallback. Preview rejects unclassified continuing choices, counts every selected classification through the shared assessment summary, and reports Success, Success but risky, or Failed (compromised takes precedence). Key renames update classification references.

### Managed outcomes

`OutcomesPage` uses the same table/form workflow as Categories and accepts an `OutcomesClient`. Scenario settings adopt catalog definitions into the portable graph snapshot and map custom keys to the existing assessment result classifications. Choices retain their own catalog keys, edge/badge colors follow the snapshot, and preview counts remain distinct by key. Editable drafts refresh current catalog definitions while retaining authored definitions missing from the catalog. Read-only published scenarios keep their immutable snapshot.

### Managed Pages

See [managed mocked Pages](pages.md) for the package-owned catalog, shared content editor,
Page renderer, browser capabilities and example host.

The Pages showcase includes playback examples alongside the authoring catalogue. Composed Page links retain native anchor keyboard activation and delegate navigation to the host. Legacy Markdown destinations use native buttons when a simulated navigation capability is supplied; absent destinations remain inert text. Standalone rendering retains normal anchors. The host callback and `data-simulator-action` continue to own local navigation and telemetry.
