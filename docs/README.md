# learning-react adoption

[Current state and boundaries](current-state-summary.md) describes the 0.3.0 extraction release. [TypeScript integration](../typescript/docs/README.md) documents defining imports, typed authoring/delivery ports and required providers. [Migration details](../typescript/docs/current-release-candidate.md) identify retired APIs and their owners.

Both DeliveryPlus hosts use the current package-owned content workspace through a small router/appearance/departure adapter. Learner delivery receives authenticated domain clients and retained report/history slots through an explicit provider. Host HTTP behavior and permissions remain outside this package.

The old LessonForm and LessonMetadataEditor are retired in this breaking candidate. Generic metadata Markdown now belongs to content-editor-react. Current lesson authoring uses the semantic lesson editor modules; pure draft/snapshot rules and generated contracts belong to learning-core. There are direct declared core/platform dependencies because those packages now own the corresponding implementations.

Dated [publication evidence](release-reconciliation-2026-11-15.md) and [release preparation](release-candidate-2026-10-21.md) describe prior versions. Their old form/export/dependency descriptions are historical and do not describe this candidate. Publication was authorized on 2026-11-29 and follows the established release process. Matching workflow and registry receipts establish availability; no deployment is included.
