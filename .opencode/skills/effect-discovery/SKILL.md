---
name: Effect solution discovery
description: Use before implementing a common capability or reaching for low-level, platform-specific, or hand-rolled Effect code; find and verify the best fit in the pinned Effect version first.
---

# Effect solution discovery

Do this before implementing common infrastructure or behavior from scratch.
The goal is to find the solution that fits this repository's pinned Effect
version, not to force Effect abstractions onto every line of code.

## Search in this order

1. Read `package.json` for the exact Effect version and read
   `node_modules/effect/AGENTS.md` if present.
2. Search this repository for the same job and inspect its implementation and
   tests. Reuse the existing project pattern when it fits.
3. Search the installed Effect package's exports, declarations, source, and
   examples. Verify that an API is exported by this installed version; do not
   trust memory or snippets written for another version.
4. Consult the official Effect documentation at <https://effect.website/docs/>.
   Use it to understand concepts, then verify version-sensitive API details
   against the installed package.
5. If still uncertain, look for a maintained example using the same Effect
   version. Treat other versions and external projects as references, not
   drop-in instructions.

Useful repository searches include:

```sh
rg "Config|Schema|Predicate|Command|Sql|FileSystem|Path" src test
rg "export .*Config|export .*Schema|export .*Predicate" node_modules/effect
```

Adapt searches to the task; inspect package export maps and nearby source rather
than assuming a guessed subpath exists.

## Questions to answer before coding

- Is the input trusted or external? Decode external data with `Schema`; use
  `Predicate` for reusable runtime guards instead of ad-hoc shape checks.
- Is there an Effect API for this job (for example CLI, SQL, configuration,
  filesystem, HTTP, or resource management)? Confirm it exists in the pinned
  version and fits the requirements.
- Does the operation need to be platform-independent? Prefer Effect's
  platform abstraction in application logic; isolate platform-specific
  implementations at a clear boundary when appropriate.
- Is there already a project service, adapter, or test pattern to extend?

Do not build a second CLI parser, SQL layer, configuration reader, validator,
or platform abstraction until the search shows the existing options do not fit.
Avoid adding a dependency solely because an API is unfamiliar.

## Report the discovery

For a non-obvious choice, briefly report:

- what local source, docs, or examples you checked;
- which API/pattern you chose and why it fits this Effect version;
- why a lower-level or custom implementation is necessary, if you use one.

When a useful pattern is discovered, add a concise entry to the README's
solutions index with the problem, API, and example path. Do not turn the index
into copied API documentation.
