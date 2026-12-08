## Authorized TypeScript 0.5.0 release — 2026-12-08

Adopt learning-core 0.3.0 and the sealed category snapshot authoring/delivery migration. Catalogue ports use counted collection pages; lesson forms and release readers use category snapshots. Preserve navigation, recovery, accessibility and provider boundaries. Hosts must supply the corresponding migrated contracts.

The user explicitly authorized publication and DeliveryPlus registry adoption on 2026-12-08. Publish only through the existing CI trusted-publisher workflow using immutable tag `ts-v0.5.0` after the migration PR and unchanged required checks pass. Python releases, application deployment and gallery deployment are excluded. The previous release instructions below are historical; the current manifests and workflows define required checks.

# Releases

The current npm candidate is `@signalsafe/learning-react@0.4.3`, the editor quality, outcome catalog and scenario preview release over the immutable extraction baseline. This release continues the authorized npm and GitHub Pages gallery correction; application-host deployment is excluded.

Host adapters must implement the required outcome list/create/update operations supplied by `OutcomesClient` before adopting this minor release.

Version 0.4.1 was reserved during preparation and remains unpublished; do not reuse it or move an existing tag.

## Current dependency graph

Learning-react 0.4.3 requires learning-core `0.2.3`, platform-core `^0.1.3`, platform-react `^0.4.2`, data-table `^0.1.9` and the exact editor/simulator versions in its manifest. Learning-core 0.2.3 itself requires API Philosophy 0.3.7 and platform-core `^0.1.3`. Resolve required upstream versions before this dependent.

The historical preparation recorded unavailable dependencies and a stale lock; the authorized release requires their normal registry resolution. See [the historical npm release preparation](typescript/docs/release-preparation.md) for the timestamped registry results, exact lock blockers, dependency order and CI commands. Do not substitute local sibling files, forge integrity fields, broaden ranges or bypass peer checks to produce a release lock.

## Release gates

Use the repository's current `.github/workflows/typescript.yml`: full Node 24 and 26 jobs with normal engine-strict frozen npm installation, strict types, lint, formatting, unchanged per-file 100% coverage, build, package-content dry run, installed-artifact checks and real packed React 18/19 consumers. Both Node jobs must actually pass before release. The learning-react peer fixture also checks Bootstrap provider context and production Select2 initialization, validated fixture responses and cleanup. Prior isolated cohort evidence does not substitute for the pending registry-backed lock and CI jobs.

The authorized npm release is built from `typescript/` and uses the exact matching `ts-v0.4.3` tag after required CI passes. The historical read-only preparation did not run tag or publish actions. These UI packages contain no Python implementation; Python distributions release independently in their owning repositories. Host adoption follows actual dependency availability and separately authorized integration verification.

## Current npm publishing: GitHub Actions OIDC

The npm package `@signalsafe/learning-react` uses trusted publishing from
`SignalSafeSoftware/learning-react`, workflow `ci.yml`. The connection permits
`npm publish` and staged publishing; separate dist-tag management is not granted.
Publishing jobs use GitHub-hosted runners, Node 24, npm 11.21.2 and scoped
`id-token: write` permission. Reusable workflow callers also grant this permission.
No `NPM_TOKEN` publishing secret or `npm whoami` precheck is required.

For the current authorized release, use `0.4.3` with immutable tag `ts-v0.4.3`
after the migration PR and all required checks pass. Publish only through the
workflow after merging the reviewed commit; do not move an existing release tag.
Existing quality gates, package smoke checks and approved-archive checks remain
required wherever configured. Python releases and dependency-install credentials
are independent of this npm authentication change.

Verify the GitHub publish job succeeds, npm serves the expected version/archive,
and the package's trusted publisher status becomes validated. A newly saved
connection must publish within npm's two-day validation window. Retain existing
token access until OIDC publishing is verified; disabling token publishing and
removing unused secrets is a separate follow-up. Never log credentials or OIDC tokens.
