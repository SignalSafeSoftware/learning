# Current quality release preparation: 0.4.2

Compatible patch based on the immutable 0.4.1 source tag, which was not published. Restore no obsolete tags. Unexpected test console errors and warnings now fail, asynchronous editor updates are awaited, semantic grouping/render branches are simplified, and CI jobs and type checking are bounded. Test tooling uses one native-loader Vitest runner and current jsdom.

All 2,335 tests pass with 100% per-file coverage before final upstream dependency adoption. Keep remote checks, browser preview checks, Sonar review, and exact published dependency verification as release gates. Publication is authorized by the current package-quality request; update dependents only after the final registry artifact is verified.

# TypeScript 0.3.0 migration candidate

Publication was authorized on 2026-11-29; matching release workflows and verified registry archives establish availability. No deployment is included.

This version intentionally removes the old `./form`, `./lessons` and `./styles.css` entry points and their superseded LessonForm. Move generic reason/metadata Markdown editing to `@signalsafe/content-editor-react/MetadataMarkdownEditor`; its controlled value, accessible label, placeholder, normalization and blur behavior are preserved. Current lesson authoring is available through the defining `lessons/*` and `lessons/editor/*` modules.

Adopt the authoring and delivery providers described in [the integration guide](README.md). Keep browser routing, HTTP transport, identity/authorization, saved themes and product report/security extensions in the host. Do not add old-name forwarding exports.

The candidate consumes learning-core 0.2.0 and platform-react 0.4.0 plus the qualified lower editor/simulator artifacts. Source/coverage/packed-consumer and actual host checks must complete before publication through the authorized release workflow. React 18/19 support and strict compiler/coverage gates remain required.

Publication awaits the warning-corrected content-editor-react 0.1.8 and slide-editor-react 0.1.5. Manifest and lock requirements advance only after those versions are public; the earlier 0.1.7/0.1.4 qualification remains historical. Opaque simulator snapshots and additive saved root metadata stay outside the editable engine projection. The direct `PuckCanvasAdapter` codec now requires `fromCanvasData(projected, authoritative)` so roundtrips retain the current saved values instead of trusting engine metadata. Update direct codec callers with their current semantic document; no old-signature alias is provided in this unpublished breaking release.
