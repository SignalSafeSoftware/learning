# Category publication ownership release

Target: Python `0.8.0`. TypeScript remains `0.4.0` if authoritative generation
confirms its existing category contracts. Publication requires the normal gated
workflow and verified registry receipt; source preparation alone is not release.

The exact public 0.6.3 versus private `0.6.3+categories.20261209.2` wheel inventory
contained thirteen changed paths. Three modules add category snapshots, category
wire values and publication integrity. Six existing modules change lesson,
template and authoring values/storage. Two topic modules are retired. The
remaining deltas are formatting-only `content.authoring` and an obsolete SQL
facade import in `models.contracts`; neither is adopted. The current defining
`sqlphilosophy.audit.model` import and Python 0.7 Page/outcome APIs remain intact.

This is an intentional 0.x minor migration: topic fields are replaced and stored
templates use v2. Hosts retain native category resolution, explicit data
migrations, authorization, transactions and retention callbacks. Existing active
tests and demo databases must not be changed during package qualification.

The owner suite must retain full statement/branch coverage, strict types and
lint/format checks. Verify category bounds, exact source IDs, detached snapshots,
closed wire values, retained lesson/template identity, tamper rejection and
command receipts. Verify package byte manifests, normal installed consumers,
current host contract parity and the public dependency cohort. Shared package
Sonar CI is permitted; DeliveryPlus Sonar scanning remains prohibited.
