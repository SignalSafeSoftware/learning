# Release reconciliation — 2026-11-15

The published React compatibility release is `@signalsafe/learning-react@0.2.0`. It expands the supported React peer range to `^18.3.1 || ^19.3.1`, with no public production component changes.

## Verified publication

| Evidence | Verified value |
| --- | --- |
| Immutable tag | [`ts-v0.2.0`](https://github.com/SignalSafeSoftware/learning-react/tree/ts-v0.2.0) |
| Source commit | `8f105c6c45983df7685c05a1f37ac48921635e26` |
| Owning CI and publisher | [Successful Node 22/24 checks and publication](https://github.com/SignalSafeSoftware/learning-react/actions/runs/43804573618) |
| Public archive | [npm 0.2.0 tarball](https://registry.npmjs.org/@signalsafe/learning-react/-/learning-react-0.2.0.tgz) |
| Archive SHA-256 | `055542f419d1375d32d995508c488f548078143bbc7c043bef500dc8a139a6c6` |
| Registry integrity | `sha512-E/US/G1OY6hrU4mcH+qQKU1uf5gXOZcRgsV5NZx65RTwORokwawZTokllYod26BoBMAMfZeHB1r7o6XBq8qHMg==` |
| Complete archive parity | All 10 archive members matched the reviewed pack from immutable `ts-v0.2.0`, including runtime and declarations. |

The canonical owning checkout also passed a fresh normal committed-lock install on Node 24.16.0/npm 11.21.2, audit with zero vulnerabilities, types, lint, format checks, 2 tests, build, pack dry-run, clean installed-artifact validation and both React peer consumer gates. The original ignored environments and historical artifacts are preserved privately. This follow-up changes repository Markdown, including shipped README/usage files. A current-main pack therefore differs from the immutable published archive in documentation; runtime, declarations, dependencies, locks, versions and tags remain unchanged. The published archive is not rebuilt or republished. Application deployment remains a separate acceptance step.

## Dependency decisions

The maintenance consolidation retained the ancestry of compatible dependency PRs and the existing immutable-tag publisher. This follow-on also includes original [PR #4](https://github.com/SignalSafeSoftware/learning-react/pull/4) and aligns development React, React DOM and renderer at 19.3.1, with their matching 19.3.0 types. A fresh normal lock resolves one React runtime; neither forced resolution nor legacy peer bypass is used.

## Verification and compatibility

Both React 18.3.1 and 19.3.1 are tested through normal strict-peer installs of the packed archive. Each clean consumer checks strict public TypeScript declarations with `skipLibCheck: false`, one React runtime and actual component editing, save/cancel and disabled behavior. The learning consumer also loads the actual MDX editor. The CI checks use published npm 11.21.2, compatible with the existing Node minimum, because Node 22's bundled npm 10.9.9 crashes internally in the strict MDX peer resolver (`edgesOut`). Both packed peer consumers also passed on an isolated actual Node 22.19.0/npm 11.21.2 toolchain. No resolver flag bypass is used. The permanent `scripts/check_react_peers.mjs` gate runs in the existing Node 22/24 CI matrix, alongside source types, lint, formatting, tests, build and the existing installed-artifact check.

The prior 0.1.2 maintenance tag and published 0.2.0 are separate immutable releases. Host adoption is verified independently of publication. Existing historical archive hashes remain unchanged.

## Release and host boundaries

Publication completed through the established trusted `ts-v0.2.0` workflow after independent review and passing combined CI. Future releases use the same required gates. Do not publish from a developer machine, move tags, weaken strictness or alter package ownership, authorization or persistence. Python publication is not part of either UI package.

The refreshed original dependency PR head is also reconciled with this tested main graph. Its ancestry is retained without reverting matching React peers or the cross-platform lock.
