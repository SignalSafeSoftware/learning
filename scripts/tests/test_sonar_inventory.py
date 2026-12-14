from __future__ import annotations

import contextlib
import io
import json
import os
import runpy
import tempfile
import unittest
from pathlib import Path
from typing import Any
from unittest.mock import patch

import read_sonar_inventory as reader
from verify_sonar import SCA_ENDPOINT, VerificationError

REVISION = "a" * 40
PROJECT = "project"
MAPPING = {
    "repository": "SignalSafeSoftware/example",
    "projectKey": PROJECT,
    "defaultBranch": "main",
}
EXCLUDED = [
    {
        "repository": "SignalSafeSoftware/excluded",
        "projectKey": "excluded",
        "reason": "Explicit user exclusion",
    }
]
ENTRY = {
    "name": "main",
    "isMain": True,
    "commit": {"sha": REVISION},
    "analysisDate": "2026-12-14T00:00:00Z",
}


class FixtureClient:
    def __init__(self) -> None:
        self.calls: list[tuple[str, dict[str, str]]] = []
        self.fail: set[str] = set()
        self.available = [{"key": PROJECT}, {"key": "excluded"}]
        self.branches: Any = [ENTRY]
        self.prs = [{**ENTRY, "key": "5"}]
        self.gate = {"projectStatus": {"status": "OK", "conditions": []}}
        self.measures = {
            "component": {"measures": [{"metric": "coverage", "value": "100"}]}
        }

    def read(self, endpoint: str, query: dict[str, str]) -> dict[str, Any]:
        self.calls.append((endpoint, query))
        if endpoint in self.fail:
            raise VerificationError("Fixture access unavailable")
        return {
            "project_branches/list": {"branches": self.branches},
            "project_pull_requests/list": {"pullRequests": self.prs},
            "qualitygates/project_status": self.gate,
            "measures/component": self.measures,
        }[endpoint]

    def pages(
        self, endpoint: str, field: str, query: dict[str, str]
    ) -> list[dict[str, Any]]:
        self.calls.append((endpoint, query))
        if endpoint in self.fail:
            raise VerificationError("Fixture access unavailable")
        return self.available if endpoint == "projects/search" else []


