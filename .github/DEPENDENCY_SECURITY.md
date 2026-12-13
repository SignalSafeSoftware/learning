# Dependency security

Maintainer: SignalSafeSoftware repository owners. Review this baseline monthly and
when workflows, package managers, default branches or publishing methods change.

## Protection baseline

- Dependabot alerts, dependency graph and automatic security updates are enabled.
- `.github/dependabot.yml` schedules version updates for the repository's owned
  manifests and workflows. Keep documented compatibility ignores; a major upgrade
  requires its normal coordinated migration.
- Every pull request runs `Dependency review`: GitHub dependency review (new high/critical vulnerabilities in runtime, development and unknown scopes).
- Every CI run also audits the complete committed npm lock at every advisory
  severity, including development, optional and peer dependencies, and every
  registry package/version in `python/uv.lock`, including platform-specific
  dependencies. The required `SonarCloud coverage analysis` check explicitly
  fails when either language check or the full advisory audit fails. These checks
  cover newly disclosed advisories against unchanged dependencies; Sonar's
  separate dependency-risk inventory remains a required review.
- The default branch (`main`) uses the `Dependency protection`
  repository ruleset: pull requests, resolved conversations and required checks;
  deletion and force pushes are blocked. No routine bypass is configured.
- Independent review is required where the project's contribution instructions
  require it. The ruleset does not require an unavailable second maintainer's
  approval in this single-maintainer organization.

## Required check contexts

- `Dependency review`
- `SonarCloud coverage analysis`
- `python / checks (3.12)`
- `python / checks (3.13)`
- `python / checks (3.14)`
- `typescript / checks (22)`
- `typescript / checks (24)`

These names match GitHub Actions check contexts. After a workflow/job rename,
update the ruleset in repository Settings → Rules before relying on the new name.
Keep required workflows eligible for every pull request to the protected branch;
workflow-level path filters can otherwise leave required checks pending forever.

## Handling dependency updates

Inspect the release notes and dependency diff. Merge only after the required and
applicable checks pass. Major versions, peer/runtime changes and documented
compatibility exceptions require review and relevant integration verification;
no blanket Dependabot auto-merge is configured. Vulnerability alerts can exist
before a patch is available; enabling protection does not resolve that backlog.
Do not dismiss an alert merely to obtain a passing check.

## Picomatch review — 2026-12-13

The locked development graph selects Picomatch 4.0.7 through Vitest/Vite and
tinyglobby/fdir. [CVE-2026-138148](https://github.com/advisories/GHSA-xf29-59h2-f9gj)
concerns glob-filter exclusion bypass. The advisory does not identify a released
fix; the public registry's latest Picomatch release remains 4.0.7. Installing the
same release or forcing a different major is not a remediation.
The active GitHub advisory has no machine-readable affected package/range, so a
zero npm audit or Dependabot count does not close the separate Sonar finding.

In this package those tools discover checked-in source and tests. Repository
configuration is trusted executable code; imported learning content does not
become a file name, glob pattern, file-serving exclusion or authorization rule.
The normal npm package has no development tooling, and an isolated production
consumer is checked to ensure Picomatch is absent from the resolved runtime
installation. This supports the existing version-specific Sonar Safe decision,
subject to independent review; development-only classification alone does not.
Re-review if untrusted file discovery, glob-based access control, or a runtime
glob API is introduced.

The separate [CVE-2026-112366 advisory](https://github.com/advisories/GHSA-fc5q-39xc-vjpf)
was withdrawn as not a security issue. Its existing Sonar Safe decision reflects
that withdrawal, not an upstream patch. No prohibited-license policy is changed,
and advisory audits do not establish legal clearance.

## npm publishing

Publishing uses the configured GitHub Actions trusted publisher and short-lived
OIDC credentials. A successful tagged OIDC publication was verified during the
November 2026 migration. npm publishing jobs do not read `NPM_TOKEN` or
`NODE_AUTH_TOKEN` secrets. Keep registry-install credentials separate from
publishing and never restore a permanent publish token as a fallback.

## SQLAlchemy security patch — 2026-12-13

The maintainer advisory [GHSA-r8f3-r58r-x62g](https://github.com/sqlalchemy/sqlalchemy/security/advisories/GHSA-r8f3-r58r-x62g) affects releases before 2.0.59 and the 2.1 prerelease/release series before 2.1.10. The lock and existing 2.1 verification cohorts now select 2.1.10. SQL Philosophy 0.4 already requires SQLAlchemy 2.1.9 or later in the 2.1 line, so the owning declaration now states the patched 2.1.10 minimum rather than implying that an unsatisfiable 2.0 cohort is supported. Advisory-tool zero counts do not supersede the maintainer report.

The build-system Wheel minimum is 0.46.2, excluding the versions affected by [CVE-2026-24049](https://github.com/pypa/wheel/security/advisories/GHSA-8rrh-rw8j-w5fx). The current normal build uses an already fixed tool version; this also makes the declared minimum safe.
