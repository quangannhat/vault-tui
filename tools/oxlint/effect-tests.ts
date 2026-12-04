// Adapted from rat-stack/scripts/oxlint-plugin-effect-tests.ts.
import { definePlugin, defineRule } from "@oxlint/plugins";
import type { ESTree } from "@oxlint/plugins";

const testFilePattern = /\.(?:test|spec)\.[cm]?[jt]sx?$/u;
const runtimeMethods = new Set([
  "runCallback",
  "runCallbackWith",
  "runFork",
  "runForkWith",
  "runPromise",
  "runPromiseExit",
  "runPromiseExitWith",
  "runPromiseWith",
  "runSync",
  "runSyncExit",
  "runSyncExitWith",
]);

const isManualRunner = (callee: ESTree.Node) =>
  callee.type === "MemberExpression" &&
  callee.object.type === "Identifier" &&
  callee.property.type === "Identifier" &&
  ((callee.object.name === "Effect" && runtimeMethods.has(callee.property.name)) ||
    (callee.object.name === "ManagedRuntime" && callee.property.name === "make"));

export default definePlugin({
  meta: { name: "effect-tests" },
  rules: {
    "no-manual-effect-runtime-in-tests": defineRule({
      create(context) {
        if (!testFilePattern.test(context.filename)) {
          return {};
        }
        return {
          CallExpression(node) {
            if (isManualRunner(node.callee)) {
              context.report({ messageId: "manualRunner", node: node.callee });
            }
          },
        };
      },
      meta: {
        docs: {
          description: "Use the scoped Effect test runtime instead of running Effects manually.",
        },
        messages: {
          manualRunner:
            "Use @effect/vitest's it.effect or it.layer so the test owns its scope and services.",
        },
        type: "problem",
      },
    }),
  },
});
