# learning-react

[![Build](https://github.com/SignalSafeSoftware/learning-react/actions/workflows/ci.yml/badge.svg?branch=main&event=push)](https://github.com/SignalSafeSoftware/learning-react/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/@signalsafe/learning-react?logo=npm)](https://www.npmjs.com/package/@signalsafe/learning-react)
[![npm downloads per month](https://img.shields.io/npm/dm/@signalsafe/learning-react?label=downloads%2Fmonth)](https://www.npmjs.com/package/@signalsafe/learning-react)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](https://github.com/SignalSafeSoftware/learning-react/blob/main/LICENSE)

TypeScript 0.3.0 provides the extraction release for course, lesson, scenario and simulator authoring, durable draft recovery and learner delivery. See [current ownership](docs/current-state-summary.md), [host integration](typescript/docs/README.md) and [breaking migration](typescript/docs/current-release-candidate.md).

Learning-core owns generated domain contracts and framework-free rules. Learning-react owns controlled presentation and domain-specific authoring/delivery orchestration. Existing content, slide, TreeSpec and simulator packages retain their implementations; platform packages own shared identity and generic UI primitives. DeliveryPlus retains routing, permissions, authentication, transport, saved host preferences and product report/security extensions.

React 18/19 support and strict source, coverage, packed-consumer and host gates remain required. Publication was authorized on 2026-11-29; matching release workflows and verified registry archives establish availability. No deployment is included. [The 0.2.0 publication evidence](docs/release-reconciliation-2026-11-15.md) is historical evidence for the previous archive, not validation of the 0.3.0 release.
