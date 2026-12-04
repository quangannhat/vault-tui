---
name: add-a-store
description: Use when adding persistence or a store to an Effect feature, including choosing a service boundary, data owner, adapter, and tests.
---

# Add a store

Identify the facts, their owner, and the operations callers need. Choose a
small service interface and validate values at the boundary. Decide on an
adapter and tests based on the actual storage requirement; keep queries
bounded when a persistent backend is involved.

The original [Rat Stack store guide](references/rat-stack-original.md) covers
its existing RunLog, Drizzle dialects, migrations, and Alchemy resources.
None are present here. Consult it for design questions, not for paths to copy
or dependencies to install. Review any data-loss or deployment implications
with the user before applying them.
