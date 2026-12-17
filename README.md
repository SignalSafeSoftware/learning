# learning-core

[![Build](https://github.com/SignalSafeSoftware/learning-core/actions/workflows/ci.yml/badge.svg?branch=main&event=push)](https://github.com/SignalSafeSoftware/learning-core/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/@signalsafe/learning-core?logo=npm)](https://www.npmjs.com/package/@signalsafe/learning-core)
[![npm downloads per month](https://img.shields.io/npm/dm/@signalsafe/learning-core?label=downloads%2Fmonth)](https://www.npmjs.com/package/@signalsafe/learning-core)
[![PyPI version](https://img.shields.io/pypi/v/signalsafe-learning-core?logo=pypi)](https://pypi.org/project/signalsafe-learning-core/)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](https://github.com/SignalSafeSoftware/learning-core/blob/main/LICENSE)

[Current ownership, verification and adoption](docs/current-state-summary.md) distinguishes the maintained package APIs from historical release pins.

Python `0.8.0` and TypeScript `0.4.0` added portable mocked Page values, integrity checks and outcome snapshot policy. The [Page ownership guide](python/docs/pages.md) and [TypeScript Page API](typescript/docs/pages.md) show the defining imports. Versions remain independently declared in each language manifest.

See [documentation](docs/README.md) and [Python usage](python/docs/README.md). Maintained code and build outputs live under their language folders. Application permissions, HTTP contracts, providers and transaction commits stay in the host.

[Release instructions](RELEASING.md) record the current build and adoption gates. [The October preparation record](docs/release-candidate-2026-10-21.md) remains dated history.

Historical reconciliation and verification: [2026-11-15 release notes](docs/release-reconciliation-2026-11-15.md).

See [Python 0.8 category migration](python/docs/0.8-category-migration.md) for category evidence, retired topic APIs and retained publication identity.

Python 0.9 moves generic JSON diagnostics to API Philosophy 0.9.2; see the [JSON boundary migration](python/docs/0.9-json-boundary-migration.md). TypeScript remains 0.4.0.

TypeScript 0.5.0 dependency preparation adopts API Philosophy 0.4.0; see the
[migration](typescript/docs/0.5-api-philosophy-migration.md). API Philosophy 0.4.0 is publicly verified. Core publication requires normal registry resolution and complete qualification; Python remains 0.9.0.
