# Complete package verification

The required `Required package completion` job requires both language workflows,
the complete dependency audit and exact-revision Sonar verification to succeed.
Missing credentials, an unavailable inventory or a skipped analysis cannot qualify
the package. Fork pull requests still run ordinary language checks without gaining
access to trusted analysis credentials.

TypeScript runtime and build tooling retain strict per-file statement, function,
line and branch thresholds. Generated runtime validators have a separate report
with the same thresholds. `npm test --workspace @signalsafe/learning-core` also
runs a native Node configuration contract, producing real coverage for the two
Vitest configuration files that Vitest itself does not instrument. CI imports all
three LCOV reports.

Python runtime and package/CI tooling retain strict line and branch thresholds.
The full suite requires an explicitly disposable PostgreSQL database through
`DOMAIN_DATABASE_URL`; never use a host's demo or production database. Run the
configured checks from `python`, including `PYTHONPATH=src` for child-process import
checks:

```sh
.venv/bin/ruff check src tests ../scripts
.venv/bin/ruff format --check src tests ../scripts
.venv/bin/mypy src tests ../scripts
PYTHONPATH=src .venv/bin/python -m pytest --cov --cov-branch --cov-report=xml
.venv/bin/python -m build --no-isolation
.venv/bin/python ../scripts/check_python_artifact.py
```

The maintained `scripts/ci_quality.py` utility normalizes source identities without
changing native hit/condition data and seals the reports with the actual Git
revision. It also exports every registry version in the complete Python lock,
including development and other-platform entries, with all recorded artifact
hashes. CI audits that export, the complete npm lock at every advisory severity,
and the shared verifier's pinned tool dependency.

The workspace locks Flit Core as its PEP 517 backend and development tool.
Builds use `--no-isolation` to keep the audited environment. The minimum
cohort uses Flit Core 4.2.0 and the latest resolves within `>=4.2.0,<5`.
The original publisher retains its own build configuration.
Both Python cohorts exercise and audit their actual runtime and builder graphs. Minimum runtime lanes explicitly
install ServicePhilosophy 0.1.3 and TreeSpec 0.4.6 alongside SQL Philosophy 0.4.0
and SQLAlchemy 2.1.10; latest lanes use their declared bounded ranges. This avoids
letting the lock silently substitute newer versions for those advertised floors.
The minimum lane also pins the declared Pydantic, JSON Schema and assessment
floors; the latest lane uses their declared ranges. `UV_CONSTRAINT` carries the
same cohort into fresh normal-wheel installation, so its isolated audit and
runtime assertions verify the selected minimum or latest dependencies rather
than silently reverting to a newer consumer graph.

Assessment 0.5.4 already requires ServicePhilosophy `>=0.1.3`; the direct
manifest now matches that effective minimum instead of advertising an
unsatisfiable 0.1.2 combination. The installed dependency check and coherent
fresh resolution remain mandatory.

The latest ORM cohort follows the
declared SQLAlchemy `<3` bound. The normal isolated wheel consumer retains fresh
dependency resolution and must audit its actual installed graph before its
runtime checks can qualify the archive.

`sonar-coverage.json` reconciles tracked executable files against the native
reports. Its exact non-executable records cover docstring-only Python namespace
initializers and TypeScript type declarations. Generated Zod and semantic runtime
implementations remain source-indexed and covered. The shared verifier's Python
implementation is itself source-indexed, tested at 100% branch coverage and imported
through its separate XML report.

Sonar verification checks the actual checkout revision, provider branch/PR,
scanner task and analysis-specific quality gate. It requires raw overall/new
coverage counters, the complete active issue inventory including Accepted issues,
hotspot review and separate overall/new dependency risks. A passing badge alone
does not qualify a package. An existing optional `SONAR_READ_TOKEN` may provide
authorized read access; unavailable evidence remains a failing unknown.

Publishing keeps the existing `ts-v*` and `py-v*` tag triggers and package versions.
The initial language jobs are check-only. Publishing runs only after the combined
completion job succeeds, then repeats the owning language's release checks. A tag
must match the declared package version and the freshly fetched current `main`
revision. Tag analysis therefore qualifies that same default-branch revision and
cannot replace its Sonar result with an older release source.

After an authorized merge, verify the actual default-branch commit and its fresh
Sonar analysis. Source changes and a passing PR do not establish registry
publication or host adoption.
