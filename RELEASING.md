## Coordinated TypeScript 0.5 release — 2026-12-17

The user authorized package publication, dependency updates and existing GitHub
Pages refreshes. Target npm `0.5.0` with immutable tag `ts-v0.5.0` after the
current required checks and independent review pass. API Philosophy `0.4.0`
is publicly available and its actual archive was verified before dependency
resolution. Python remains the already published `0.9.0`; do not republish or
change its runtime, schema or lock inputs for this TypeScript dependency update.

Run normal registry installation and all TypeScript gates, both runtime and
generated-contract coverage, packed/installed consumers and complete advisory
checks. CI uses supported Node 24 and 26 lanes, retaining all coverage producers
and publication gates. The existing complete two-language Sonar and trusted OIDC
requirements remain mandatory. DeliveryPlus SonarCloud remains excluded. See the
[dependency changefile](docs/releases/2026-12-17-api040-dependency.md).

## Coordinated Page and outcome release — 2026-12-16

The user authorized package publication and relevant GitHub Pages updates. Targets are npm `0.4.0` (`ts-v0.4.0`) and Python `0.7.0` (`py-v0.7.0`). Publish prerequisite API Philosophy `0.3.8` before npm consumers, then learning-core before learning-react and DeliveryPlus adoption. Existing required CI, complete coverage, advisory checks and trusted OIDC publishing remain enforced. Shared-package SonarCloud checks are authorized; DeliveryPlus SonarCloud remains excluded.

Qualify immutable npm/wheel/source artifacts through the standard commands and installed-consumer checks before tagging the exact reviewed default-branch commit. Do not replace existing tags, use token publishing fallbacks, or treat staged artifacts as registry availability. Verify registry bytes and update host lockfiles only after each prerequisite release is served. See [the release changefile](docs/releases/2026-12-16-pages-outcomes.md).

# Required quality qualification

Release jobs now require the complete two-language, dependency and exact-revision
Sonar qualification described in [complete package verification](docs/quality-completion.md).
Existing release tag names and version declarations remain authoritative.

Current Python qualification explicitly exercises each declared direct runtime
minimum and latest bounded cohort. ServicePhilosophy now declares `>=0.1.3,<0.2`,
matching Assessment 0.5.4's existing effective minimum; TreeSpec remains
`>=0.4.6,<0.5`. The same supported cohort constrains fresh installed-wheel
verification and is audited before archive qualification. Historical release
notes below retain their original dependency descriptions.

## Authorized TypeScript 0.3.0 release — 2026-12-08

Replace public topic snapshot and draft exports with category snapshot equivalents and add the counted collection helper. Adopt the sealed category authoring/delivery contracts and preserve immutable historical evidence readers. This intentional 0.x minor release changes portable contracts; hosts migrate together.

The user explicitly authorized publication and DeliveryPlus registry adoption on 2026-12-08. Publish only through the existing CI trusted-publisher workflow using immutable tag `ts-v0.3.0` after the migration PR and unchanged required checks pass. Python releases, application deployment and gallery deployment are excluded. The previous release instructions below are historical; the current manifests and workflows define required checks.

# Releases

The planned package releases, commits, tags and pushes were authorized on 2026-11-29; deployment remains excluded. Python and npm versions are independent. Keep verified candidate archives and receipts immutable; select a new private output directory for each final build.

## Python 0.6.0

The version authority is `python/pyproject.toml`; this is the breaking release version. The distribution requires Python `>=3.12,<4` and the declared compatible runtime dependencies, including `servicephilosophy>=0.1.2,<0.2`, `sqlphilosophy>=0.4,<0.5`, TreeSpec `>=0.4.5,<0.5` and assessment `>=0.5.4,<0.6`. There is no vendored source override. Regenerate `python/uv.lock` normally and verify it remains consistent with the project before building clean wheel and source archives.

Compare every runtime source/resource in the final archives with both the owning checkout and the immutable `0.6.0.dev20261129` V6 candidate. Only metadata and current documentation change in this finalization. Run artifact metadata and installed-consumer checks for the final version. Earlier runtime, coverage and native history evidence transfers only after complete runtime byte parity is proven; do not describe that transferred evidence as a newly executed database suite.

Read [the breaking migration and history guarantees](python/docs/0.6-content-extraction.md). Keep strict types, lint, formatting, tests and coverage policies unchanged. Install artifacts with normal dependency resolution in an isolated consumer; never patch installed packages. Any additional database checks require explicitly owned disposable databases, never demo data. Future Python publication would use the workflow's matching `py-v0.6.0` tag only after required CI checks under the current release authorization.

## npm dependency order

