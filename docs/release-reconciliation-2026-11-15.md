# Release reconciliation — 2026-11-15

This maintenance candidate is `@signalsafe/learning-react@0.1.2`.

An anonymous current npm lookup verified the prior `0.1.1` release. Earlier October candidate reports are historical. These notes do not claim that the new candidate has been published or adopted by any host.

## Combined dependency decisions

Included original pull requests: #1, #2, #3, #5. Their head ancestry is retained in the consolidation branch; publication still requires successful trusted CI.

Vitest and its coverage provider use matching 5.0.5 versions. Package-content dry runs use `npm pack --dry-run --ignore-scripts`, which does not reject an already-published version as `npm publish --dry-run` now does. The installed artifact check and actual immutable tag/version publication workflow remain required.

The coverage provider was aligned normally with Vitest 5 even though its separate dependency PR was absent. No forced resolver or legacy peer bypass is used.

Open PR #4: React 19 and its types are updated without matching React DOM and DOM types; the current strict public consumer is React 18. The mixed ReactNode contracts fail. Keep this PR open until a complete supported peer migration is verified.

## Verification and compatibility

Strict source types, lint, formatting, tests, build, pack dry-run and package artifact checks remain enabled. React packages retain the tested React 18 peers; no unsupported React 19 range is declared. No public production source was changed in this reconciliation.

## Release and host boundaries

Use the existing trusted tag workflow after independent review and combined CI. Do not publish from a developer machine, move an existing tag, force dependency resolution or weaken strictness. Existing package ownership, host authorization and persistence remain unchanged. Current host adoption is a separate verified step; older artifact provenance files retain their recorded hashes.
