# Lint rule provenance

`effect-tests.ts`, `directive-reason.ts`, and `boundaries.ts` adapt
[Rat Stack](https://github.com/joelhooks/rat-stack) at
`6ca2d60467d6c166580ca0343bcae2f3eca5b790`:
MIT licensed; see `LICENSE`.

- `scripts/oxlint-plugin-effect-tests.ts`: retain the test-only manual runtime
  check.
- `scripts/oxlint-plugin-no-comments.ts`: retain only the suppression reason
  check. Ordinary comments are allowed.
- `scripts/oxlint-plugin-boundaries.ts`: retain a narrow server-import boundary
  for explicitly named `*.client.*` files; the monorepo's package and app
  architecture rules do not apply here.

These are local adaptations, not a synchronized vendored copy. Review upstream
changes before merging them.
