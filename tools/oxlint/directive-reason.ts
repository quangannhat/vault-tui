// Adapted from rat-stack/scripts/oxlint-plugin-no-comments.ts (directive-reason only).
import { definePlugin, defineRule } from "@oxlint/plugins";

const disableDirective = /^(?:oxlint|eslint)-disable(?:-next-line|-line)?\b/u;
const reason = /\s--\s+\S/u;

export default definePlugin({
  meta: { name: "directive-reason" },
  rules: {
    "require-reason": defineRule({
      create(context) {
        return {
          Program() {
            for (const comment of context.sourceCode.getAllComments()) {
              if (comment.type === "Shebang") {
                continue;
              }
              const text = comment.value.trim();
              if (disableDirective.test(text) && !reason.test(text)) {
                context.report({ loc: comment.loc, messageId: "reason" });
              }
            }
          },
        };
      },
      meta: {
        docs: { description: "Require an explanation for lint suppression directives." },
        messages: {
          reason: "Explain this lint override after `--`, including why it is safe here.",
        },
        type: "problem",
      },
    }),
  },
});
