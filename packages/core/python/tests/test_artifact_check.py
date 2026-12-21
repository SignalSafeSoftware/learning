"""Exercise actual archives and failed artifact boundaries."""

import io
import json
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


def package_metadata(name: str, version: str, invalid: str) -> bytes:
    """Keep archive identities realistic and model distinct metadata failures."""
    fields = {"name": name, "version": version}
    field, value = {
        "name": ("name", "different-project"),
        "version": ("version", "9.9.9"),
    }.get(invalid, ("name", name))
    fields[field] = value
    value = (
        f"Metadata-Version: 2.4\nName: {fields['name']}\nVersion: {fields['version']}\n"
    )
    if invalid in {"duplicate-name", "duplicate-version"}:
        key = invalid.removeprefix("duplicate-")
        value += f"{key.capitalize()}: {fields[key]}\n"
    return value.encode()


def source_archive(
    sdist: Path, distribution: str, version: str, name: str, invalid: str
) -> None:
    """Build the source archive and its explicit metadata failure variants."""
    with tarfile.open(sdist, "w:gz") as archive:
        if invalid != "sdist-missing-metadata":
            metadata_info = tarfile.TarInfo(f"{distribution}-{version}/PKG-INFO")
            data = package_metadata(name, version, invalid.removeprefix("sdist-"))
            metadata_info.size = len(data)
            if invalid == "sdist-metadata-directory":
                metadata_info.type = tarfile.DIRTYPE
                metadata_info.size = 0
            archive.addfile(metadata_info, io.BytesIO(data))
        name = "README.md" if invalid == "docs" else "docs/README.md"
        info = tarfile.TarInfo(f"{distribution}-{version}/{name}")
        data = b"Owned package documentation\n"
        info.size = len(data)
        archive.addfile(info, io.BytesIO(data))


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
            package_metadata(project["name"], version, invalid.removeprefix("wheel-"))
            + (
                "Requires-Dist: signalsafe-platform-core\n" if invalid == "host" else ""
            ).encode()
        )
        archive.writestr(f"{distribution}-{version}.dist-info/METADATA", metadata)
        if invalid == "stale":
            archive.writestr("learning_core/stale.py", "")
        if invalid == "foreign":
            archive.writestr("dist/index.js", "")
    sdist = output / f"{distribution}-{version}.tar.gz"
    source_archive(sdist, distribution, version, project["name"], invalid)
    return root, wheel, sdist


