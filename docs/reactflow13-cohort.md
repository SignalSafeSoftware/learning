# ReactFlow 13 source cohort

Learning React **0.6.1** uses the coordinated published editor inputs Canvas
(`@signalsafe/tree-spec-editor-react`) 0.4.1 and `@signalsafe/tree-spec-editor` 0.6.0.
Actual availability is established only by the matching OIDC release workflow and verified served registry archive; source text or local qualification alone does not establish publication. Historical `docs/artifact-provenance.json` remains unchanged.

## Portable source inputs

Qualified normal npm archives belong under the repository's
`vendor/reactflow13/` directory. This directory is outside the TypeScript
package's published `files` allowlist. Source qualification uses the normal npm
precedence for matching runtime and development declarations:

- Runtime dependencies retain their owners and use `^0.4.0` for Canvas and
  `^0.6.0` for the editor.
- Development dependencies for those same names use canonical repository-relative
  `file:../vendor/reactflow13/signalsafe-NAME-VERSION.tgz` specifications from the
  `typescript` workspace. Their actual archive metadata must match those versions.
- `@xyflow/react` is declared at 13.1.0 for the source and consumer qualification
  cohort. The editor packages retain its supported `^13.1.0` peer contract.

Normal installed Learning consumers receive both coordinated archives as direct
root dependencies through the existing artifact and React peer helpers. Their
package-manager resolution stays strict. A tarball containing another tarball
with a runtime relative-file dependency is not a portable substitute: npm needs
that nested archive while resolving the ideal dependency tree, before extracting
the parent. A fresh-cache relocated-archive probe records that failure separately.

## Provenance record

Once actual archives exist, `docs/reactflow13-cohort.json` is the source authority
for the executable resolver. Do not populate it with placeholder hashes or infer
upstream completion from a local version number. Its fields are:

| Field                    | Required content                                                                 |
| ------------------------ | -------------------------------------------------------------------------------- |
| `schemaVersion`          | `1`                                                                              |
| `reactFlowVersion`       | `13.1.0`                                                                         |
| `packages`               | Exactly the two editor package names above                                       |
| `packages[NAME].version` | Actual candidate version, matching the runtime range                             |
| `packages[NAME].path`    | Canonical `vendor/reactflow13/signalsafe-NAME-VERSION.tgz` path                  |
| `packages[NAME].sha256`  | SHA256 of the actual normal archive bytes                                        |
| `packages[NAME].source`  | Owning repository, exact source revision and actual qualification evidence/scope |

The checked `source` fields are `repository` (`SignalSafeSoftware/REPOSITORY`),
`revision` (the exact forty-character Git SHA) and `qualification` (either
`library-candidate` or `default-qualified`). Add the actual corresponding evidence
receipts to the record; the resolver checks identity and scope syntax, while
independent review establishes the receipts' truth and completeness.

Library-only staging evidence must be labelled as such. It does not establish
upstream default-branch, gallery, Sonar or complete coverage qualification. Final
completion requires all owning upstream and consumer checks and fresh exact-input
analysis. Record actual source and archive identities; preserve historical seals.

`editorCohortArtifacts` in `scripts/check_npm_artifact.mjs` validates the reviewed
archive bytes, canonical paths, regular-file ownership and runtime/development
pins. Both installed-artifact and React-peer checks reuse this resolver.
`assertInstalledEditorCohort` validates npm's actual installed names, versions and
ReactFlow peer boundary. Its recursive closure check inspects nested and scoped
installed dependencies and actual package metadata, including aliases, and rejects
legacy ReactFlow anywhere in the standalone consumer. Owning workspaces are not
passed to that standalone installation guard. Those checks
are distinct from the independent upstream qualification evidence.

The packed consumer compiler program explicitly includes every shipped Learning
`.d.ts` file from the normal archive inventory as well as its JSX fixture.
TypeScript 5.9.3 and the owning declared compiler each check the actual React
18.3.1 and 19.3.1 consumer. Learning advertises `^18.3.1 || ^19.3.1`, so 18.3.1 is
its minimum React cohort; the upstream Canvas package independently verifies its
own advertised React 18.0 minimum. Every consumer retains `skipLibCheck: false`.

The public runtime dependency declarations remain version ranges. Source
qualification with reviewed local archives does not establish standalone registry
availability or authorize publication. A coordinated registry release remains a
separate approved action and must preserve all normal release, OIDC and inventory
gates.
