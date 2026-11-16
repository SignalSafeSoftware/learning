# learning-react adoption

[Current state and planned customer-database migration](current-state-summary.md) is the current architecture/disposition summary. The usage and adoption descriptions below document the existing artifacts; the current lesson presentation remains host-independent and declares no core-package dependency.

Controlled lesson form and Markdown metadata editor. It has no core or platform dependency. Form state and rendering callbacks stay here; hosts call learning-core for domain content validation.

See [TypeScript documentation](../typescript/docs/README.md) and [releases](../RELEASING.md).

DeliveryPlus administration and workspace use the same LessonForm through the shared page adapter. The host imports learning-core lesson content validation directly and supplies MDX content tools, HTTP conversion, routing and permissions. No artificial UI-to-core dependency is required.

Current versions, registry evidence and open dependency limits: [2026-11-15 reconciliation](release-reconciliation-2026-11-15.md).
