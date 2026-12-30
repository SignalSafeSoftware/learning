# learning-react adoption

[Current state and boundaries](current-state-summary.md) describes the 0.3.0 extraction release. [TypeScript integration](../typescript/docs/README.md) documents defining imports, typed authoring/delivery ports and required providers. [Migration details](../typescript/docs/current-release-candidate.md) identify retired APIs and their owners.

Both DeliveryPlus hosts use the current package-owned content workspace through a small router/appearance/departure adapter. Learner delivery receives authenticated domain clients and retained report/history slots through an explicit provider. Host HTTP behavior and permissions remain outside this package.

The old LessonForm and LessonMetadataEditor are retired in this breaking candidate. Generic metadata Markdown now belongs to content-editor-react. Current lesson authoring uses the semantic lesson editor modules; pure draft/snapshot rules and generated contracts belong to learning-core. There are direct declared core/platform dependencies because those packages now own the corresponding implementations.

## Adopting 0.8.0

Pair Learning React 0.8.0 with Learning Core 0.6.0. Install the peer dependencies declared in the package manifest, including Bootstrap, the TreeSpec Editor Bootstrap theme, TanStack Query, React Flow and both AG Grid packages. Supply one compatible React and React DOM pair. Verify the host lockfile also resolves the stable Page, Slide, TreeSpec, Platform and Simulator packages.

For Yarn 4 hosts, install `@popperjs/core` alongside Bootstrap and add `@types/react` and `@types/react-dom` as development dependencies matching the React major version. Run `yarn explain peer-requirements` to check the host’s peer dependencies.

The slide editor keeps its public import paths and stored document format. Extensions that use Puck field callbacks or canvas types must migrate to the native Page Editor contracts. Review the callback types in `puckFields`, `slideCanvasTypes`, `PuckCanvasAdapter` and `PuckSlideEditor` and verify the native styles in `LessonSlides`. Learning React no longer requires a Puck peer. Retain any independently required host provider until its extensions have migrated.

Dated [publication evidence](release-reconciliation-2026-11-15.md) and [release preparation](release-candidate-2026-10-21.md) describe prior versions. Their old form/export/dependency descriptions are historical and do not describe this candidate. Publication was authorized on 2026-11-29 and follows the established release process. Matching workflow and registry receipts establish availability; no deployment is included.
