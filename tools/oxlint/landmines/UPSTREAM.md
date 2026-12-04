# Landmines fork

Selected Oxlint rules copied from
[Rat Stack](https://github.com/joelhooks/rat-stack) at
`6ca2d60467d6c166580ca0343bcae2f3eca5b790`, which adapted
[interfere-inc/landmines](https://github.com/interfere-inc/landmines) at
`2536897dfd8cd57fb33b1eeadbb42b58a7f9de13`. MIT licensed; see `LICENSE`.

Copied `index.ts`, `syntax.ts`, `finding.ts`, `rules.test.ts` (renamed locally
to `rules.fixtures.ts`), and four rules without changing their behavior.
Rat Stack's `baseline.ts`, `baseline.json`,
and repo-specific baseline checker are not included; this starter has no
existing findings to grandfather in. `test/landmines.test.ts` runs the copied
rule fixtures with Vitest. Compare against upstream before updating.
