# ReactFlow 13 source candidate: 0.6.0, unpublished

This candidate migrates the graph stylesheet and development cohort to
`@xyflow/react` 13.1.0. Runtime dependencies retain their owning packages through
Canvas `^0.4.0` and TreeSpec Editor `^0.6.0`. Source qualification consumes their
actual normal npm archives, with repository-relative development pins and checked
SHA256/source provenance. Installed consumers receive those same reviewed archives
through the package's normal strict artifact helpers.

The Canvas and Editor inputs are explicitly locally qualified library candidates.
Their final gallery, hosted Sonar and default-branch qualification remain separate
gates. The Canvas candidate contains the shared viewport-suppression authority fix
verified by the unchanged Learning rename/Undo/Redo/save/reopen scenarios. Registry availability and publication are not established by
this source cohort.

The consumer gate explicitly compiles every shipped Learning declaration and the
actual public graph JSX boundary with `skipLibCheck: false`, using React 18.3.1 and
19.3.1 with TypeScript 5.9.3 and the owning compiler. Real graph mounting,
controlled scenario replacement and unmounting join the retained provider checks.
The installed dependency closure rejects legacy ReactFlow packages even when
nested, scoped or aliased. Full native coverage and all source, gallery, Sonar,
dependency and post-merge checks remain required.

## Consumer boundary and verification scope

The complete public Learning consumer compiles all 135 shipped declarations and
retains every original public JSX/ref fixture under `exactOptionalPropertyTypes:
true`, `skipLibCheck: false` and `noUncheckedIndexedAccess: true`. Its actual graph
mount/replacement/unmount test runs the installed ReactFlow 13 renderer through
the owning Canvas and Editor APIs. Normal strict installs, frozen installs and
complete dependency audits are required for each React/compiler cohort.

A separate scratch comparison also tested ReactFlow's raw `ReactFlow` component
type. That external API triggers 19 declaration errors on both compilers, matching
[upstream issue 6038](https://github.com/xyflow/xyflow/issues/6038). Learning does
not expose that renderer API: removing only the added external probe leaves all
135 Learning declarations, original public JSX/ref checks and actual runtime graph
checks passing on all four cohorts. The package gate preserves its own complete
public contract without claiming the upstream raw renderer declarations are fixed.

Learning's Select2 attachment declaration names its imported jQuery type
explicitly, and the manifest declares the required jQuery types as a production
dependency. Standalone consumers do not need a preloaded `JQueryStatic` global.
The gallery uses the canonical `@xyflow/react/style.css` export. ReactFlow 13.1.0
also exports the longer `dist/style.css` alias to the identical target; the shorter
specifier is a consistency choice, not a runtime compatibility repair.

Final source and archive qualification still awaits the coordinated upstream
artifact receipts and all required current checks. No registry release is implied.

## Earlier quality release preparation: 0.4.2

Compatible patch based on the immutable 0.4.1 source tag, which was not published. Restore no obsolete tags. Unexpected test console errors and warnings now fail, asynchronous editor updates are awaited, semantic grouping/render branches are simplified, and CI jobs and type checking are bounded. Test tooling uses one native-loader Vitest runner and current jsdom.

All 2,335 tests pass with 100% per-file coverage before final upstream dependency adoption. Keep remote checks, browser preview checks, Sonar review, and exact published dependency verification as release gates. Publication is authorized by the current package-quality request; update dependents only after the final registry artifact is verified.

# TypeScript 0.3.0 migration candidate

Publication was authorized on 2026-11-29; matching release workflows and verified registry archives establish availability. No deployment is included.

This version intentionally removes the old `./form`, `./lessons` and `./styles.css` entry points and their superseded LessonForm. Move generic reason/metadata Markdown editing to `@signalsafe/content-editor-react/MetadataMarkdownEditor`; its controlled value, accessible label, placeholder, normalization and blur behavior are preserved. Current lesson authoring is available through the defining `lessons/*` and `lessons/editor/*` modules.

Adopt the authoring and delivery providers described in [the integration guide](README.md). Keep browser routing, HTTP transport, identity/authorization, saved themes and product report/security extensions in the host. Do not add old-name forwarding exports.

The candidate consumes learning-core 0.2.0 and platform-react 0.4.0 plus the qualified lower editor/simulator artifacts. Source/coverage/packed-consumer and actual host checks must complete before publication through the authorized release workflow. React 18/19 support and strict compiler/coverage gates remain required.

Publication awaits the warning-corrected content-editor-react 0.1.8 and slide-editor-react 0.1.5. Manifest and lock requirements advance only after those versions are public; the earlier 0.1.7/0.1.4 qualification remains historical. Opaque simulator snapshots and additive saved root metadata stay outside the editable engine projection. The direct `PuckCanvasAdapter` codec now requires `fromCanvasData(projected, authoritative)` so roundtrips retain the current saved values instead of trusting engine metadata. Update direct codec callers with their current semantic document; no old-signature alias is provided in this unpublished breaking release.
