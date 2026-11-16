# Learning models and services

Python 0.5.1 is the maintenance candidate for the published Company-free API. Twelve learning defaults,
field contracts, repositories and services have no Company columns, FKs or scoping arguments.
TypeScript remains independently versioned at 0.1.1. Learning still has no platform-core dependency. Hosts add genuine
local identity/simulation/scenario-version FKs when composing contracts on their own registry.

```python
from learning_core.models.defaults import Lesson
from learning_core.repositories.lessons import LessonRepository
from learning_core.services.lessons import LessonService

service = LessonService(LessonRepository(Lesson, session))
lesson = service.create_lesson({"key": "intro", "title": "Introduction"})
```

The host supplies a tenant-bound database session, authorization, effective grants and concrete
versioned content. This package never chooses databases, parses hostnames or verifies JWTs.
Existing shared-database hosts must remain on 0.4.0 until session/authentication isolation is
implemented. These defaults do not authorize changes to existing databases.

Course lifecycle methods use local course IDs. Publication still requires an explicit,
host-authorized recipient_profile_ids list; omitting it fails before writes. Profile predicates
remain on learner run, enrollment, certificate and progress reads. State guards, ordered steps,
snapshot hashes, run-specific activity completion and caller-owned transactions remain intact.
Multiple attempts remain historical records; enrollment/progress/certificate uniqueness is
local to (profile_id, course_id). Batch keys, metrics and run-step progress retain local keys.

Lesson creation defaults to editable local content. Administration/import orchestration may
explicitly set is_master=True; user fields cannot override provenance. Master/imported lessons
remain visible when active, but default update and delete paths reject them. Authorized central
catalog editing may explicitly use update_lesson(..., allow_master=True); never expose this flag
as a customer permission bypass. Content timestamps and writable-field filtering remain.

`CourseProgressService` activity callbacks receive (profile_id, step, run_id). Preserve the
run ID when reading assessment/simulation completion so another course run cannot satisfy it.
Hosts own published scenario-version validation, assessment launch, provider integration and
HTTP contracts. Services return domain models/results and never commit or serialize HTTP views.

Run Ruff, strict mypy and all tests against disposable PostgreSQL, build clean wheel/sdist
artifacts and run scripts/check_python_artifact.py. Verify installed bytes before adoption.
