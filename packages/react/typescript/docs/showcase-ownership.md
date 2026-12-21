# GitHub Pages ownership

The Pages application is a small host for the same public authoring workspace used by DeliveryPlus:

| Surface    | Owning component                                                                                     | List implementation                              |
| ---------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Courses    | `authoring/StaffContentLibrary` → `courses/StaffCourseAuthor` / `StaffCourseRelease`                 | `platform-react/NativePagedTable` → `data-table` |
| Lessons    | `authoring/StaffContentLibrary` → `lessons/LessonAuthor` / `LessonPublicationForm` / `LessonRelease` | Same shared table                                |
| Scenarios  | `authoring/StaffContentLibrary` → `scenarios/ScenarioEditor` / `ScenarioRelease`                     | Same shared table                                |
| Categories | `authoring/CategoriesPage`                                                                           | Same shared table                                |

`showcase/Collections.tsx` supplies `AuthoringHostContext`: logical content routes are stored in the URL hash, table links receive a hash URL, and dirty departures are confirmed. Editor tabs retain their package session identity. `showcase/contentClient.ts` supplies canonical-contract-shaped in-memory records instead of an HTTP server. It is illustrative persistence, not an alternative list, editor or publication controller. Records and uploaded-image URLs are discarded when the sample session resets.

DeliveryPlus uses `ContentLibraryHost` for router/theme integration and authenticated `StaffClient` / `WorkspaceContentClient` implementations of `ContentClient`. Those adapters keep authentication, generated HTTP response validation and realm-specific transport. They must not be replaced by the showcase client.

The accompanying DeliveryPlus ownership review found further candidates for a separate learning-core extraction: shared authoring draft/receipt invariants, enrollment semantic validation and learner decision receipt correlation. Those changes require preserving the stronger staff validation, customer authorization checks and malformed-response coverage in both hosts. No HTTP contract or host dependency migration is part of the Pages correction.

Browser checks exercise the real grids, create forms, published-row previews, retained drafts, course/lesson/scenario publication, recovery receipts, dirty editor tabs, browser history, reset and enlarged-text navigation. Package unit tests cover ordinary and hash-based table links and collection controller reconstruction. Pages builds the package before importing its public exports; it never aliases imports to an alternative demo implementation.

The host shell uses DeliveryPlus’s Sandstone 5.3.8 stylesheet and explicit Quartz/light/Bootstrap table preferences. Only supported content-library routes appear in the portable sidebar. Account, report and user-management actions remain in DeliveryPlus. The sample-workspace label and reset action keep the hosted demonstration distinct from an authenticated account.

Content navigation is selected by each host. Learning-react Pages exposes Courses, Lessons, Scenarios and Categories. DeliveryPlus independently includes its Simulators route and authenticated simulator client. The shared package retains simulator composition and authoring capabilities for hosts that opt in; removing the Pages entry does not remove DeliveryPlus functionality.
