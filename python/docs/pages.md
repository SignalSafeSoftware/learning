# Mocked Pages and captured outcome appearance

`learning_core.content.models.pages` owns the strict portable Page values, mutable
catalog records, immutable version records, and reusable mapped columns. A host
selects its table registry and retains authorization, transactions, category
update omission policy, collection envelopes, and immutable-row storage rules.

`learning_core.content.pages` owns canonical UTF-8 SHA-256 content identities,
version verification, record projection, and recursive compact-reference parsing.
An immutable version hashes the content, key, name, and URL in sorted JSON property
order with no whitespace. Catalog IDs and categories do not enter this identity.
The TypeScript `content/pages` functions produce the same identity, including
non-ASCII text.

```python
from learning_core.content.models.pages import PageContentValues, PageVersionRecord
from learning_core.content.pages import page_version_digest, verify_page_version

values = PageContentValues(
    key="training_search",
    name="Training search",
    url="https://search.example.test/",
    content="# Training search",
)
version = PageVersionRecord(id=page_version_digest(values), **values.model_dump())
verify_page_version(version)
```

A compact browser reference is `page:<key>@<64 lowercase hex characters>` in an
HTML-layout content field. `pinned_page_references` validates the reserved syntax
and returns deduplicated identities. The host must load and verify every retained
version in the correct realm before accepting a publication; parsing a reference
does not grant access or persist a Page.

`learning_core.content.outcome_snapshots.capture_outcomes` merges authored outcome
presentation with typed `OutcomeValues` from the current catalog. The catalog wins
for matching keys; custom authored outcomes remain available. Hosts capture these
values when creating a test, persist that immutable snapshot in the same
transaction, and use it for running and completed result projections. Later catalog
edits do not mutate the captured values. Catalog reads, row locks, immutability
triggers, historical fallback policy, and active-test migration policy remain host
responsibilities.
