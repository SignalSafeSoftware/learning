#!/usr/bin/env python3
"""Read the declared ecosystem inventory without scanning or publishing packages."""

from __future__ import annotations

import argparse
import datetime
import json
import os
import re
import sys
from pathlib import Path
from typing import Any, Protocol

from verify_sonar import (
    METRICS,
    SCA_ENDPOINT,
    Client,
    VerificationError,
    dependency_failures,
    public_reader,
)


class Reader(Protocol):
    def read(self, endpoint: str, query: dict[str, str]) -> dict[str, Any]: ...
    def pages(
        self, endpoint: str, field: str, query: dict[str, str]
    ) -> list[dict[str, Any]]: ...


def timestamp() -> str:
    return datetime.datetime.now(datetime.UTC).isoformat()


def unique_mapping(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    result: dict[str, Any] = {}
    for key, value in pairs:
        if key in result:
            raise VerificationError("Duplicate JSON key")
        result[key] = value
    return result


def project_row(value: Any) -> dict[str, str]:
    fields = ("projectKey", "repository", "defaultBranch")
    if not isinstance(value, dict) or not all(
        isinstance(value.get(key), str) and value[key] for key in fields
    ):
        raise VerificationError("Incomplete repository/project/default-branch mapping")
    if not value["repository"].startswith("SignalSafeSoftware/") or not re.fullmatch(
        r"[A-Za-z][A-Za-z0-9_-]*", value["projectKey"]
    ):
        raise VerificationError("Invalid repository/project mapping")
    return {key: value[key] for key in fields}


def read_manifest(
    path: Path,
) -> tuple[dict[str, dict[str, str]], list[dict[str, Any]]]:
    manifest = json.loads(path.read_text(), object_pairs_hook=unique_mapping)
    if (
        not isinstance(manifest, dict)
        or not isinstance(manifest.get("included"), list)
        or not isinstance(manifest.get("excluded"), list)
    ):
        raise VerificationError("Expected explicit included and excluded project lists")
    projects: dict[str, dict[str, str]] = {}
    for row in manifest["included"]:
        entry = project_row(row)
        if entry["projectKey"] in projects:
            raise VerificationError("Duplicate repository mapping")
        projects[entry["projectKey"]] = entry
    excluded = manifest["excluded"]
    if not all(
        isinstance(row, dict)
        and isinstance(row.get("repository"), str)
        and isinstance(row.get("reason"), str)
        for row in excluded
    ):
        raise VerificationError("Excluded repositories require an explicit reason")
    for row in excluded:
        key = row.get("projectKey")
        if key is not None and (
            not isinstance(key, str) or not re.fullmatch(r"[A-Za-z][A-Za-z0-9_-]*", key)
        ):
            raise VerificationError(
                "Excluded project keys must be safe identifiers or explicitly absent"
            )
    excluded_keys = {row.get("projectKey") for row in excluded}
    if not projects or set(projects) & excluded_keys:
        raise VerificationError("Project scope is empty or overlaps exclusions")
    return projects, excluded


def requested_pull_requests(
    raw: str, projects: dict[str, dict[str, str]]
) -> dict[str, list[int]]:
    if len(raw) > 16384:
        raise VerificationError("Pull-request input exceeds the size limit")
    mapping = json.loads(raw, object_pairs_hook=unique_mapping)
    if not isinstance(mapping, dict) or not set(mapping).issubset(projects):
        raise VerificationError("Expected a mapping of declared project keys")
    requested = {}
    for project, value in mapping.items():
        numbers = value if isinstance(value, list) else [value]
        if not 1 <= len(numbers) <= 5 or any(
            type(number) is not int or not 1 <= number <= 2147483647
            for number in numbers
        ):
            raise VerificationError("Expected one to five bounded positive PR integers")
        if len(numbers) != len(set(numbers)):
            raise VerificationError("Duplicate pull request")
        requested[project] = sorted(numbers)
    if sum(map(len, requested.values())) > 50:
        raise VerificationError("Expected at most fifty pull requests")
    return requested


def scope_record(
    client: Reader, project: str, default_branch: str, pull_request: int | None
) -> tuple[dict[str, Any], dict[str, str]]:
    is_pr = pull_request is not None
    endpoint, field = (
        ("project_pull_requests/list", "pullRequests")
        if is_pr
        else ("project_branches/list", "branches")
    )
    data = client.read(endpoint, {"project": project})
    rows = data.get(field)
    if not isinstance(rows, list) or not all(isinstance(row, dict) for row in rows):
        raise VerificationError("Incomplete provider scope inventory")
    selected = (
        [row for row in rows if row.get("key") == str(pull_request)]
        if is_pr
        else [row for row in rows if row.get("isMain") is True]
    )
    if len(selected) != 1:
        raise VerificationError("Provider scope is not uniquely identified")
    entry = selected[0]
    revision = entry.get("commit")
    if (
        not isinstance(revision, dict)
        or not re.fullmatch(r"[0-9a-f]{40}", str(revision.get("sha", "")))
        or not entry.get("analysisDate")
    ):
        raise VerificationError("Provider analysis identity is unavailable")
    if not is_pr and entry.get("name") != default_branch:
        raise VerificationError(
            "Provider main branch differs from declared Git default"
        )
    filters = (
        {"pullRequest": str(pull_request)} if is_pr else {"branch": default_branch}
    )
    return entry, filters


def fetch_fields(
    client: Reader,
    project: str,
    filters: dict[str, str],
    result: dict[str, Any],
    failures: list[dict[str, Any]],
) -> None:
    for endpoint, field, parameters in (
        (
            "issues/search",
            "issues",
            {
                "componentKeys": project,
                "organization": "signalsafesoftware",
                "issueStatuses": "OPEN,CONFIRMED,ACCEPTED",
            },
        ),
        (
            "hotspots/search",
            "hotspots",
            {"projectKey": project, "organization": "signalsafesoftware"},
        ),
    ):
        try:
            result[field] = client.pages(endpoint, field, {**parameters, **filters})
        except VerificationError:
            result[field + "Error"] = {
                "state": "unknown",
                "endpoint": endpoint,
            }
            failures.append({"project": project, "field": field, "state": "unknown"})
    try:
        gate = client.read(
            "qualitygates/project_status", {"projectKey": project, **filters}
        )
        status = gate.get("projectStatus")
        if not isinstance(status, dict) or status.get("status") not in {
            "OK",
            "WARN",
            "ERROR",
            "NONE",
        }:
            raise VerificationError("Invalid gate inventory")
        result["qualityGate"] = gate
    except VerificationError:
        result["qualityGateError"] = {"state": "unknown"}
        failures.append(
            {"project": project, "field": "qualityGate", "state": "unknown"}
        )
    try:
        measures = client.read(
            "measures/component",
            {
                "component": project,
                "metricKeys": ",".join(METRICS),
                **filters,
            },
        )
        component = measures.get("component")
        if not isinstance(component, dict) or not isinstance(
            component.get("measures"), list
        ):
            raise VerificationError("Invalid measure inventory")
        result["measures"] = measures
    except VerificationError:
        result["measuresError"] = {"state": "unknown"}
        failures.append({"project": project, "field": "measures", "state": "unknown"})


def collect(
    client: Reader,
    project: str,
    mapping: dict[str, str],
    visible: set[str],
    pull_request: int | None,
    failures: list[dict[str, Any]],
    risk_reader: Reader | None = None,
) -> dict[str, Any]:
    result: dict[str, Any] = {
        "project": project,
        "repository": mapping["repository"],
        "declaredDefaultBranch": mapping["defaultBranch"],
        "pullRequest": pull_request,
        "scope": "default-branch" if pull_request is None else "pull-request",
        "queriedAt": timestamp(),
        "issues": None,
        "hotspots": None,
        "qualityGate": None,
        "measures": None,
        "dependencyRisks": None,
        "analyzedRevision": None,
        "branch": None,
    }
    if project not in visible:
        result["inventoryError"] = {"state": "unknown"}
        failures.append({"project": project, "field": "inventory", "state": "unknown"})
        return result
    try:
        entry, filters = scope_record(
            client, project, mapping["defaultBranch"], pull_request
        )
    except VerificationError:
        result["scopeError"] = {"state": "unknown"}
        failures.append({"project": project, "field": "scope", "state": "unknown"})
        return result
    result["analyzedRevision"] = entry["commit"]["sha"]
    result["analyzedRevisionState"] = "provider-reported"
    result["analyzedRevisionSource"] = (
        "project_pull_requests/list.commit.sha"
        if pull_request
        else "project_branches/list.commit.sha"
    )
    result["branch"] = filters.get("branch")
    result["scopeMetadata"] = entry
    if pull_request is None:
        result["branchResolution"] = {
            "state": "provider-reported",
            "source": "project_branches/list.branches.isMain",
            "selectedBranch": entry,
            "githubDefaultBranchMatch": "manifest-name-only; live Git revision comparison remains required",
        }
    fetch_fields(client, project, filters, result, failures)
    fetch_dependencies(
        client if risk_reader is None else risk_reader,
        project,
        filters,
        result,
        failures,
    )
    return result


def fetch_dependencies(
    client: Reader,
    project: str,
    filters: dict[str, str],
    result: dict[str, Any],
    failures: list[dict[str, Any]],
) -> None:
    scope = {
        "pullRequestKey" if "pullRequest" in filters else "branchKey": next(
            iter(filters.values())
        )
    }
    try:
        risks = client.pages(
            SCA_ENDPOINT, "issuesReleases", {"projectKey": project, **scope}
        )
        result["dependencyRiskFailures"] = dependency_failures(risks)
        result["dependencyRisks"] = risks
    except VerificationError:
        result["dependencyRisksError"] = {
            "state": "unknown",
            "endpoint": SCA_ENDPOINT,
        }
        failures.append(
            {
                "project": project,
                "field": "dependencyRisks",
                "state": "unknown",
            }
        )


def inventory(
    client: Reader,
    projects: dict[str, dict[str, str]],
    excluded: list[dict[str, Any]],
    requested: dict[str, list[int]],
    output: Path,
) -> list[dict[str, Any]]:
    failures: list[dict[str, Any]] = []
    provider: dict[str, Any]
    excluded_keys = {row.get("projectKey") for row in excluded}
    try:
        available = client.pages(
            "projects/search",
            "components",
            {"organization": "signalsafesoftware"},
        )
        keys = {row["key"] for row in available}
        unknown = sorted(keys - set(projects) - excluded_keys)
        missing = sorted(set(projects) - keys)
        provider = {
            "state": "available",
            "components": available,
            "requestedProjectKeys": sorted(projects),
            "unmatchedProjectKeys": unknown,
            "missingProjectKeys": missing,
        }
        if unknown or missing:
            failures.append(
                {
                    "field": "scope-reconciliation",
                    "state": "unknown",
                    "unmatchedProjectKeys": unknown,
                    "missingProjectKeys": missing,
                }
            )
    except VerificationError:
        keys = set()
        provider = {
            "state": "unknown",
            "components": None,
            "requestedProjectKeys": sorted(projects),
        }
        failures.append({"field": "project-inventory", "state": "unknown"})
    (output / "project-inventory.json").write_text(
        json.dumps(provider, indent=2) + "\n"
    )
    (output / "scope-gaps.json").write_text(json.dumps(excluded, indent=2) + "\n")
    for project, mapping in projects.items():
        # Only the shared verifier's proven public project identity permits an
        # anonymous reader. Private projects retain the existing credential.
        provider_client = public_reader(project) or client
        for pr in [None, *requested.get(project, [])]:
            result = collect(
                provider_client,
                project,
                mapping,
                keys,
                pr,
                failures,
                risk_reader=client,
            )
            suffix = "" if pr is None else "-pr-" + str(pr)
            (output / (project + suffix + ".json")).write_text(
                json.dumps(result, indent=2) + "\n"
            )
            print(
                project + suffix,
                {
                    field: len(result[field])
                    if isinstance(result[field], list)
                    else "unknown"
                    for field in ("issues", "hotspots", "dependencyRisks")
                },
            )
    (output / "errors.json").write_text(json.dumps(failures, indent=2) + "\n")
    return failures


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pull-requests", default="{}")
    args = parser.parse_args()
    try:
        projects, excluded = read_manifest(Path("sonar-projects.json"))
        requested = requested_pull_requests(args.pull_requests, projects)
        token = os.environ.get("SONAR_TOKEN")
        if not token:
            raise VerificationError("Sonar inventory credential is unavailable")
    except (OSError, ValueError):
        print(
            "Invalid audit input or unavailable credential; no Sonar requests were made"
        )
        return 1
    output = Path("sonar-findings")
    output.mkdir(parents=True, exist_ok=True)
    return int(bool(inventory(Client(token), projects, excluded, requested, output)))


if __name__ == "__main__":
    sys.exit(main())