The `@signalsafe/learning-core@0.2.0` candidate depends on API Philosophy `0.3.6` and platform-core `0.1.3`. Its consumer `@signalsafe/learning-react@0.3.0` depends on learning-core `^0.2.0`, platform-core `^0.1.3` and platform-react `^0.4.0`. Platform-react `0.4.0` uses the `@signalsafe/data-table` `^0.1.9` runtime dependency and does not require a platform-core peer. Qualify and, under the current authorization, publish required dependency versions before their dependents. Python distributions have no npm publication ordering dependency.

Use each language's current manifests and release-preparation documents for the complete dependency graph, frozen locks and installed-consumer gates. npm builds and archives come from `typescript/`; a future npm release uses a matching `ts-v<version>` tag after required CI checks. Replace local review artifacts with registry pins only after the requested versions are actually available and host adoption has been authorized and verified.

## Historical Python 0.5.0 preparation

The Python 0.5.0 Company-free candidate requires servicePhilosophy 0.1.2 and SQLPhilosophy 0.3.4 in the coordinated release set. The preserved canonical pilot used a vendored SQLPhilosophy override. The candidate manifest removes that override; its registry lock is intentionally not finalized against unpublished sibling versions. Regenerate the lock after those releases exist, then rerun frozen checks before publication. TypeScript and Python versions are independent. See [current release preparation](docs/release-candidate-2026-10-21.md).

## Current Python publishing: GitHub Actions OIDC

The Python distribution `signalsafe-learning-core` publishes from the top-level
`ci.yml` workflow in `SignalSafeSoftware/learning-core`, using the GitHub
`pypi` environment. Register that exact owner, repository, workflow filename and
environment as the PyPI trusted publisher. The root `ci.yml` owns the publishing
job because PyPI does not support a reusable workflow as the trusted-publisher
entry point; `python.yml` continues to own the complete Python check matrix.

A matching immutable `py-v<python/pyproject.toml version>` tag is required.
Publication depends on `Required package completion`, which requires both
languages, the full dependency audit and fresh exact-revision Sonar evidence.
A read-only preparation job rechecks the tag/version against the fetched current
default branch, builds with the existing frozen Python inputs, and verifies both
archive identities, complete wheel runtime bytes and the installed consumer.
It uploads only the checked wheel and source archive as one immutable Actions
artifact named for the source revision and producing run attempt.

The Python publishing job alone receives `id-token: write`; it runs no checkout,
project script, build, dependency installation or package test. It downloads the
exact artifact ID returned by the preparation job in the same workflow run,
requires the artifact action's digest check to succeed, then invokes the pinned
PyPA publisher with its default attestations. There is no `PYPI_API_TOKEN`
password or long-lived token fallback.

A failed-publisher retry reuses the successful preparation job's immutable
artifact ID even though the retry has a later run-attempt number. Rerunning the
whole workflow creates a separately named preparation artifact for that attempt;
it never overwrites the original checked bytes. The same tag, current-default
revision and complete qualification guards still apply.

Registry connection configuration and successful OIDC publication are separate
verification steps. Confirm the PyPI owner/repository/`ci.yml`/`pypi` connection,
then retain the actual publish-job and registry artifact receipts for the next
separately authorized Python release. A skipped publishing job does not verify
authentication. This authentication migration does not authorize a new version,
release tag, package upload, deployment, token revocation or host adoption.

## Current npm publishing: GitHub Actions OIDC

The npm package `@signalsafe/learning-core` uses trusted publishing from
`SignalSafeSoftware/learning-core`, workflow `ci.yml`. The connection permits
`npm publish` and staged publishing; separate dist-tag management is not granted.
Publishing jobs use GitHub-hosted runners, Node 24, npm 11.21.2 and scoped
`id-token: write` permission. Reusable workflow callers also grant this permission.
No `NPM_TOKEN` publishing secret or `npm whoami` precheck is required.

For the current authorized release, use `0.2.0` with immutable tag `ts-v0.2.0`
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


Publish npm from typescript/ using a matching ts-v<version> tag; core Python packages publish from python/ using py-v<version>. Registry versions are independent. No publication is authorized by extraction work.
Run both language checks and installed artifact tests before release. The current npm dependency-order section above is authoritative; Python distributions release independently from npm. Replace review artifacts with registry versions only after their dependencies are published and host adoption is verified.

The Python 0.5.0 Company-free candidate requires servicePhilosophy 0.1.2 and SQLPhilosophy 0.3.4 in the coordinated release set. The preserved canonical pilot used a vendored SQLPhilosophy override. The candidate manifest removes that override; its registry lock is intentionally not finalized against unpublished sibling versions. Regenerate the lock after those releases exist, then rerun frozen checks before publication. TypeScript and Python versions are independent. See [current release preparation](docs/release-candidate-2026-10-21.md).
