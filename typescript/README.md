# learning-react TypeScript

Version 0.6.2 provides reusable course, lesson, scenario, simulator and managed Page
authoring plus learner delivery. Pages reuse the content editor and retained outcome
presentation uses configured background and foreground colors. See
[ownership and host integration](docs/README.md), [Page integration](docs/pages.md)
and [the coordinated migration](docs/current-release-candidate.md).

The normal registry cohort uses API Philosophy 0.4.0, learning-core 0.5.0, content-editor-react 0.1.21,
simulator-react 0.22.4, simulator-device 0.22.3 and simulator-editor-react 0.1.6.
Canvas 0.4.1 and TreeSpec Editor 0.6.0 supply the ReactFlow 13.1.0 graph contracts.
Hosts load `@xyflow/react/style.css` for the graph canvas.

DeliveryPlus supplies narrow typed ports for transport, permissions, authenticated
identities, navigation and retained reports. Existing content, slide, TreeSpec and
simulator packages keep their reusable implementations.

Actual availability is established only by the matching OIDC release workflow and verified served registry archive; source text or local qualification alone does not establish publication.
Use `sameDraftValue` from `@signalsafe/learning-react/authoring/sameDraftValue` on validated draft documents or publication commands when checking a save or freeze response. The server can omit default fields such as an empty lesson category list. Keep identity, version and authorization checks separate.
