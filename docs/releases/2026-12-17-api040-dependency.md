# API Philosophy TypeScript dependency refresh

Target: Core TypeScript 0.5.0, following verified public API Philosophy 0.4.0 publication.
Python 0.9.0 runtime, metadata and lock stay unchanged.

Refresh the exact production dependency from API Philosophy 0.3.8 to 0.4.0.
The dependency encapsulates its compiler; invalid tooling input now reports
TypeError. Use a conservative 0.x minor Core release for that observable change.
Core has no direct Hey API dependencies or imports to remove. Preserve generated
domain schemas and public contracts. See the [migration example](../../typescript/docs/0.5-api-philosophy-migration.md).

Normal registry lock generation and all TypeScript quality, coverage, artifact,
consumer and authoritative schema parity gates remain required before Core publication.
CI replaces the unsupported Node 22 lane with Node 26, retaining Node 24 and
all existing coverage and release gates.
No fake registry resolution or local package alias is release evidence. Package
CI owns the required Sonar checks; do not scan DeliveryPlus in SonarCloud.
