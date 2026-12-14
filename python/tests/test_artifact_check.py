"""Exercise actual archives and failed artifact boundaries."""

import io
import runpy
import shutil
import subprocess
import tarfile
import tomllib
import zipfile
from pathlib import Path

import pytest
from check_python_artifact import check_python_artifact

SOURCE_ROOT = Path(__file__).resolve().parents[2]


def artifact_project(tmp_path: Path, *, invalid: str = "") -> tuple[Path, Path, Path]:
    """Build wheel/sdist fixtures from owned source without network access."""
    root = tmp_path / "project"
    source = root / "python/src/learning_core"
    shutil.copytree(
        SOURCE_ROOT / "python/src/learning_core",
        source,
        ignore=shutil.ignore_patterns("__pycache__"),
    )
    shutil.copyfile(SOURCE_ROOT / "python/pyproject.toml", root / "python/pyproject.toml")
    project = tomllib.loads((root / "python/pyproject.toml").read_text())["project"]
    distribution = project["name"].replace("-", "_")
    version = project["version"]
    output = root / "python/dist"
    output.mkdir()
    wheel = output / f"{distribution}-{version}-py3-none-any.whl"
    with zipfile.ZipFile(wheel, "w") as archive:
        for path in source.rglob("*"):
            if path.is_file():
                name = path.relative_to(source.parent).as_posix()
                if invalid == "typing" and path.name == "py.typed":
                    continue
                data = path.read_bytes()
                if invalid == "bytes" and path.name == "__init__.py":
                    data += b"\n# unexpected output\n"
                archive.writestr(name, data)
        metadata = (
            "Requires-Dist: signalsafe-platform-core\n" if invalid == "host" else ""
        )
        archive.writestr(f"{distribution}-{version}.dist-info/METADATA", metadata)
        if invalid == "stale":
            archive.writestr("learning_core/stale.py", "")
        if invalid == "foreign":
            archive.writestr("dist/index.js", "")
    sdist = output / f"{distribution}-{version}.tar.gz"
    with tarfile.open(sdist, "w:gz") as archive:
        name = "README.md" if invalid == "docs" else "docs/README.md"
        info = tarfile.TarInfo(f"{distribution}-{version}/{name}")
        data = b"Owned package documentation\n"
        info.size = len(data)
        archive.addfile(info, io.BytesIO(data))
    return root, wheel, sdist


def test_checks_installed_artifact_commands_and_cleans_temporary_environment(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    root, wheel, _ = artifact_project(tmp_path)
    calls: list[tuple[list[str], str | None]] = []

    def run(
        arguments: list[str], *, check: bool, cwd: str | None = None
    ) -> subprocess.CompletedProcess[str]:
        assert check
        calls.append((arguments, cwd))
        return subprocess.CompletedProcess(arguments, 0, stdout="")

    monkeypatch.setattr(subprocess, "run", run)
    check_python_artifact(root)
    assert len(calls) == 5
    assert calls[0][0][:2] == ["uv", "venv"]
    assert calls[1][0][-1] == str(wheel)
    assert calls[2][0][:3] == ["uv", "pip", "check"]
    assert calls[3][0][:6] == [
        "uv",
        "tool",
        "run",
        "--no-build",
        "--from",
        "pip-audit==2.10.1",
    ]
    assert calls[3][0][-2] == "--path"
    assert calls[3][0][-1].endswith("/site-packages")
    assert calls[4][0][1:3] == ["-I", "-c"]
    compile(calls[4][0][3], "<installed-artifact-check>", "exec")
    environment_parent = calls[4][1]
    assert environment_parent is not None
    assert not Path(environment_parent).exists()


def test_failed_consumer_advisory_audit_cannot_qualify_artifact(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    root, _, _ = artifact_project(tmp_path)
    calls: list[list[str]] = []

    def run(arguments: list[str], **_kwargs: object) -> None:
        calls.append(arguments)
        if "pip-audit" in arguments:
            raise subprocess.CalledProcessError(1, arguments)

    monkeypatch.setattr(subprocess, "run", run)
    with pytest.raises(subprocess.CalledProcessError):
        check_python_artifact(root)
    assert len(calls) == 4
    assert not Path(calls[0][-1]).parent.exists()


@pytest.mark.parametrize(
    "invalid", ["typing", "bytes", "host", "stale", "foreign", "docs"]
)
def test_refuses_artifacts_that_differ_from_owned_source(
    tmp_path: Path, invalid: str
) -> None:
    root, _, _ = artifact_project(tmp_path, invalid=invalid)
    with pytest.raises(AssertionError):
        check_python_artifact(root)


def test_script_entrypoint_uses_current_project_archives(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    _, wheel, sdist = artifact_project(tmp_path)
    original_zip = zipfile.ZipFile
    original_tar = tarfile.open
    monkeypatch.setattr(zipfile, "ZipFile", lambda _: original_zip(wheel))
    monkeypatch.setattr(tarfile, "open", lambda _: original_tar(sdist))
    monkeypatch.setattr(subprocess, "run", lambda *_args, **_kwargs: None)
    runpy.run_path(
        str(SOURCE_ROOT / "scripts/check_python_artifact.py"), run_name="__main__"
    )
