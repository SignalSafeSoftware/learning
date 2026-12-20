# Releases

## TypeScript 0.7.0

Verify Content Editor 0.2.0 and Slide Editor 0.1.13 from npm. Test the standalone
scenario graph without Puck and the authoring and playback consumers with
`@puckeditor/core@0.24.3` installed. Match the served package to the reviewed
archive before updating the TreeSpec Editors gallery.

## TypeScript 0.6.2 — 2026-12-18

Verify the authoring correction against installed consumers and both React peers.
Check the published archive against the reviewed build before host adoption.

## Previous coordinated TypeScript 0.6.1 correction — 2026-12-17

The user authorized ordered package publication, downstream registry adoption and
GitHub Pages updates. The current release combines managed Page authoring/rendering,
retained outcome presentation and the prepared ReactFlow 13 graph migration.
Host adapters supply the required Page/category/outcome capabilities while keeping
transport, authorization, persistence and immutable attempt/source binding.

Publish and verify API Philosophy npm 0.4.0 before learning-core TypeScript 0.5.0
and content-editor-react 0.1.21, then publish this dependent after fresh qualification. Retain simulator-react 0.22.4, simulator-device 0.22.3,
simulator-editor-react 0.1.6, Canvas 0.4.1 and TreeSpec Editor 0.6.0. The current
manifests and npm-generated lockfiles define the complete dependency closure.
Historical archives are integrity fixtures; active dependency resolution uses normal
published registry versions with no temporary file pins or resolution overrides.

The immutable `ts-v0.6.0` tag failed its Node 24 publication test lane before
publication. Preserve that tag and failed workflow evidence. The 0.6.1 correction
synchronizes the course restart test lifecycle. Actual 0.6.1 availability requires
the matching OIDC workflow and verified served registry archive; source text alone
does not establish publication. The failed immutable 0.6.0 tag remains unpublished.

Use the existing trusted-publisher workflow and immutable matching `ts-v0.6.1` tag
after the release PR and all unchanged required checks pass. Never move an existing
tag. Preserve strict types, lint, explicit owner formatting, per-file 100% coverage,
normal installed-artifact checks, React 18/19 × TypeScript consumer checks and the
complete showcase browser suite. Both required Node source jobs must pass. The
consumer checks retain Bootstrap provider context, production Select2 behavior,
fixture-response validation and cleanup.

Freeze the reviewed source, generated declarations, normal registry lock and package
archive before publication. Verify the served npm archive against that reviewed
payload before updating hosts. GitHub Pages publishes the compiled showcase after
its own normal installation and browser checks. Python distributions release in
their owning repositories. Earlier preparation notes are historical evidence and do
not replace the final registry-backed checks.

## Current npm publishing: GitHub Actions OIDC

The npm package `@signalsafe/learning-react` uses trusted publishing from
`SignalSafeSoftware/learning-react`, workflow `ci.yml`. The connection permits
`npm publish` and staged publishing; separate dist-tag management is not granted.
Publishing jobs use GitHub-hosted runners, Node 24, npm 11.21.2 and scoped
`id-token: write` permission. Reusable workflow callers also grant this permission.
No `NPM_TOKEN` publishing secret or `npm whoami` precheck is required.

For the current authorized release, use `0.7.0` with immutable tag `ts-v0.7.0`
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
