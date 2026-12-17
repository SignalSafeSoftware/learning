# learning-react TypeScript

Version 0.6.0 provides reusable course, lesson, scenario, simulator and managed Page
authoring plus learner delivery. Pages reuse the content editor and retained outcome
presentation uses configured background and foreground colors. See
[ownership and host integration](docs/README.md), [Page integration](docs/pages.md)
and [the coordinated migration](docs/current-release-candidate.md).

The normal registry cohort uses learning-core 0.4.0, content-editor-react 0.1.20,
simulator-react 0.22.4, simulator-device 0.22.3 and simulator-editor-react 0.1.6.
Canvas 0.4.1 and TreeSpec Editor 0.6.0 supply the ReactFlow 13.1.0 graph contracts.
Hosts load `@xyflow/react/style.css` for the graph canvas.

DeliveryPlus supplies narrow typed ports for transport, permissions, authenticated
identities, navigation and retained reports. Existing content, slide, TreeSpec and
simulator packages keep their reusable implementations.

Publication and GitHub Pages updates were authorized on 2026-12-16. Matching release
workflows and verified served registry archives establish availability.
