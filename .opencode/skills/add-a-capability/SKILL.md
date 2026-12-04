---
name: add-a-capability
description: Use when implementing a named Effect action with a contract and handler, especially if it may later need multiple transports or an approval boundary.
---

# Add a capability

Explore the current code before choosing where an action belongs. Define its
input, result, and expected failures with the installed Effect APIs; implement
and test its behavior. Add a transport only when the task needs one.

Rat Stack's original [capability workflow](references/rat-stack-original.md)
shows a richer system that projects one handler to CLI, HTTP, MCP, RPC, and
code mode. This starter has none of its `@rat-stack/capability` packages or
registration machinery. Use the workflow to think about shared contracts,
not as an instruction to create five surfaces.
