# TypeScript 0.2.0 migration candidate

Publication was authorized on 2026-11-29; matching release workflows and verified registry archives establish availability. No deployment is included.

The old `./markdown` export moves to the defining `./content/legacyMarkdown` module. The obsolete current-authoring `./lessons` validation export and validator-only Markdown helper functions are removed. Read retained history with the isolated compatibility reader; use canonical generated contracts and the current editor workflows for new authoring.

New direct subpaths own course/scenario/topic models, authoring/delivery contracts and learner refinements. React UI remains in learning-react. Hosts retain HTTP endpoint behavior, authentication, authorization, persistence and report/security extensions. Existing schema names and wire fields remain compatible.

A separately authorized release requires canonical model generation, strict owner gates, unchanged handwritten 100% coverage, packed-artifact checks and both DeliveryPlus hosts to pass. The initial review used exact sealed artifacts. Release verification requires normal registry dependencies and honest locks.