class InventoryTests(unittest.TestCase):
    def setUp(self) -> None:
        self.public = patch.object(reader, "public_reader", return_value=None).start()
        self.addCleanup(patch.stopall)

    def manifest(self, directory: str, value: Any) -> Path:
        path = Path(directory) / "sonar-projects.json"
        path.write_text(json.dumps(value))
        return path

    def test_manifest_requires_complete_unique_nonoverlapping_ownership(
        self,
    ) -> None:
        valid = {"included": [MAPPING], "excluded": EXCLUDED}
        invalid = [
            [],
            {},
            {"included": [], "excluded": []},
            {"included": [None], "excluded": []},
            {"included": [{"projectKey": PROJECT}], "excluded": []},
            {
                "included": [{**MAPPING, "repository": "Other/repo"}],
                "excluded": [],
            },
            {
                "included": [{**MAPPING, "projectKey": "../escape"}],
                "excluded": [],
            },
            {"included": [MAPPING, MAPPING], "excluded": []},
            {"included": [MAPPING], "excluded": [None]},
            {
                "included": [MAPPING],
                "excluded": [{**EXCLUDED[0], "projectKey": []}],
            },
            {
                "included": [MAPPING],
                "excluded": [{**EXCLUDED[0], "projectKey": "../escape"}],
            },
            {
                "included": [MAPPING],
                "excluded": [{**EXCLUDED[0], "projectKey": PROJECT}],
            },
        ]
        with tempfile.TemporaryDirectory() as directory:
            projects, excluded = reader.read_manifest(self.manifest(directory, valid))
            self.assertEqual(projects, {PROJECT: MAPPING})
            self.assertEqual(excluded, EXCLUDED)
            _, ui = reader.read_manifest(
                self.manifest(
                    directory,
                    {
                        "included": [MAPPING],
                        "excluded": [{**EXCLUDED[0], "projectKey": None}],
                    },
                )
            )
            self.assertIsNone(ui[0]["projectKey"])
            for value in invalid:
                path = self.manifest(directory, value)
                with (
                    self.subTest(value=value),
                    self.assertRaises(VerificationError),
                ):
                    reader.read_manifest(path)
            path = Path(directory) / "duplicate.json"
            path.write_text('{"included":[],"included":[],"excluded":[]}')
            with self.assertRaises(VerificationError):
                reader.read_manifest(path)

    def test_pr_input_is_bounded_validated_before_any_remote_operation(
        self,
    ) -> None:
        projects = {PROJECT: MAPPING}
        self.assertEqual(
            reader.requested_pull_requests('{"project":[6,5]}', projects),
            {PROJECT: [5, 6]},
        )
        self.assertEqual(
            reader.requested_pull_requests('{"project":5}', projects),
            {PROJECT: [5]},
        )
        self.assertEqual(reader.requested_pull_requests("{}", projects), {})
        invalid = [
            "x" * 16385,
            "[]",
            '{"unknown":5}',
            '{"project":[]}',
            '{"project":[1,1]}',
            '{"project":[1,2,3,4,5,6]}',
            '{"project":true}',
            '{"project":0}',
            '{"project":2147483648}',
            '{"project":"5"}',
            '{"project":1,"project":2}',
        ]
        for value in invalid:
            with (
                self.subTest(value=value[:40]),
                self.assertRaises((ValueError, VerificationError)),
            ):
                reader.requested_pull_requests(value, projects)
        many = {f"project{i}": MAPPING for i in range(11)}
        with self.assertRaises(VerificationError):
            reader.requested_pull_requests(
                json.dumps({key: [1, 2, 3, 4, 5] for key in many}), many
            )

    def test_scope_is_provider_reported_and_never_falls_back_to_an_implicit_branch(
        self,
    ) -> None:
        client = FixtureClient()
        self.assertEqual(
            reader.scope_record(client, PROJECT, "main", None),
            (ENTRY, {"branch": "main"}),
        )
        self.assertEqual(
            reader.scope_record(client, PROJECT, "main", 5)[1],
            {"pullRequest": "5"},
        )
        for branches in (
            None,
            [None],
            [],
            [ENTRY, ENTRY],
            [{**ENTRY, "commit": None}],
            [{**ENTRY, "commit": {"sha": "short"}}],
            [{**ENTRY, "analysisDate": ""}],
            [{**ENTRY, "name": "wrong"}],
        ):
            client.branches = branches
            with (
                self.subTest(branches=branches),
                self.assertRaises(VerificationError),
            ):
                reader.scope_record(client, PROJECT, "main", None)

    def test_collection_keeps_accepted_issue_scope_separate_and_all_unknowns_explicit(
        self,
    ) -> None:
        client = FixtureClient()
        failures: list[dict[str, Any]] = []
        result = reader.collect(client, PROJECT, MAPPING, {PROJECT}, None, failures)
        self.assertEqual(result["analyzedRevision"], REVISION)
        self.assertEqual(result["issues"], [])
        self.assertEqual(result["branchResolution"]["selectedBranch"], ENTRY)
        issue_request = next(
            query for endpoint, query in client.calls if endpoint == "issues/search"
        )
        self.assertEqual(issue_request["issueStatuses"], "OPEN,CONFIRMED,ACCEPTED")
        self.assertEqual(issue_request["organization"], "signalsafesoftware")
        self.assertEqual(failures, [])
        measure_request = next(
            query
            for endpoint, query in client.calls
            if endpoint == "measures/component"
        )
        self.assertEqual(measure_request["component"], PROJECT)
        self.assertEqual(measure_request["branch"], "main")
        self.assertNotIn("qualifiers", measure_request)
        self.assertNotIn("ps", measure_request)
        pr = reader.collect(client, PROJECT, MAPPING, {PROJECT}, 5, [])
        self.assertEqual(pr["scope"], "pull-request")
        self.assertEqual(pr["pullRequest"], 5)
        self.assertEqual(
            pr["analyzedRevisionSource"],
            "project_pull_requests/list.commit.sha",
        )
        absent = reader.collect(client, PROJECT, MAPPING, set(), None, failures)
        self.assertIsNone(absent["issues"])
        self.assertEqual(absent["inventoryError"]["state"], "unknown")
        client.fail = {"project_branches/list"}
        invalid = reader.collect(client, PROJECT, MAPPING, {PROJECT}, None, failures)
        self.assertIsNone(invalid["issues"])
        self.assertEqual(invalid["scopeError"]["state"], "unknown")

    def test_unavailable_code_hotspots_gate_and_metrics_do_not_become_empty_inventories(
        self,
    ) -> None:
        client = FixtureClient()
        client.fail = {
            "issues/search",
            "hotspots/search",
            "qualitygates/project_status",
            "measures/component",
            SCA_ENDPOINT,
        }
        failures: list[dict[str, Any]] = []
        result = reader.collect(client, PROJECT, MAPPING, {PROJECT}, None, failures)
        self.assertIsNone(result["issues"])
        self.assertIsNone(result["hotspots"])
        self.assertIsNone(result["qualityGate"])
        self.assertIsNone(result["measures"])
        self.assertIsNone(result["dependencyRisks"])
        self.assertEqual(
            {f["field"] for f in failures},
            {
                "issues",
                "hotspots",
                "qualityGate",
                "measures",
                "dependencyRisks",
            },
        )
        client.fail = set()
        client.gate = {}
        client.measures = {}
        failures = []
        reader.collect(client, PROJECT, MAPPING, {PROJECT}, None, failures)
        self.assertEqual({f["field"] for f in failures}, {"qualityGate", "measures"})

    def test_reconciliation_reports_new_provider_projects_missing_repositories_and_preserves_exclusions(
        self,
    ) -> None:
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory)
            client = FixtureClient()
            self.assertEqual(
                reader.inventory(
                    client,
                    {PROJECT: MAPPING},
                    EXCLUDED,
                    {PROJECT: [5]},
                    output,
                ),
                [],
            )
            self.assertTrue((output / "project-pr-5.json").is_file())
            self.assertEqual(
                json.loads((output / "scope-gaps.json").read_text()), EXCLUDED
            )
            self.assertFalse(
                any(
                    query.get("project") == "excluded"
                    or query.get("projectKey") == "excluded"
                    for _, query in client.calls
                )
            )
            client.available = [{"key": "new-project"}, {"key": "excluded"}]
            failures = reader.inventory(
                client, {PROJECT: MAPPING}, EXCLUDED, {}, output
            )
            self.assertEqual(failures[0]["unmatchedProjectKeys"], ["new-project"])
            self.assertEqual(failures[0]["missingProjectKeys"], [PROJECT])
            client.fail = {"projects/search"}
            reader.inventory(client, {PROJECT: MAPPING}, EXCLUDED, {}, output)
            self.assertEqual(
                json.loads((output / "project-inventory.json").read_text())["state"],
                "unknown",
            )

    def test_only_verified_public_project_identity_selects_anonymous_reads(
        self,
    ) -> None:
        with tempfile.TemporaryDirectory() as directory:
            private = FixtureClient()
            public = FixtureClient()
            self.public.return_value = public
            failures = reader.inventory(
                private, {PROJECT: MAPPING}, EXCLUDED, {}, Path(directory)
            )
            self.assertEqual(failures, [])
            self.public.assert_called_once_with(PROJECT)
            self.assertEqual(
                private.calls,
                [
                    (
                        "projects/search",
                        {"organization": "signalsafesoftware"},
                    ),
                    (
                        SCA_ENDPOINT,
                        {"projectKey": PROJECT, "branchKey": "main"},
                    ),
                ],
            )
            self.assertIn(
                "measures/component",
                [endpoint for endpoint, _ in public.calls],
            )
            self.assertNotIn(SCA_ENDPOINT, [endpoint for endpoint, _ in public.calls])
            self.public.return_value = None
            public.calls.clear()
            private.calls.clear()
            failures = reader.inventory(
                private, {PROJECT: MAPPING}, EXCLUDED, {}, Path(directory)
            )
            self.assertEqual(failures, [])
            self.assertEqual(public.calls, [])
            self.assertIn(
                "measures/component",
                [endpoint for endpoint, _ in private.calls],
            )

    def test_detailed_accepted_risks_are_preserved_and_unknown_statuses_fail(
        self,
    ) -> None:
        client = FixtureClient()
        risk = {"key": "risk-1", "status": "ACCEPT"}
        result: dict[str, Any] = {}
        failures: list[dict[str, Any]] = []
        with patch.object(client, "pages", return_value=[risk]) as pages:
            reader.fetch_dependencies(
                client, PROJECT, {"pullRequest": "5"}, result, failures
            )
        self.assertEqual(result["dependencyRisks"], [risk])
        self.assertEqual(
            result["dependencyRiskFailures"],
            ["1 Open/Confirmed/Accepted dependency risks"],
        )
        self.assertEqual(
            pages.call_args.args,
            (
                SCA_ENDPOINT,
                "issuesReleases",
                {"projectKey": PROJECT, "pullRequestKey": "5"},
            ),
        )
        self.assertEqual(failures, [])
        with patch.object(client, "pages", return_value=[{"status": "UNKNOWN"}]):
            reader.fetch_dependencies(
                client, PROJECT, {"branch": "main"}, result, failures
            )
        self.assertEqual(
            failures,
            [
                {
                    "project": PROJECT,
                    "field": "dependencyRisks",
                    "state": "unknown",
                }
            ],
        )

    def test_cli_fails_before_remote_requests_for_bad_input_or_missing_credential(
        self,
    ) -> None:
        with (
            tempfile.TemporaryDirectory() as directory,
            patch("pathlib.Path.cwd", return_value=Path(directory)),
            patch.object(reader, "Client") as client,
            contextlib.redirect_stdout(io.StringIO()),
        ):
            with patch("sys.argv", ["read_sonar_inventory.py"]):
                with patch.object(reader, "read_manifest", side_effect=OSError):
                    self.assertEqual(reader.main(), 1)
                with (
                    patch.object(
                        reader,
                        "read_manifest",
                        return_value=({PROJECT: MAPPING}, EXCLUDED),
                    ),
                    patch.dict(os.environ, {}, clear=True),
                ):
                    self.assertEqual(reader.main(), 1)
            client.assert_not_called()

    def test_cli_executes_only_the_declared_read_inventory_and_propagates_failures(
        self,
    ) -> None:
        with (
            tempfile.TemporaryDirectory() as directory,
            contextlib.chdir(directory),
            contextlib.redirect_stdout(io.StringIO()),
            patch.dict(os.environ, {"SONAR_TOKEN": "fixture-token"}),
            patch(
                "sys.argv",
                [
                    "read_sonar_inventory.py",
                    "--pull-requests",
                    '{"project":5}',
                ],
            ),
        ):
            self.manifest(directory, {"included": [MAPPING], "excluded": EXCLUDED})
            with patch.object(reader, "Client", return_value=FixtureClient()):
                self.assertEqual(reader.main(), 0)
            failing = FixtureClient()
            failing.fail = {"projects/search"}
            with patch.object(reader, "Client", return_value=failing):
                self.assertEqual(reader.main(), 1)

    def test_script_entrypoint_retains_the_same_fail_closed_contract(
        self,
    ) -> None:
        path = Path(reader.__file__)
        with (
            tempfile.TemporaryDirectory() as directory,
            contextlib.chdir(directory),
            patch("sys.argv", [str(path)]),
            contextlib.redirect_stdout(io.StringIO()),
            self.assertRaises(SystemExit) as error,
        ):
            runpy.run_path(str(path), run_name="__main__")
        self.assertEqual(error.exception.code, 1)


if __name__ == "__main__":
    unittest.main()
