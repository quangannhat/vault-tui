// Narrow adaptation of rat-stack/scripts/oxlint-plugin-boundaries.ts.
// Browser modules are opt-in via *.client.ts(x); no monorepo layers are assumed.
import { isBuiltin } from "node:module";

import { definePlugin, defineRule } from "@oxlint/plugins";
import type { ESTree } from "@oxlint/plugins";

const isServerOnly = (specifier: string) =>
  isBuiltin(specifier) ||
  specifier.startsWith("node:") ||
  specifier === "@effect/platform-node" ||
  specifier.startsWith("@effect/platform-node/") ||
  specifier === "server-only" ||
  specifier.startsWith("server-only/") ||
  /(?:^|[./-])server(?:$|[./-])/u.test(specifier);

export default definePlugin({
  meta: { name: "boundaries" },
  rules: {
    "no-server-imports-in-client": defineRule({
      create(context) {
        if (!/\.client\.[cm]?[jt]sx?$/u.test(context.filename)) {
          return {};
        }
        const check = (source: string, node: ESTree.Node) => {
          if (isServerOnly(source)) {
            context.report({ messageId: "serverImport", node });
          }
        };
        return {
          ImportDeclaration(node) {
            check(node.source.value, node.source);
          },
          ExportNamedDeclaration(node) {
            if (node.source) {
              check(node.source.value, node.source);
            }
          },
          ExportAllDeclaration(node) {
            check(node.source.value, node.source);
          },
          ImportExpression(node) {
            if (node.source.type === "Literal" && typeof node.source.value === "string") {
              check(node.source.value, node.source);
            }
          },
        };
      },
      meta: {
        docs: { description: "Keep Node and server modules out of explicitly browser-only files." },
        messages: { serverImport: "Move this server-only import behind a server boundary." },
        type: "problem",
      },
    }),
  },
});
