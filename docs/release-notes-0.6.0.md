# learning-react 0.6.0 candidate

This coordinated release adopts the managed Page and retained outcome behavior verified
in DeliveryPlus, with the generic Page catalog moved into the owning package. It keeps
the prepared ReactFlow 13 graph editor migration and the existing content editor.

## Entry points and host adoption

- `pages/PagesPage` owns the table, immutable key properties form and **Edit content** workflow.
- `pages/PageContentWorkspace` uses content-editor-react `ContentPageEditor`; `pages/PageContent`
  renders the saved document with the same runtime. Markdown, legacy Paragraph and canonical
  component links use the simulator navigation callback; standalone rendering retains normal links.
- `simulators/SimulatorPagesPicker` accepts a Page library capability; `SimulatorPageVersions`
  resolves exact retained content through an authenticated host callback.
- `delivery/OutcomeBadge` renders captured background/foreground definitions. The canonical
  learner attempt DTO comes from learning-core and includes its outcome presentation.

Hosts keep HTTP URLs, strict request/response validation, credentials, authorization,
realm scoping, repositories and transactions. Course details retain acknowledgement and
history controls; the active simulator contains only its assessment interactions.

The showcase adds a **Pages** collection backed by volatile example data. It demonstrates
edit/save/reopen using the public component. Its sample client preserves category selections
when an older update omits categories. See [the integration recipe](../typescript/docs/pages.md).

## Prerequisites and release order

Publish and verify API Philosophy npm **0.4.0** first, then learning-core TypeScript **0.5.0** and content-editor-react **0.1.21**, followed by this dependent release. The separately versioned learning-core Python release stays unchanged. Retain the existing simulator-react
**0.22.4**, simulator-device **0.22.3**, simulator-editor-react **0.1.6** and the prepared
TreeSpec editor React **0.4.1** / editor **0.6.0** cohort.
The slide canvas and content editor share Puck **0.24.3** so their runtime context is not duplicated.
The exact manifests and lockfiles are authoritative; historical dependency archives remain hash-receipted integrity fixtures. Active runtime,
development and installed-consumer resolution use normal published registry versions.

After prerequisite publication, restore registry dependency pins and regenerate normal
locks. Run strict types, lint, formatting, full owner coverage, build, packed artifact and
React peer checks without weakening their existing gates. Publish only a final registry-backed
archive through the required OIDC workflow, then verify the npm archive and GitHub Pages
build. Local verification does not claim hosted analysis or publication has run.

The 2026-12-17 API/core/content prerequisites are published and independently registry-verified. The normal npm lockfile has been regenerated for review-5 qualification. Review-4 archives and receipts remain immutable and are not relabeled as qualification of this cohort. Complete owner and installed-consumer qualification is in progress; pending Sonar approval/disposition remains unchanged.
