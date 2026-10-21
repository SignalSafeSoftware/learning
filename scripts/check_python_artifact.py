"""Check isolated installed Python artifacts without host imports."""

import subprocess
import sys
import tarfile
import tempfile
import tomllib
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PROJECT = tomllib.loads((ROOT / "python/pyproject.toml").read_text())["project"]
VERSION = PROJECT["version"]
DISTRIBUTION = PROJECT["name"].replace("-", "_")
wheel = ROOT / "python/dist" / f"{DISTRIBUTION}-{VERSION}-py3-none-any.whl"
with zipfile.ZipFile(wheel) as package:
    assert "learning_core/py.typed" in package.namelist()
    module = "learning_core"
    shipped = {
        name
        for name in package.namelist()
        if name.startswith(module + "/") and name.endswith(".py")
    }
    expected = {
        str(path.relative_to(ROOT / "python/src"))
        for path in (ROOT / "python/src" / module).rglob("*.py")
    }
    assert shipped == expected, "Wheel contains stale or missing Python modules"

    metadata_name = next(
        name for name in package.namelist() if name.endswith(".dist-info/METADATA")
    )
    assert "signalsafe-platform-core" not in package.read(metadata_name).decode()
    assert not any(name.endswith((".js", ".ts", ".tsx")) for name in package.namelist())
with tarfile.open(ROOT / "python/dist" / f"{DISTRIBUTION}-{VERSION}.tar.gz") as package:
    assert any("/docs/" in name for name in package.getnames())
with tempfile.TemporaryDirectory(prefix="learning-core-wheel-") as directory:
    env = Path(directory) / "venv"
    subprocess.run(["uv", "venv", "--python", sys.executable, str(env)], check=True)
    python = env / "bin/python"
    subprocess.run(
        [
            "uv",
            "pip",
            "install",
            "--python",
            str(python),
            "--find-links",
            str(ROOT / "python/vendor"),
            str(wheel),
        ],
        check=True,
    )
    subprocess.run(
        [
            str(python),
            "-I",
            "-c",
            """from learning_core.services.progress import CourseProgressService
from learning_core.services.progress import EnrollmentCompletionService
from learning_core.services.lifecycle import CourseLifecycleService
from learning_core.validation import validate_course_steps_order
from learning_core.repositories.courses import CourseRepository
from learning_core.repositories.lessons import LessonRepository
from learning_core.repositories.steps import CoursestepRepository
from learning_core.services.lessons import LessonService
from learning_core.services.base import LearningService
from sqlalchemy.orm import Session, configure_mappers
from learning_core.models.defaults import (
    Course, CourseAttempt, CourseStep, CourseEnrollment,
)
from learning_core.models.base import LearnerBase
from learning_core.repositories.courseattempt import CourseAttemptRepository
from learning_core.repositories.courseenrollment import CourseEnrollmentRepository
configure_mappers()
session = Session()
service = CourseLifecycleService(
    CourseRepository(Course, session), CoursestepRepository(CourseStep, session),
    CourseAttemptRepository(CourseAttempt, session),
    CourseEnrollmentRepository(CourseEnrollment, session),
)
assert service.repository.session is session
assert len(LearnerBase.metadata.tables) == 12
for table in LearnerBase.metadata.tables.values():
    assert not {'company_id', 'tenant_id', 'organization_id'}.intersection(table.c.keys())
    for fk in table.foreign_keys:
        assert fk.column.table.metadata is LearnerBase.metadata
assert "scenario_version_id" in CourseStep.__table__.columns
assert "campaign_id" not in CourseStep.__table__.columns
from importlib.util import find_spec
assert find_spec('platform_core') is None
assert all(not name.startswith('management_') for name in LearnerBase.metadata.tables)
""",
        ],
        cwd=directory,
        check=True,
    )
print("Installed Python service/repository imports and distribution boundaries passed")
