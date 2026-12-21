# Learning content, models and services

Python `0.9.0` owns category publication and retained representation integrity, including the Page and outcome APIs added in `0.7.0`. See the [category migration](0.8-category-migration.md) and [earlier content extraction](0.6-content-extraction.md). TypeScript remains independently versioned at `0.4.0`.

## Portable content authority

Import direct defining modules under `learning_core.content`: `courses`, `course_snapshots`, `lessons`, `scenarios`, `classification_snapshots`, `publication_integrity`, `categories`, `hashing`, `rubric`, `closure`, `templates`, `template_snapshots`, `template_closure`, `template_json` and `authoring`. `content.models` supplies strict publication/draft/receipt field models; `content.contracts` supplies JSON, slide, timeline, scenario and simulator projections. Simulator schema ownership remains with its generated source and immutable provenance receipts.

Hosts retain HTTP pages and relation metadata, signed image policy, authentication, authorization, tenant/database selection, native identity/actor fields, exact command frames and transaction boundaries. Portable content values do not grant access or create learning activity.

## Models and persistence

Twelve learning defaults and field contracts remain Company-free. Compose them on a host-owned registry with genuine local person, scenario and simulator foreign keys. `learning_core.models.publications.ContentPublicationFields` supplies reusable publication columns; hosts add their own native integration fields.

The current repository modules are `courses`, `steps`, `courseattempt`, `coursebatch`, `courseenrollment`, `courseprogress`, `courserunstepprogress`, `coursecertificate` and `lessons`. Use SQL Philosophy repositories/builders with their original scopes. Stored metrics, run linkage and all history remain supported by the model contracts; hosts own current scoped reports.

```python
from learning_core.models.defaults import Course, Lesson
from learning_core.repositories.courses import CourseRepository
from learning_core.repositories.lessons import LessonRepository
from learning_core.services.lifecycle import CourseLifecycleService
from learning_core.services.lessons import LessonService

courses = CourseLifecycleService(CourseRepository(Course, session))
course = courses.create_course(name="Introduction")
lesson = LessonService(LessonRepository(Lesson, session)).create_lesson(
    {"key": "intro", "title": "Introduction"}
)
```

The caller supplies and authorizes `session`, owns its transaction and validates host input. Course lifecycle supports draft creation, lookup and name updates. Hosts coordinate publication, activation, recipients, archive/restart/copy operations and their immutable receipts. Services return actual domain models and never commit or serialize HTTP responses.

Lesson creation always produces independent local content. Hosts authorize the exact native lesson before update; provenance fields cannot be overridden through user values. Writable-field filtering and content timestamps remain.

## Progress and history

`CourseProgressService` callbacks receive `(profile_id, step, run_id)`. Preserve the run ID so another attempt cannot satisfy this run. Explicit reconciliation of an optional-only course completes its attempt, then normal enrollment and certificate synchronization applies exactly once. Course/profile/run predicates, caller atomicity and historical completions remain intact.

Existing immutable snapshots, digests, topic identities, baseline/post simulations, retained assessment layouts and archived device schemas remain readable. New current course publication commands require a nonempty lesson/practice sequence and allow optional separate baseline/final assessments.

## Verification and adoption

Run Ruff, formatting, strict mypy and all tests with the unchanged100% coverage gate using an explicitly disposable `DOMAIN_DATABASE_URL`. Build wheel/sdist from clean sources and verify every runtime source/resource against the owning checkout. Install the sealed candidate normally into an isolated compatible consumer; then verify native host history, HTTP contracts and current-backend drift. No installed package is patched and no release authority is changed by local review.

See [Python 0.8 category migration](0.8-category-migration.md) for category evidence, retired topic APIs and retained publication identity.

Python 0.9 moves generic JSON diagnostics to API Philosophy 0.9.2; see the [JSON boundary migration](0.9-json-boundary-migration.md). TypeScript remains 0.4.0.
