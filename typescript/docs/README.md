# learning-react TypeScript

This guide documents the published TypeScript package. See [current publication evidence](https://github.com/SignalSafeSoftware/learning-react/blob/main/docs/release-reconciliation-2026-11-15.md); [release preparation](release-candidate-2026-10-21.md) retains its historical date.

Version 0.2.0 is the published React 18/19 compatibility release verified on 2026-11-15. Controlled lesson form and Markdown metadata editor. It has no core or platform dependency. Form state and rendering callbacks stay here; hosts call learning-core for domain content validation.

Hosts own permissions, HTTP contracts, validation policy, navigation and persistence. React components accept controlled values, feedback and events; they do not fetch data. Form values (including empty numeric input strings) are UI state, not generated HTTP schemas.

Run root npm typecheck, tests and build, plus the workspace lint, format:check and pack:dry-run commands. Run scripts/check_npm_artifact.mjs and scripts/check_react_peers.mjs after building. The latter verifies strict packed consumers on React 18.3.1 and 19.3.1. Publishing requires an explicit release request.
