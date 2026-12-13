# Dependency security

Maintainer: SignalSafeSoftware repository owners. Review this baseline monthly and
when workflows, package managers, default branches or publishing methods change.

## Protection baseline

- Dependabot alerts, dependency graph and automatic security updates are enabled.
- `.github/dependabot.yml` schedules version updates for the repository's owned
  manifests and workflows. Keep documented compatibility ignores; a major upgrade
  requires its normal coordinated migration.
- Every pull request runs `Dependency review`: GitHub dependency review (new high/critical vulnerabilities in runtime, development and unknown scopes).
- Each required TypeScript check also audits the complete committed npm lock at every advisory severity, including development, optional and peer dependencies. This catches newly disclosed advisories against unchanged dependencies on both pull requests and the default branch. The separate Sonar dependency inventory and hotspot review remain required.

- The default branch (`main`) uses the `Dependency protection`
  repository ruleset: pull requests, resolved conversations and required checks;
  deletion and force pushes are blocked. No routine bypass is configured.
- Independent review is required where the project's contribution instructions
  require it. The ruleset does not require an unavailable second maintainer's
  approval in this single-maintainer organization.

## Required check contexts

- `Dependency review`
- `SonarCloud coverage analysis`
- `typescript / checks (26)`
- `typescript / checks (24)`

These names match GitHub Actions check contexts. After a workflow/job rename,
update the ruleset in repository Settings → Rules before relying on the new name.
Keep required workflows eligible for every pull request to the protected branch;
workflow-level path filters can otherwise leave required checks pending forever.

## Handling dependency updates

Inspect the release notes and dependency diff. Merge only after the required and
applicable checks pass. Major versions, peer/runtime changes and documented
compatibility exceptions require review and relevant integration verification;
no blanket Dependabot auto-merge is configured. Vulnerability alerts can exist
before a patch is available; enabling protection does not resolve that backlog.
Do not dismiss an alert merely to obtain a passing check.

## npm publishing

Publishing uses the configured GitHub Actions trusted publisher and short-lived
OIDC credentials. A successful tagged OIDC publication was verified during the
November 2026 migration. npm publishing jobs do not read `NPM_TOKEN` or
`NODE_AUTH_TOKEN` secrets. Keep registry-install credentials separate from
publishing and never restore a permanent publish token as a fallback.

## Dependency review — 2026-12-13

The baseline Sonar inventory contains 17 open vulnerability records across 670
resolved dependencies: thirteen Undici records, one diff record, one flat record,
and two separate Picomatch records. These are the signed-in default-branch
results before this remediation. A zero npm audit result does not close these
separate Sonar records, and fresh final-revision analysis is required.

### Supported test dependency fix

