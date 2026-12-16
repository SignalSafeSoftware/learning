# Mocked Page identities

Page metadata and immutable rendered-content records come from the generated
`@signalsafe/learning-core/contracts/authoring` contracts. Hosts keep transport,
realm authorization, collection adaptation, category omission handling, and
persistence. The learning-react Pages catalog consumes these portable records and
an injected host capability.

```ts
import { pinnedPageValues, verifyPinnedPage } from '@signalsafe/learning-core/content/pages';

const version = await pinnedPageValues({
    key: 'training_search',
    name: 'Training search',
    url: 'https://search.example.test/',
    content: '# Training search',
});
await verifyPinnedPage(version);
```

The SHA-256 identity uses canonical UTF-8 JSON in `content`, `key`, `name`, `url`
property order. It agrees with Python's `learning_core.content.pages`; catalog
identities and categories are intentionally excluded. Preserve and verify the
returned version before publishing a compact `page:<key>@<version>` reference.
Neither helper reads a server or follows a link.

`MAX_PAGE_CONTENT_CHARACTERS` is the portable editor's 50,000-character bound. Its
boundary test checks the generated Page validator so UI limits and the backend
contract cannot drift silently.

The delivery contract exposes optional nullable `outcome` presentation on learner
attempts. A host can return the test's captured background and foreground values
without requiring the client to read mutable catalog settings. Legacy payloads
that omit the field remain valid; automatic foreground selection remains available
when `text_color` is null.
