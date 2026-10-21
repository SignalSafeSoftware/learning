# learning-react TypeScript

This guide documents the current TypeScript candidate. See [current release gates](release-candidate-2026-10-21.md) for publication and adoption status.

Version 0.1.1 is the coordinated release approved on 2026-10-21. Controlled lesson form and Markdown metadata editor. It has no core or platform dependency. Form state and rendering callbacks stay here; hosts call learning-core for domain content validation.

Hosts own permissions, HTTP contracts, validation policy, navigation and persistence. React components accept controlled values, feedback and events; they do not fetch data. Form values (including empty numeric input strings) are UI state, not generated HTTP schemas.

Run root npm typecheck, tests and build, plus the workspace lint, format:check and publish:dry-run commands. Run scripts/check_npm_artifact.mjs after building. Publishing requires an explicit release request.
