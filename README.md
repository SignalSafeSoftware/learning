# learning-react

[![Build](https://github.com/SignalSafeSoftware/learning-react/actions/workflows/ci.yml/badge.svg?branch=main&event=push)](https://github.com/SignalSafeSoftware/learning-react/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/@signalsafe/learning-react?logo=npm)](https://www.npmjs.com/package/@signalsafe/learning-react)
[![npm downloads per month](https://img.shields.io/npm/dm/@signalsafe/learning-react?label=downloads%2Fmonth)](https://www.npmjs.com/package/@signalsafe/learning-react)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](https://github.com/SignalSafeSoftware/learning-react/blob/main/LICENSE)

TypeScript 0.6.2 defines course, lesson, scenario, simulator and managed Page authoring, durable draft recovery and learner delivery, including review and publication of uncategorized lessons. See [current ownership](docs/current-state-summary.md), [host integration](typescript/docs/README.md) and [breaking migration](typescript/docs/current-release-candidate.md).

## Interactive playground

[Open the Learning React playground](https://signalsafesoftware.github.io/learning-react/) to browse Courses, Lessons, Scenarios, Pages, Categories and Outcomes. Simulator management is a DeliveryPlus host capability and is excluded from Pages navigation and sample data. The showcase mounts the same `StaffContentLibrary`, `PagesPage`, `CategoriesPage` and `OutcomesPage` public exports as DeliveryPlus. Their `NativePagedTable` lists use `@signalsafe/data-table`; selecting or creating content opens the package-owned course, lesson or scenario authoring workflow, including draft recovery and reviewed publication.

The showcase uses the same Bootswatch Sandstone 5.3.8 theme and Quartz/light/Bootstrap table appearance as the DeliveryPlus workspace. Its compact header, sidebar, breadcrumbs and content navigation replace the former marketing hero and card framing.

The showcase owns only its page chrome, hash navigation/departure guard and an in-memory `ContentClient` with illustrative records. It has no account, backend or production connection. Save changes before switching sections; Reset examples or reloading restores the samples. No separate list table, course outline controller, lesson editor wrapper or scenario editor is maintained for Pages. GitHub Pages publishes the compiled showcase from `main`; pull requests build and run Chromium checks without deploying. This does not publish an npm release.

For a local preview on Node 24: run `npm ci --ignore-scripts`, `npm run showcase:build --workspace @signalsafe/learning-react`, then `npm run showcase:preview --workspace @signalsafe/learning-react`. The preview URL is `http://127.0.0.1:4192`. Run its browser checks with `npm run showcase:test --workspace @signalsafe/learning-react` after installing Chromium with `npx playwright install chromium`.

Learning-core owns generated domain contracts and framework-free rules. Learning-react owns controlled presentation and domain-specific authoring/delivery orchestration. Existing content, slide, TreeSpec and simulator packages retain their implementations; platform packages own shared identity and generic UI primitives. DeliveryPlus retains routing, permissions, authentication, transport, saved host preferences and product report/security extensions.

React 18/19 support and strict source, coverage, packed-consumer and host gates remain required. Publication and GitHub Pages updates were authorized on 2026-12-16; only matching OIDC release workflows and verified served registry archives establish availability. GitHub Pages publishes the compiled package showcase. [The 0.2.0 publication evidence](docs/release-reconciliation-2026-11-15.md) is historical evidence for that earlier archive; the current release requires its own matching workflow and registry evidence.

Managed mocked website Pages use the existing content editor through `pages/PagesPage`.
See [Page editing and rendering](typescript/docs/pages.md) and the [0.6.1 release notes](docs/release-notes-0.6.0.md).
