# Current npm release: @signalsafe/learning-core 0.1.2

The trusted-publishing migration prepares patch `0.1.2` under immutable
GitHub tag `ts-v0.1.2`. Current release and authentication instructions are in
[RELEASING.md](../RELEASING.md); the migration uses GitHub Actions OIDC rather than
a permanent npm publishing token. Runtime exports and dependency ranges are
unchanged by this patch. Host adoption and Python releases remain independent.

The release workflow is the source of publication evidence. This documentation
follow-up does not reseal or republish an immutable package archive or move a tag.

## Historical release and state record

The previous snapshot below is retained for context; its version and publication
status statements apply to that earlier snapshot.

### learning-core current state and planned customer database boundary

## Published release checkpoint — 2026-11-15

`@signalsafe/learning-core@0.1.1` is public on npm and `signalsafe-learning-core@0.5.1` is public on PyPI. The immutable [`ts-v0.1.1`](https://github.com/SignalSafeSoftware/learning-core/tree/ts-v0.1.1) and [`py-v0.5.1`](https://github.com/SignalSafeSoftware/learning-core/tree/py-v0.5.1) tags identify reviewed source `31927b94fe99f262de89f49614d858549f7ca80a`. The existing [npm publisher](https://github.com/SignalSafeSoftware/learning-core/actions/runs/43798497925) and [PyPI publisher](https://github.com/SignalSafeSoftware/learning-core/actions/runs/43798501465) passed their required checks.

The downloaded public npm archive has SHA-256 `60d456a4742ee4a8f6623929ee815394c957af6079c8ec055882cb41af22a49e`; all 9 members match the reviewed source pack. The public Python wheel has SHA-256 `2ebd70cdd596d49f96b92cb324d99a596a474d132e0a9aa179bc1a4796b18e77`; all 26 runtime members match the tagged source. These are publication receipts; the older extraction and preparation notes below retain their historical dates.

The normal canonical checkout now uses committed-lock npm and UV installations. All 15 owning local checks passed: strict TypeScript types, lint, formatting, tests, build and packed-artifact validation; Python Ruff, formatting, strict mypy, all 25 tests with zero skips against disposable PostgreSQL 17, build and installed-wheel validation. Original ignored environments and outputs were inventoried and preserved before replacement; source, locks, file modes, index and release refs stayed unchanged. The temporary databases and credential files were removed. Host adoption and application deployment remain separate checks.

## Historical reconciliation checkpoint — 2026-11-15 (before publication)

TypeScript 0.1.1 and Python 0.5.1 are maintenance candidates. The prior npm 0.1.0 and PyPI 0.5.0 versions are publicly available. Public source contracts remain unchanged; compatible dependency PRs are combined with strict checks. See [current release evidence and limits](release-reconciliation-2026-11-15.md). Historical sections below retain their original verification dates and are not current publication or host-adoption claims.

## Release preparation — 2026-10-21

Python 0.5.0 is the Company-free native candidate; TypeScript 0.1.0 is independently versioned. DeliveryPlus legacy defaults remain on Python 0.4.0. Current owner builds match the runtime bytes installed in DeliveryPlus. Documentation, tooling and dependency metadata updates do not imply registry publication or production cutover. See [the release gates](release-candidate-2026-10-21.md).

## Historical architecture and adoption notes

The dated observations below retain their original evidence context. They are not current release or migration acceptance results.

## Company-free source candidate (2026-10-15)

Python 0.5.0 now removes Company models/fields and Company-scoping APIs. Its local
repository/service defaults pass disposable PostgreSQL checks, strict typing and isolated
wheel validation. TypeScript remains 0.1.0. These are local unpublished candidate changes;
DeliveryPlus's legacy runtime remains on Python 0.4.0. Do not install the new candidate
into a shared-database host before tenant-bound authentication/session adoption. See
[updated Python usage](../python/docs/README.md).

## Prior artifact/adoption checkpoint

The source inventory below records the earlier Company-scoped release checkpoint. It is
historical context, not the current 0.5.0 source API.

Reviewed 2026-10-15 against canonical package source and DeliveryPlus dependency manifests. The company-free learning model below is **planned breaking work**. Current artifacts still contain company scope. This update changes documentation only; it does not change code, schemas, exports or versions.

## Current implemented contract

| Artifact                               | Package manifest                   | DeliveryPlus adoption observed                                                                                                |
| -------------------------------------- | ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Python `signalsafe-learning-core`      | `python/pyproject.toml`: `0.4.0`   | Root `pyproject.toml` pins `signalsafe_learning_core-0.4.0-py3-none-any.whl`; `libs/phobos/pyproject.toml` requires `==0.4.0` |
| TypeScript `@signalsafe/learning-core` | `typescript/package.json`: `0.1.0` | `frontend/package.json` pins `signalsafe-learning-core-0.1.0.tgz`                                                             |

The entries are source versions/local adopted pins, not proof of publication or deployment. Python and TypeScript release independently. Python uses servicePhilosophy, sqlPhilosophy and SQLAlchemy without a platform-core dependency. TypeScript exports framework-independent Markdown parsing (`./markdown`) and lesson content validation (`./lessons`), with no React or platform dependency.

Python owns twelve learning model contracts/default mappings and their repositories, course lifecycle, lessons, progress and enrollment/certificate services. The standalone `LearnerBase` registry has internal learning foreign keys and relationships. External profile, company, simulator and scenario-version IDs are scalar references in portable contracts. DeliveryPlus adds its existing external foreign keys/relationships to concrete inherited models. Independence from platform imports currently does **not** mean absence of company scope.

Current Python `0.4.0` uses `CourseStepModel.scenario_version_id` and the activity callback `(profile_id, step, run_id) -> (completed, completed_at)`. These are implemented contracts. Preserve the run ID so completion from another course run cannot satisfy this run. Campaign retirement history is separate from the future company-removal migration.

Hosts own authorization, audience membership resolution, HTTP serialization, database/session selection, provider integrations and migrations/transactions. Services return models or `CourseStart`, share one session and keep lifecycle/state validation in domain code.

## Planned breaking change

The customer-subdomain feature (`DeliveryPlus/docs/features/customer-subdomains.md` in the host repository) requires one customer database per tenant, without a Company entity, Company relationship or `company_id` scoping in customer learning models and services. Company business management, host registry and company entitlement grants remain DeliveryPlus administration responsibilities. Portable learning stays generic: no DeliveryPlus hostnames, request/JWT parsing, database registry, administration Company imports or new Tenant ORM entity.

A trusted host security context may retain an opaque immutable tenant ID for request/JWT/job isolation and database binding. It does not replace Company as a learning relationship or become a course/lesson ownership column. Learner/profile IDs continue to identify genuine learner ownership in the selected database; host-local identity foreign keys remain valid. Audience role/department eligibility and actor authorization still apply before writes.

## Concrete migration inventory

| Current surface                                                                                                                                                                                                      | Required disposition during implementation                                                                                                                                                                                                                                                                           |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `models/contracts.py`: company fields on `CourseModel`, `CourseBatchModel`, `CourseCertificateModel`, `CourseEnrollmentModel`, `CourseMetricsModel`, `CourseProgressModel`, `DailyCourseMetricsModel`, `LessonModel` | Remove company columns from portable/customer mappings and matching host FKs/relationships. Preserve IDs, timestamps, state/status validation, learner ownership, course/attempt/batch/step/run foreign keys, assignment actor and due-date semantics.                                                               |
| `services/lifecycle.py`: `get_course`, `create_course`, `update_draft`, `start_course`, `complete_course`, `archive_course`, `revert_course`, `duplicate_course`                                                     | Remove company arguments and predicates together with repository changes. Preserve draft validation, snapshots, ordered steps, explicit recipient IDs, enrollment creation, active-run guards, transitions and copy behavior.                                                                                        |
| `repositories/courses.py`: company count/list/lookup/create/update/copy; `courseattempt.py`: `get_run_with_course`, `get_run_for_profile_company`                                                                    | Simplify to database-local course/run queries. Retain profile/run ownership; an attempt's joined course-company check must not be removed by dropping its profile predicate.                                                                                                                                         |
| `coursebatch.py`, `courseenrollment.py`, `coursecertificate.py`, `courseprogress.py`, `coursemetrics.py`, `dailycoursemetrics.py`                                                                                    | Remove company inputs, projections, insert values, predicates and company-only count/report groupings; preserve batch/course/profile constraints, enrollment transitions, idempotent certificates, run linkage and metrics history.                                                                                  |
| `EnrollmentCompletionService.synchronize` and its composition with progress/certificate persistence                                                                                                                  | Remove company propagation while preserving completion callback, run/profile ownership, enrolled-state checks, certificate idempotency and caller-owned atomicity. `CourseProgressService` already operates on course/run/profile IDs; preserve those checks and its callback contract.                              |
| `LessonService.create_lesson` / `update_lesson`; `LessonRepository.delete_for_company`, `list_visible_rows_for_company`, `_company_visible`, `get_owned_entity`, `get_visible_entity`, `get_first_active_master_id`  | Remove company scope and the inference `is_master = company_id is None`. Separate customer content from administration catalog policy without weakening active/read/edit validation. Master/catalog selection is not a null-company shortcut.                                                                        |
| `CourseModel.is_master`, `LessonModel.is_master` and host `isMasterCompanyNull`-style conditions                                                                                                                     | Review and remove the shared-database master-versus-company coupling. Current source uses equivalent Python SQL predicates rather than that exact helper name. Keep genuine publication/provenance/read-only rules only where required by the host catalog design; do not redefine every company-free row as master. |

Keep the real relationships among courses, steps, attempts, batches, enrollments, certificates and progress. Keep `profile_id` / assignment-actor references where they identify learners or actors, and preserve scenario-version/simulation references as opaque external integration IDs. Company removal is not permission to remove useful domain FKs, broaden API payloads to arbitrary objects, weaken strict types or erase history.

The catalog distribution and provenance mechanism must be settled by the host feature before replacing current master visibility/clone behavior. There is no assumption that customer database queries can join administration tables. Preserve all content and learning history through explicit data migration, counts and integrity checks, including recipient assignments, attempts, run progress, snapshots and certificates. No data is deleted by this documentation task.

DeliveryPlus sites to change together include `libs/phobos/phobos/models/content.py`, learning repository subclasses, `services/content/{lessons,workspace}.py`, `services/content/courses/{_helpers,admin,employee,enrollments,certificates,steps}.py`, compliance/report joins, serializers and course/lesson workspace routers. Existing master/company predicates also occur in `repositories/_content_entity.py` and `api/datatables/columns.py`. Host activity and final-test validation must keep published-version/reference exclusivity and learner/run checks while replacing company lookup with the selected database and explicit catalog policy.

Workspace `/companies/{company_id}/...` transport, current-user membership projections, audience selectors and frontend adapters change in DeliveryPlus. The package should neither choose tenant databases nor accept a browser-selected company as authorization. Administration Company/entitlement grant management is relocated or retained in administration, not copied into learning-core.

Before changing public signatures, inventory every consumer, including unresolved PhoneMe adoption, then coordinate package artifacts and host pins. No new public names or release versions are selected here. Implementation requires strict package checks, independent persistence review, disposable-database data/rollback verification, host OpenAPI generation/drift checks and real host adoption. Existing changelogs and release evidence remain historical.

See ecosystem adoption and migration ownership (`DeliveryPlus/docs/ai/ecosystem-package-summary.md` in the host repository), [Python usage](../python/docs/README.md) and [TypeScript usage](../typescript/docs/README.md). The current Python examples intentionally still show `company_id`; they are not the target API.
