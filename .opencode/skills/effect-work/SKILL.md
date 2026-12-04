---
name: Effect work
description: Use for implementing or reviewing Effect services, Schemas, typed failures, Layers, resource lifetimes, and Effect tests in this project.
---

# Effect work

For unfamiliar APIs or common functionality, follow the
`effect-discovery` skill before designing a custom solution.
Start with the affected source, tests, and `node_modules/effect/AGENTS.md`.
Inspect the installed package for unfamiliar APIs; `package.json` pins the
version. Use https://effect.website/docs/ for concepts, not as a substitute
for version-matched source.

Choose a design that fits the task. Let types and tests show whether it works,
then run `pnpm check`.
