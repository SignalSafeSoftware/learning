# learning-react

[![Build](https://github.com/SignalSafeSoftware/learning/actions/workflows/ci.yml/badge.svg?branch=main&event=push)](https://github.com/SignalSafeSoftware/learning/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/@signalsafe/learning-react?logo=npm)](https://www.npmjs.com/package/@signalsafe/learning-react)
[![npm downloads per month](https://img.shields.io/npm/dm/@signalsafe/learning-react?label=downloads%2Fmonth)](https://www.npmjs.com/package/@signalsafe/learning-react)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](https://github.com/SignalSafeSoftware/learning-react/blob/main/LICENSE)

TypeScript 0.7.0 defines course, lesson, scenario, simulator and managed Page authoring, durable draft recovery and learner delivery, including review and publication of uncategorized lessons. See [current ownership](docs/current-state-summary.md), [host integration](typescript/docs/README.md) and [breaking migration](typescript/docs/current-release-candidate.md).

## Interactive playground

[Open the Learning React playground](https://signalsafesoftware.github.io/learning-react/) to browse Courses, Lessons, Scenarios, Pages, Categories and Outcomes. Simulator management is a DeliveryPlus host capability and is excluded from Pages navigation and sample data. The showcase mounts the same `StaffContentLibrary`, `PagesPage`, `CategoriesPage` and `OutcomesPage` public exports as DeliveryPlus. Their `NativePagedTable` lists use `@signalsafe/data-table`; selecting or creating content opens the package-owned course, lesson or scenario authoring workflow, including draft recovery and reviewed publication.

The showcase uses the same Bootswatch Sandstone 5.3.8 theme and Quartz/light/Bootstrap table appearance as the DeliveryPlus workspace. Its compact header, sidebar, breadcrumbs and content navigation replace the former marketing hero and card framing.

The showcase owns only its page chrome, hash navigation/departure guard and an in-memory `ContentClient` with illustrative records. It has no account, backend or production connection. Save changes before switching sections; Reset examples or reloading restores the samples. No separate list table, course outline controller, lesson editor wrapper or scenario editor is maintained for Pages. The private workspace verifies the showcase without publishing it.

For a local preview on Node 24, run `yarn install --immutable --mode=skip-build` and `yarn workspace @signalsafe/learning-core build` at the monorepo root. From `packages/react/typescript`, run `yarn showcase:build` and `yarn showcase:preview`. The preview URL is `http://127.0.0.1:4192`. Run browser checks with `yarn showcase:test` after installing Chromium with `yarn playwright install chromium`.

Learning-core owns generated domain contracts and framework-free rules. Learning-react owns controlled presentation and domain-specific authoring/delivery orchestration. Existing content, slide, TreeSpec and simulator packages retain their implementations; platform packages own shared identity and generic UI primitives. DeliveryPlus retains routing, permissions, authentication, transport, saved host preferences and product report/security extensions.

React 18/19 support and strict source, coverage, packed-consumer and host gates remain required. Restore the [reviewed editor fixtures](docs/reactflow13-cohort.md) before running the isolated npm consumer checks. This workspace has no release or deployment workflow. [The 0.2.0 publication evidence](docs/release-reconciliation-2026-11-15.md) is historical evidence for that earlier archive; the current release requires its own matching workflow and registry evidence.

Managed mocked website Pages use the existing content editor through `pages/PagesPage`.
See [Page editing and rendering](typescript/docs/pages.md) and the [0.6.1 release notes](docs/release-notes-0.6.0.md).
