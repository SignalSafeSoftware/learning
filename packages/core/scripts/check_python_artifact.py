"""Check isolated installed Python artifacts without host imports."""

import hashlib
import json
import subprocess
import sys
import tarfile
import tempfile
import tomllib
import zipfile
from email.parser import BytesParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EXPECTED_RUNTIME_FILE_COUNT = 75


def _check_metadata(data: bytes, name: str, version: str) -> None:
    """Bind a distribution's unique metadata identity to its owning manifest."""
    metadata = BytesParser().parsebytes(data)
    assert metadata.get_all("Name") == [name], "Distribution project name differs"
    assert metadata.get_all("Version") == [version], "Distribution version differs"


def check_python_artifact(root: Path = ROOT) -> None:
    """Verify complete wheel contents and installed package boundaries."""
    project = tomllib.loads((root / "python/pyproject.toml").read_text())["project"]
    version = project["version"]
    distribution = project["name"].replace("-", "_")
    source_root = root / "python/src"
    output = root / "python/dist"
    wheel = output / f"{distribution}-{version}-py3-none-any.whl"
    sdist = output / f"{distribution}-{version}.tar.gz"
    entries = tuple(output.iterdir())
    assert all(path.is_file() and not path.is_symlink() for path in entries), (
        "Distribution directory contains a non-regular file"
    )
    assert set(entries) == {wheel, sdist}, "Expected only the owning wheel and sdist"
    with zipfile.ZipFile(wheel) as package:
        assert "learning_core/py.typed" in package.namelist()
        module = "learning_core"
        shipped = {
            name
            for name in package.namelist()
            if name.startswith(module + "/") and name.endswith(".py")
        }
        expected = {
            str(path.relative_to(source_root))
            for path in (source_root / module).rglob("*.py")
        }
        assert shipped == expected, "Wheel contains stale or missing Python modules"
        shipped_runtime = {
            name for name in package.namelist() if name.startswith(module + "/")
        }
        expected_runtime = {
            str(path.relative_to(source_root))
            for path in (source_root / module).rglob("*")
            if path.is_file()
            and (path.suffix in {".py", ".json"} or path.name == "py.typed")
        }
        assert shipped_runtime == expected_runtime, (
            "Wheel runtime/resources differ from source"
        )
        assert len(shipped_runtime) == EXPECTED_RUNTIME_FILE_COUNT
        runtime_hashes = {}
        for name in shipped_runtime:
            data = package.read(name)
            assert data == (source_root / name).read_bytes(), name
            runtime_hashes[name] = hashlib.sha256(data).hexdigest()

        metadata_name = f"{distribution}-{version}.dist-info/METADATA"
        _check_metadata(package.read(metadata_name), project["name"], version)
        assert "signalsafe-platform-core" not in package.read(metadata_name).decode()
        assert not any(
            name.endswith((".js", ".ts", ".tsx")) for name in package.namelist()
        )
    with tarfile.open(sdist) as package:
        metadata_name = f"{distribution}-{version}/PKG-INFO"
        assert metadata_name in package.getnames(), "Source metadata is missing"
        metadata_member = package.getmember(metadata_name)
        assert metadata_member.isfile(), "Source metadata must be a regular file"
        metadata = package.extractfile(metadata_member)
        assert metadata is not None
        _check_metadata(metadata.read(), project["name"], version)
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
                str(wheel),
            ],
            check=True,
        )
        subprocess.run(["uv", "pip", "check", "--python", str(python)], check=True)
        # The owning candidate is source-verified above, and may not exist on PyPI yet.
        # Freeze every actual installed external dependency; unknown registry versions
        # remain strict audit failures rather than being excluded with the candidate.
        frozen = subprocess.run(
            [
                "uv",
                "pip",
                "freeze",
                "--python",
                str(python),
                "--exclude",
                project["name"],
            ],
            check=True,
            capture_output=True,
            text=True,
        )
        external_requirements = frozen.stdout.strip()
        if not external_requirements:
            raise ValueError("Installed external dependency inventory is empty")
        requirements = Path(directory) / "external-requirements.txt"
        # Add distribution hashes without resolving a different dependency graph.
        pinned = Path(directory) / "external-pins.txt"
        pinned.write_text(external_requirements + "\n", encoding="utf-8")
        subprocess.run(
            [
                "uv",
                "pip",
                "compile",
                "--python",
                str(python),
                "--no-deps",
                "--no-build",
                "--generate-hashes",
                "--quiet",
                "--output-file",
                str(requirements),
                str(pinned),
            ],
            check=True,
        )
        subprocess.run(
            [
                "uv",
                "tool",
                "run",
                "--no-build",
                "--from",
                "pip-audit==2.10.1",
                "pip-audit",
                "--strict",
                "--progress-spinner",
                "off",
                "--require-hashes",
                "--disable-pip",
                "--requirement",
                str(requirements),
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
repositories = (
    CourseRepository(Course, session), CoursestepRepository(CourseStep, session),
    CourseAttemptRepository(CourseAttempt, session),
    CourseEnrollmentRepository(CourseEnrollment, session),
)
service = CourseLifecycleService(repositories[0])
assert all(repository.session is session for repository in repositories)
assert service.repository.session is session
assert len(LearnerBase.metadata.tables) == 12
for table in LearnerBase.metadata.tables.values():
    assert not {'company_id', 'tenant_id', 'organization_id'}.intersection(table.c.keys())
    for fk in table.foreign_keys:
        assert fk.column.table.metadata is LearnerBase.metadata
assert "scenario_version_id" in CourseStep.__table__.columns
assert "campaign_id" not in CourseStep.__table__.columns
from importlib.util import find_spec
assert all(
    find_spec(name) is None
    for name in ['platform_core', 'backend', 'phobos', 'vega']
)
assert all(not name.startswith('management_') for name in LearnerBase.metadata.tables)
from importlib import import_module, metadata
from pathlib import Path
import hashlib, json, pkgutil, sys
import learning_core
assert Path(learning_core.__file__).is_relative_to(Path(sys.prefix))
for item in pkgutil.walk_packages(learning_core.__path__, 'learning_core.'):
    import_module(item.name)
distribution = metadata.distribution('signalsafe-learning-core')
installed = {
    str(item): hashlib.sha256(distribution.locate_file(item).read_bytes()).hexdigest()
    for item in distribution.files
    if str(item).startswith('learning_core/') and '__pycache__' not in str(item)
}
assert installed == json.loads(sys.argv[1])
""",
                json.dumps(runtime_hashes),
            ],
            cwd=directory,
            check=True,
        )
        evidence = root / "coverage" / "installed-consumer-audit.json"
        evidence.parent.mkdir(parents=True, exist_ok=True)
        evidence.write_text(
            json.dumps(
                {
                    "owning_candidate": {
                        "name": project["name"],
                        "version": version,
                        "runtime_manifest_sha256": hashlib.sha256(
                            json.dumps(runtime_hashes, sort_keys=True).encode("utf-8")
                        ).hexdigest(),
                        "classification": "byte-verified owned source; not an external dependency",
                    },
                    "external_requirements": external_requirements.splitlines(),
                    "strict_external_advisory_audit": "passed",
                    "installed_import_probe": "passed",
                },
                indent=2,
            )
            + "\n",
            encoding="utf-8",
        )
    print(
        "Installed Python service/repository imports and distribution boundaries passed"
    )


if __name__ == "__main__":
    check_python_artifact()
