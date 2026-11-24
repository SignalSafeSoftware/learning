# Current npm release: @signalsafe/learning-react 0.2.1

The trusted-publishing migration prepares patch `0.2.1` under immutable
GitHub tag `ts-v0.2.1`. Current release and authentication instructions are in
[RELEASING.md](../RELEASING.md); the migration uses GitHub Actions OIDC rather than
a permanent npm publishing token. Runtime exports and dependency ranges are
unchanged by this patch. Host adoption and Python releases remain independent.

The release workflow is the source of publication evidence. This documentation
follow-up does not reseal or republish an immutable package archive or move a tag.

## Historical release and state record

The previous snapshot below is retained for context; its version and publication
status statements apply to that earlier snapshot.

### learning-react current state and planned host migration

## Published checkpoint — 2026-11-15

`@signalsafe/learning-react@0.2.0` is published. Immutable [`ts-v0.2.0`](https://github.com/SignalSafeSoftware/learning-react/tree/ts-v0.2.0) identifies source `8f105c6c45983df7685c05a1f37ac48921635e26`; its [Node 22/24 checks and publisher](https://github.com/SignalSafeSoftware/learning-react/actions/runs/43804573618) succeeded. The actual npm archive matched all 10 members of the reviewed pack, including the runtime and declarations. See [registry identity and compatibility evidence](release-reconciliation-2026-11-15.md).

The canonical owning checkout passed a fresh committed-lock `npm ci --ignore-scripts` on Node 24.16.0/npm 11.21.2, audit with zero vulnerabilities, strict types, lint, formatting, 2 component tests, build, pack dry-run, installed-artifact checks and normal strict React 18.3.1/19.3.1 consumer types and UI checks. Original ignored environments and artifacts were preserved before regeneration; authored source, locks and index remained unchanged. Application deployment is verified separately from package publication.

Historical sections below retain their original dates and are not current publication or adoption claims. This documentation follow-up does not change or republish the immutable archive.

## Release preparation — 2026-10-21

TypeScript 0.1.1 provides controlled lesson and Markdown presentation with no platform/core package dependency. Host policy and transport remain external. Current owner builds match the runtime bytes installed in DeliveryPlus. Documentation, tooling and dependency metadata updates do not imply registry publication or production cutover. See [the release gates](release-candidate-2026-10-21.md).

## Historical architecture and adoption notes

The dated observations below retain their original evidence context. They are not current release or migration acceptance results.

Reviewed 2026-10-15 against canonical source and DeliveryPlus manifests. Company removal is **planned host/core migration work**, not an implemented change in this snapshot. No source, export, dependency or version changes are made here.

## Current implemented contract

`typescript/package.json` declares `@signalsafe/learning-react` `0.1.1`, matching DeliveryPlus's `frontend/package.json` local `signalsafe-learning-react-0.1.1.tgz` pin. Existing documentation labels it an unpublished candidate; the local host pin is not evidence of publication or deployment. The package has no Python implementation and no platform-core, platform-react or learning-core dependency. React, React Bootstrap and MDXEditor are peers.

| Export         | Current responsibility                                                                                                                                                                                     |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `./form`       | Controlled `LessonForm`: key, title, takeaway, description, category, summary, Markdown, estimated minutes and active state; host feedback, content-editor slot, metadata callbacks and save/cancel events |
| `./lessons`    | `LessonMetadataEditor` for Markdown metadata editing                                                                                                                                                       |
| `./styles.css` | Shared metadata-editor styling                                                                                                                                                                             |

The form preserves numeric input as UI state (`estimated_minutes: string`); hosts convert and validate transport values. It contains no Company model, `company_id`, `is_master`, membership list, selected-company state or company-selection UI. Components do not fetch data, authorize users, parse hostnames or select databases.

DeliveryPlus administration and workspace use the same `frontend/shared/domains/content/LessonFormPage.tsx` through host adapters. That page imports learning-core validation directly, owns form policy and transport conversion, and supplies the content editor, routing and permissions. Simulator add/edit host pages also consume the metadata editor. No artificial UI-to-core dependency is required.

## Planned host/core migration

The customer-subdomain feature (`DeliveryPlus/docs/features/customer-subdomains.md` in the host repository) uses one customer database per tenant. Customer workspace and portable identity/learning will have no Company entity, relationship or `company_id` scoping. Company business records, host registry and company entitlement grants stay in DeliveryPlus administration. The host keeps opaque immutable tenant context for request/JWT/job isolation and database selection; these details do not become lesson-form props.

There is currently no company field to remove from this package's public lesson form contract. Preserve the portable controlled forms, metadata editor, content editor slot, strict bindings, feedback and accessibility. Do not add Company/Tenant props, a tenant selector, subdomain parsing, JWT logic or a replacement presentation fork.

DeliveryPlus must change workspace lesson adapters, company-scoped routes/API calls, current-user company projections and navigation while keeping the shared form. Learning-core/host persistence must remove company scope and stop deriving `is_master` from a null company ID; explicit administration catalog distribution, provenance and editability rules belong to the host design. Any read-only or publish restrictions still need to reach the form through existing host policy, not a master-company-null heuristic inside the component.

Preserve lesson-key rules, Markdown/checkpoint validation, required fields, nonnegative integer duration conversion, active state, content timestamps and save/cancel behavior. Company removal does not authorize weaker runtime validation or data loss. A UI change is justified only if the implemented host contract requires it; no speculative public API names, release versions or new packages are selected here.

Before package/host adoption changes, inventory other consumers, including unresolved PhoneMe usage. Future verification covers administration and customer host adapters, validation feedback, metadata editing, keyboard/accessibility behavior, type/lint/tests/build/artifact checks and generated host API drift. This documentation-only snapshot does not claim that the future migration has been tested.

See ecosystem adoption and migration ownership (`DeliveryPlus/docs/ai/ecosystem-package-summary.md` in the host repository), [package adoption](README.md) and [TypeScript usage](../typescript/docs/README.md).
