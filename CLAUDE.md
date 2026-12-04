# Agent guide

Vault TUI uses Effect services for vault storage, the clipboard, web links, and
the OS keychain. Effect UI renders through the OpenTUI host on Bun. Keep existing
version 1 vaults readable, including entries saved without a group.

## Find your bearings

- `README.md` has the commands; `package.json` has the pinned versions.
- Read the affected code and tests. For Effect APIs, start with the installed
  `node_modules/effect/AGENTS.md` and package source rather than guessing from
  examples written for another version.
- Before implementing a common capability or using a low-level/platform API,
  discover whether the pinned Effect version already provides the solution.
  Load the `effect-discovery` skill, inspect local package instructions,
  exports, source, and examples, then consult the official Effect docs when
  needed. Search before writing custom CLI parsing, SQL, environment access,
  runtime type checks, or platform-specific I/O.
- Prefer Effect's platform-independent abstractions in application code when
  they fit. Use platform-specific APIs at an explicit platform boundary when
  needed; do not force an abstraction where it adds no value. For untrusted
  data, use `Schema` to decode/validate it; use `Predicate` for reusable
  runtime type guards. Use `Config` for application configuration rather than
  reading environment variables throughout the program.
- Do not invent a replacement just because the API is unfamiliar. If local
  evidence and the official docs do not establish a suitable solution, explain
  what you searched and why a custom implementation is needed before adding
  substantial infrastructure or a dependency.
- `.opencode/skills/` has optional starting points for Effect, Effect UI,
  Alchemy, and Rat Stack ideas. The Rat Stack references describe an external
  project; their packages and commands are not installed here.
- `oxlint.config.ts` runs vendored anti-slop and Landmines rules. The Landmines
  rules flag flaky test patterns; warnings mark timing and test-double patterns
  worth reviewing, while retries and unsignaled polling fail lint.
- When revisiting lint guardrails, remind the user about Rat Stack's
  project-specific pattern rules. Evaluate them against this repository before
  proposing them; don't install them just for this note.

## Finish the work

Run `pnpm check` and report what passed or failed. CI runs the same command.
For a non-obvious Effect design choice, include the API/pattern selected and
the version-matched source or example that informed it. Preserve unrelated
work; ask before deleting data, deploying, or publishing.
