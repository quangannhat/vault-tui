import { RuleTester } from "oxlint/plugins-dev";
import type { Rule } from "@oxlint/plugins";
import { describe, it } from "vitest";

import boundaries from "../tools/oxlint/boundaries.ts";
import directiveReason from "../tools/oxlint/directive-reason.ts";
import effectTests from "../tools/oxlint/effect-tests.ts";

RuleTester.describe = (name, run) => {
  describe(name, run);
};

RuleTester.it = (name, run) => {
  it(name, run);
};

const tester = new RuleTester({
  languageOptions: { parserOptions: { lang: "ts" } },
});

const requiredRule = (rule: Rule | undefined): Rule => {
  if (rule === undefined) {
    throw new Error("Expected the lint rule to be registered");
  }

  return rule;
};

tester.run(
  "boundaries/no-server-imports-in-client",
  requiredRule(boundaries.rules["no-server-imports-in-client"]),
  {
    valid: [
      { code: 'import { readFile } from "node:fs";', filename: "src/server.ts" },
      { code: 'import { Item } from "./items.ts";', filename: "src/items.client.ts" },
    ],
    invalid: [
      {
        code: 'import { readFile } from "node:fs";',
        filename: "src/items.client.ts",
        errors: [{ messageId: "serverImport" }],
      },
      {
        code: 'export * from "./items.server.ts";',
        filename: "src/items.client.ts",
        errors: [{ messageId: "serverImport" }],
      },
      {
        code: 'import { runServer } from "./items-server.ts";',
        filename: "src/items.client.ts",
        errors: [{ messageId: "serverImport" }],
      },
    ],
  },
);

tester.run(
  "directive-reason/require-reason",
  requiredRule(directiveReason.rules["require-reason"]),
  {
    valid: [
      "// oxlint-disable-next-line no-console -- CLI output is intentional.\nconsole.log('hi');",
      "// This is an ordinary useful comment.\nconst ok = true;",
    ],
    invalid: [
      {
        code: "// oxlint-disable-next-line no-console\nconsole.log('hi');",
        errors: [{ messageId: "reason" }],
      },
    ],
  },
);

tester.run(
  "effect-tests/no-manual-effect-runtime-in-tests",
  requiredRule(effectTests.rules["no-manual-effect-runtime-in-tests"]),
  {
    valid: [
      { code: "Effect.runPromise(work);", filename: "src/main.ts" },
      { code: "it.effect('works', () => work);", filename: "test/work.test.ts" },
    ],
    invalid: [
      {
        code: "Effect.runPromise(work);",
        filename: "test/work.test.ts",
        errors: [{ messageId: "manualRunner" }],
      },
    ],
  },
);