The owning jsdom dependency moves from 31.0.1 to 31.2.0, whose supported dependency
range selects Undici 8.14.1. The [Undici 8.14.1 release](https://github.com/nodejs/undici/releases/tag/v8.14.1)
fixes the thirteen reported vulnerabilities. Installed-peer verification uses the
same jsdom version. The jsdom security update retains its declared parent closure without a forced
transitive override. Concurrent main tool updates are retained separately.

The unused direct MDXEditor development declaration is removed. No source,
fixture, build or test imports it directly; Content Editor owns the actual
Markdown editor dependency. The direct declaration removal alone does not fix
the runtime dependency; the owning release adoption is recorded below.

### diff: CVE-2026-147505

The current Content Editor 0.1.19 dependency selects diff 5.2.2 through its
Markdown editor. The [CVE record](https://www.cve.org/CVERecord?id=CVE-2026-147505)
affects patch application through `applyPatches`, including the latest diff 9.0.0;
no released fixed version was found. A major override is not a supported fix.

The actual Learning React production showcase module graph retains diff's
comparison module but omits `applyPatches` from its rendered exports and from all
unminified output chunks. Neither unidiff nor the Puck CLI enters those chunks.
This is evidence about the affected API in this package's real browser entry,
not a claim that diff is patched. Re-review if a consumer adds patch application,
a dynamic diff namespace, or another build entry with different imports.

### flat: CVE-2026-119051

Puck 0.24.2 selects flat 5.0.2. The [maintainer issue](https://github.com/hughsk/flat/issues/195)
describes unbounded numeric paths in `unflatten`; the latest flat 6.0.1 remains
affected, so a forced major override would not fix the advisory.

Learning React's own Puck imports are type-only. Its interactive canvas uses
Content Editor's guarded `ContentEditor` boundary; the installed 0.1.19 package
calls `assertContentEditorInput` before mounting Puck and before controlled
updates enter its walker. That guard rejects dotted paths, nested numeric object
keys, sparse arrays and named array properties. The actual browser graph still
contains flat, so runtime absence is not the rationale. A version-specific
review must verify this validation boundary and the importing host; it does not
make arbitrary direct calls to `unflatten` safe.

### picomatch: distinct active and withdrawn records

The active [CVE-2026-138148 advisory](https://github.com/advisories/GHSA-xf29-59h2-f9gj)
concerns glob filters used to exclude resources. The latest registry version is
4.0.7 and no released fix is identified. Installed paths include Vitest/Vite
build discovery and the Puck command-line dependency. The actual production
showcase graph contains neither Picomatch nor the Puck CLI. Its authored theme
loader uses one checked-in Bootswatch glob; a selected theme indexes already
bundled assets and cannot provide a new glob. Test/build discovery uses trusted
repository configuration, not imported lesson documents or a file-serving
security denylist. Re-review if untrusted glob patterns or security-sensitive
resource filtering enter these tools.

[CVE-2026-112366](https://github.com/advisories/GHSA-fc5q-39xc-vjpf) is a separate
withdrawn advisory. Its status must be reviewed as withdrawn rather than claiming
that an upgrade patched it. Neither this document nor the npm result changes a
Sonar risk status; consequential contextual decisions require independent review.

### Registry Content Editor and MDXEditor adoption

The owning Content Editor 0.1.19 release is now available from the registry. Its
verified archive SHA-256 is
`b340f2d4aa06515a68f6c2a9d73aa1ab4835e1cae32c8599f12a49ffaf989a17`.
Learning React declares the exact `0.1.19` dependency and its generated registry
lock selects MDXEditor 4.6.3. The
[MDXEditor 4.6.3 security release](https://github.com/mdx-editor/editor/releases/tag/v4.6.3)
fixes live-editor HTML handling. No local `file:` dependency, consumer-only override
or forced transitive override is used.

The adoption retains all compatible lock records after the concurrent main
updates; only the Content Editor, MDXEditor and workspace declaration records
change for this adoption. A fresh strict-peer install verifies every installed
Content Editor archive member against the released bytes. Owning tests, builds
and normal packed consumers qualify the actual registry dependency graph.
This resolves the prior unpublished-upstream prerequisite; removing the redundant
development declaration alone was not a runtime fix. It does not publish Learning
React or establish adoption by external hosts.

### Scope and evidence limits

Sonar now analyzes the owned package build script as source. Its compiler
selection, package boundary, asset-copy and exact-input fingerprint guards have
executable tests at the existing 100% coverage threshold. The authored showcase,
its browser tests/configuration, root package-verification scripts and Vitest
configuration are integration/test fixtures; they remain analyzed as tests.
The unchanged vendored JSONEditor public assets are excluded by provenance,
separately inventoried and reviewed, rather than represented as authored code.
The vendor bundle contains URI.js outside the npm/Rollup module inventory; the
Content Editor JSON adapter does not accept schema/schemaRefs or compile lesson
text as a schema. Re-review that separate browser asset if the adapter changes.

The npm audit covers the entire committed lock, including development, optional
and peer dependencies, and fails from informational severity upward. Dependency
review retains its existing high-severity changed-dependency rule and disabled
license check. License metadata inspection and the absence of prohibited-license
rows do not constitute legal clearance. The optional Sonar findings bridge reads
only the explicitly authorized projects; unavailable metadata or endpoint access
is recorded as unknown and fails that diagnostic run, never as a verified zero.
