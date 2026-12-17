# Managed mocked Pages

`PagesPage` owns the Page catalog, properties form and **Edit content** action. It opens
`PageContentWorkspace`, which adapts the existing content-editor-react `ContentPageEditor`;
it does not create another editor or use the lesson slide workspace. Properties and
content remain in one pending edit. Saving from the content editor commits inspector
changes before the catalog mutation, and reopening reads the saved Page.

```tsx
import { PagesPage, type PagesClient } from '@signalsafe/learning-react/pages/PagesPage';
import type { CategoriesClient } from '@signalsafe/learning-react/authoring/CategoriesPage';

export function ManagedPages({
    api,
    categories,
    canEdit,
    onFailure,
}: Readonly<{
    api: PagesClient;
    categories: Pick<CategoriesClient, 'categories'>;
    canEdit: boolean;
    onFailure: (error: unknown) => void;
}>) {
    return <PagesPage api={api} categoryApi={categories} canEdit={canEdit} onFailure={onFailure} />;
}
```

The client supplies counted collection values and create/update operations. Hosts own
HTTP validation, credentials, permissions, tenant/actor binding and persistence. Read-only
capabilities hide mutations. Existing Page keys remain immutable during editing. Page
values and validators come from learning-core; the editor uses its shared content limit.

The [showcase Page client](https://github.com/SignalSafeSoftware/learning-react/blob/main/typescript/showcase/pageClient.ts) provides two independent, volatile example Pages.
Open the **Pages** collection to edit, save and reopen them. Resetting the showcase clears
sample changes; the example never calls an application backend.

## Rendering and retained browser navigation

`PageContent` renders the saved Markdown or `page-canvas:v1` document with the same
content-editor runtime used for authoring preview. Browser navigation is a typed callback;
link clicks and form submissions do not navigate the surrounding host or submit real data.
The simulator picker and retained-version resolver receive their library capabilities
from the host. Exact Page versions remain independent of later catalog edits.

## Outcome presentation

`OutcomeBadge` renders captured outcome background and foreground settings, including
named Bootstrap colors and custom hex values. Completed results use the presentation
captured by their attempt; changing a catalog definition affects newly started attempts.
The host remains responsible for capturing and persisting that immutable snapshot.
