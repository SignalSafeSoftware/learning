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