def test_checks_installed_artifact_commands_and_cleans_temporary_environment(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    root, wheel, _ = artifact_project(tmp_path)
    calls: list[tuple[list[str], str | None]] = []

    def run(
        arguments: list[str],
        *,
        check: bool,
        cwd: str | None = None,
        capture_output: bool = False,
        text: bool = False,
    ) -> subprocess.CompletedProcess[str]:
        assert check
        calls.append((arguments, cwd))
        if "freeze" in arguments:
            assert capture_output
            assert text
        return subprocess.CompletedProcess(arguments, 0, stdout="pydantic==2.14.4\n")

    monkeypatch.setattr(subprocess, "run", run)
    check_python_artifact(root)
    assert len(calls) == 7
    assert calls[0][0][:2] == ["uv", "venv"]
    assert calls[1][0][-1] == str(wheel)
    assert calls[2][0][:3] == ["uv", "pip", "check"]
    assert calls[3][0][:3] == ["uv", "pip", "freeze"]
    assert calls[3][0][-2:] == ["--exclude", "signalsafe-learning-core"]
    assert calls[4][0][:3] == ["uv", "pip", "compile"]
    assert {"--generate-hashes", "--no-deps", "--no-build"} <= set(calls[4][0])
    assert calls[4][0][-2] == calls[5][0][-1]
    assert calls[5][0][:6] == [
        "uv",
        "tool",
        "run",
        "--no-build",
        "--from",
        "pip-audit==2.10.1",
    ]
    assert calls[5][0][-4:-1] == ["--require-hashes", "--disable-pip", "--requirement"]
    assert calls[6][0][1:3] == ["-I", "-c"]
    compile(calls[6][0][3], "<installed-artifact-check>", "exec")
    evidence = json.loads((root / "coverage/installed-consumer-audit.json").read_text())
    assert evidence["owning_candidate"]["name"] == "signalsafe-learning-core"
    assert (
        evidence["owning_candidate"]["version"]
        == tomllib.loads((root / "python/pyproject.toml").read_text())["project"][
            "version"
        ]
    )
    assert len(evidence["owning_candidate"]["runtime_manifest_sha256"]) == 64
    assert evidence["external_requirements"] == ["pydantic==2.14.4"]
    assert evidence["installed_import_probe"] == "passed"
    assert evidence["strict_external_advisory_audit"] == "passed"
    environment_parent = calls[6][1]
    assert environment_parent is not None
    assert not Path(environment_parent).exists()


def test_failed_consumer_advisory_audit_cannot_qualify_artifact(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    root, _, _ = artifact_project(tmp_path)
    calls: list[list[str]] = []

    def run(arguments: list[str], **_kwargs: object) -> subprocess.CompletedProcess[str]:
        calls.append(arguments)
        if "compile" in arguments:
            assert Path(arguments[-1]).read_text() == "missing-from-public-index==1.0\n"
            Path(arguments[-2]).write_text(
                "missing-from-public-index==1.0 --hash=sha256:" + "0" * 64
            )
        if "pip-audit" in arguments:
            assert "--hash=sha256:" in Path(arguments[-1]).read_text()
            raise subprocess.CalledProcessError(1, arguments)
        return subprocess.CompletedProcess(
            arguments, 0, stdout="missing-from-public-index==1.0\n"
        )

    monkeypatch.setattr(subprocess, "run", run)
    with pytest.raises(subprocess.CalledProcessError):
        check_python_artifact(root)
    assert len(calls) == 6
    assert not Path(calls[0][-1]).parent.exists()
    assert not (root / "coverage/installed-consumer-audit.json").exists()


@pytest.mark.parametrize(
    "invalid",
    [
        "typing",
        "bytes",
        "host",
        "stale",
        "foreign",
        "docs",
        "wheel-name",
        "wheel-version",
        "wheel-duplicate-name",
        "wheel-duplicate-version",
        "sdist-name",
        "sdist-version",
        "sdist-duplicate-name",
        "sdist-duplicate-version",
        "sdist-missing-metadata",
        "sdist-metadata-directory",
    ],
)
def test_refuses_artifacts_that_differ_from_owned_source(
    tmp_path: Path, invalid: str
) -> None:
    root, _, _ = artifact_project(tmp_path, invalid=invalid)
    with pytest.raises(AssertionError):
        check_python_artifact(root)


@pytest.mark.parametrize(
    "invalid", ["missing-wheel", "missing-sdist", "extra", "directory", "symlink"]
)
def test_refuses_incomplete_extra_or_non_regular_distribution_files(
    tmp_path: Path, invalid: str
) -> None:
    root, wheel, sdist = artifact_project(tmp_path)
    if invalid.startswith("missing"):
        (wheel if invalid == "missing-wheel" else sdist).unlink()
    elif invalid == "extra":
        (wheel.parent / "unexpected.whl").write_bytes(b"extra artifact")
    elif invalid == "directory":
        (wheel.parent / "nested").mkdir()
    else:
        saved = tmp_path / "outside.whl"
        wheel.rename(saved)
        wheel.symlink_to(saved)
    with pytest.raises(AssertionError):
        check_python_artifact(root)


def test_script_entrypoint_uses_current_project_archives(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    _, wheel, sdist = artifact_project(tmp_path)
    expected_output = SOURCE_ROOT / "python/dist"
    expected_files = {expected_output / wheel.name, expected_output / sdist.name}
    original_iterdir = Path.iterdir
    original_is_file = Path.is_file
    original_zip = zipfile.ZipFile
    original_tar = tarfile.open
    original_write = Path.write_text

    def write_text(
        path: Path,
        data: str,
        encoding: str | None = None,
        errors: str | None = None,
        newline: str | None = None,
    ) -> int:
        target = (
            tmp_path / "entrypoint-consumer-audit.json"
            if path == SOURCE_ROOT / "coverage/installed-consumer-audit.json"
            else path
        )
        return original_write(
            target, data, encoding=encoding, errors=errors, newline=newline
        )

    monkeypatch.setattr(Path, "write_text", write_text)
    monkeypatch.setattr(
        Path,
        "iterdir",
        lambda self: (
            iter(expected_files) if self == expected_output else original_iterdir(self)
        ),
    )
    monkeypatch.setattr(
        Path,
        "is_file",
        lambda self: True if self in expected_files else original_is_file(self),
    )
    monkeypatch.setattr(zipfile, "ZipFile", lambda _: original_zip(wheel))
    monkeypatch.setattr(tarfile, "open", lambda _: original_tar(sdist))
    monkeypatch.setattr(
        subprocess,
        "run",
        lambda *_args, **_kwargs: subprocess.CompletedProcess(
            [], 0, stdout="pydantic==2.14.4\n"
        ),
    )
    runpy.run_path(
        str(SOURCE_ROOT / "scripts/check_python_artifact.py"), run_name="__main__"
    )
    assert "Installed Python service/repository imports" in capsys.readouterr().out


def test_empty_external_consumer_inventory_fails_closed(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    root, _, _ = artifact_project(tmp_path)
    calls: list[list[str]] = []

    def run(arguments: list[str], **_kwargs: object) -> subprocess.CompletedProcess[str]:
        calls.append(arguments)
        return subprocess.CompletedProcess(arguments, 0, stdout="")

    monkeypatch.setattr(subprocess, "run", run)
    with pytest.raises(ValueError, match="external dependency inventory is empty"):
        check_python_artifact(root)
    assert len(calls) == 4
    assert not Path(calls[0][-1]).parent.exists()
    assert not (root / "coverage/installed-consumer-audit.json").exists()
