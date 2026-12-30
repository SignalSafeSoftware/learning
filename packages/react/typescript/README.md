# learning-react TypeScript

Version 0.8.0 provides reusable course, lesson, scenario, simulator and managed Page
authoring plus learner delivery. Pages reuse the content editor and retained outcome
presentation uses configured background and foreground colors. See
[ownership and host integration](docs/README.md), [Page integration](docs/pages.md)
and [the coordinated migration](docs/current-release-candidate.md).

Learning React 0.8.0 uses the published Learning Core 0.6.0, Page Editor 0.3.0
and Slide Editor 0.2.0 packages. The native editor no longer requires a Puck
provider. If you supply custom fields, canvas callbacks or slots, review the
[migration guide](docs/current-release-candidate.md) before upgrading.

Install the peers listed in [package.json](package.json). Use a matching React
and React DOM pair and matching versions of AG Grid Community and AG Grid React.
Hosts load `@xyflow/react/style.css` for the graph canvas.

DeliveryPlus supplies narrow typed ports for transport, permissions, authenticated
identities, navigation and retained reports. Existing content, slide, TreeSpec and
simulator packages keep their reusable implementations.

Actual availability is established only by the matching OIDC release workflow and verified served registry archive; source text or local qualification alone does not establish publication.
Use `sameDraftValue` from `@signalsafe/learning-react/authoring/sameDraftValue` on validated draft documents or publication commands when checking a save or freeze response. The server can omit default fields such as an empty lesson category list. Keep identity, version and authorization checks separate.
