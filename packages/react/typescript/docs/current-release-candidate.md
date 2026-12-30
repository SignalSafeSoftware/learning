# Learning React 0.8.0 migration

## Upgrading from 0.7.0

The public import paths and stored slide format remain available. The Page and
Slide editors now use a native canvas. Review extensions using `puckFields`,
`slideCanvasTypes`, `PuckCanvasAdapter` or `PuckSlideEditor` against the shipped
declarations. Check custom field callbacks and slot types, editor styling in
`LessonSlides`, and saving and reopening an existing lesson. Extensions using
Puck hooks still need their original provider until they migrate.

Supply the required peers in [the manifest](../package.json). The newly declared
peers are `@signalsafe/tree-spec-editor-theme-bootstrap`, `@tanstack/react-query`,
`@xyflow/react`, `ag-grid-community`, `ag-grid-react` and `bootstrap`.
Check for a single React runtime and matching AG Grid versions in the host.

## Registry dependencies

Learning React pins Learning Core 0.6.0, Page Editor 0.3.0, Slide Editor 0.2.0,
TreeSpec Editor 0.7.0 and its React canvas 0.5.0. Verify that the application
resolves one copy of each editor. The TreeSpec fixture archives are used only
for integrity checks. Hosts install from the registry.

## Consumer and host boundaries

The owning gate enumerates every shipped declaration and retains the public JSX/ref
fixtures under `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess` and
`skipLibCheck: false`. React 18.3.1/19.3.1 and TypeScript 5.9.3/the owning compiler
remain required. Actual graph mount, controlled replacement and unmount checks use
the defining Canvas and Editor APIs. Learning does not re-export the upstream raw
renderer component API.

Learning's Select2 declaration names its imported jQuery type explicitly; the
manifest declares those production types. Standalone consumers need no preloaded
`JQueryStatic` global. The gallery uses `@xyflow/react/style.css`.

Hosts keep authenticated transport, persistence, permissions, saved appearance and
immutable attempt/source binding. The final registry metadata, strict checks, raw
100% owned-code coverage, exact artifact/peer consumers, current hosted review and
actual host checks must pass before the authorized publication workflow. Verify the
served Learning archive before downstream adoption and update the existing Pages
gallery after its own normal installation and browser checks.

## Earlier 0.6.1 migration

Version 0.6.1 preserved the 0.6.0 runtime and synchronized course restart tests.
See the [correction record](https://github.com/SignalSafeSoftware/learning-react/blob/main/docs/changes/0.6.1-course-test-synchronization.md)
and the [Page integration guide](pages.md).

## Earlier quality release preparation: 0.4.2

Compatible patch based on the immutable 0.4.1 source tag, which was not published. Restore no obsolete tags. Unexpected test console errors and warnings now fail, asynchronous editor updates are awaited, semantic grouping/render branches are simplified, and CI jobs and type checking are bounded. Test tooling uses one native-loader Vitest runner and current jsdom.

All 2,335 tests pass with 100% per-file coverage before final upstream dependency adoption. Keep remote checks, browser preview checks, Sonar review, and exact published dependency verification as release gates. Publication is authorized by the current package-quality request; update dependents only after the final registry artifact is verified.

## Historical TypeScript 0.3.0 migration

Publication was authorized on 2026-11-29; matching release workflows and verified registry archives establish availability. No deployment is included.

This version intentionally removes the old `./form`, `./lessons` and `./styles.css` entry points and their superseded LessonForm. Move generic reason/metadata Markdown editing to `@signalsafe/content-editor-react/MetadataMarkdownEditor`; its controlled value, accessible label, placeholder, normalization and blur behavior are preserved. Current lesson authoring is available through the defining `lessons/*` and `lessons/editor/*` modules.

Adopt the authoring and delivery providers described in [the integration guide](README.md). Keep browser routing, HTTP transport, identity/authorization, saved themes and product report/security extensions in the host. Do not add old-name forwarding exports.

The package consumes learning-core 0.5.0 and platform-react ^0.4.2 plus the qualified lower editor/simulator artifacts. Source/coverage/packed-consumer and actual host checks must complete before publication through the authorized release workflow. React 18/19 support and strict compiler/coverage gates remain required.

That migration used warning-corrected content-editor-react 0.1.8 and slide-editor-react 0.1.5. Those dependency versions and the earlier 0.1.7/0.1.4 qualification are historical; current manifests and lockfiles govern adoption. Opaque simulator snapshots and additive saved root metadata stay outside the editable engine projection. The direct `PuckCanvasAdapter` codec now requires `fromCanvasData(projected, authoritative)` so roundtrips retain the current saved values instead of trusting engine metadata. Update direct codec callers with their current semantic document; no old-signature alias is provided in this breaking migration.

The API/core/content prerequisites are published and independently registry-verified. Preserve normal npm lock resolution and all final-revision owner, installed-consumer, browser, coverage and security gates. Historical reviewed archives remain sealed and qualify only their own revisions. Actual availability is established only by the matching OIDC release workflow and verified served registry archive; source text or local qualification alone does not establish publication.
