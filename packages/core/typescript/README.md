# learning-core TypeScript

Version 0.6.0 owns reusable content and learner domain contracts, snapshot/draft models, delivery refinements and the isolated historical Markdown reader. It also owns canonical mocked Page identities and captured outcome presentation contracts. See [Page integrity examples](docs/pages.md). See [boundaries and verification](docs/README.md) and [current migration](docs/0.5-api-philosophy-migration.md).

Pydantic models in the canonical learning-core Python package define domain contracts; generated TypeScript and Zod are derived from those models. Hosts own authentication, HTTP transport, authorization, repositories, transactions and product extensions.

TypeScript 0.5 requires API Philosophy 0.4.0. See the [dependency migration](docs/0.5-api-philosophy-migration.md) for the compiler ownership and observable validation error change.
