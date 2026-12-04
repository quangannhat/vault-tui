import { OpenTui, OpenTuiCommand, OpenTuiSubscription } from "@effect/ui-opentui";
import { Effect, Redacted, Schema } from "effect";
import { Command, UiSchema } from "effect/ui";

import { actions, ActionSchema } from "./actions.ts";
import { KeySchema, paste, press } from "./input.ts";
import type { ActionServices } from "./actions.ts";
import { AppStateSchema, initialState, withNotification } from "./state.ts";
import { view } from "./view.ts";

const Message = UiSchema.TaggedEnum({
  KeyPressed: { key: Schema.Redacted(KeySchema) },
  TextPasted: { text: Schema.Redacted(Schema.String) },
  ActionFinished: { action: ActionSchema, state: AppStateSchema },
  NotificationExpired: { id: Schema.Finite },
});

class RunAction extends Command.Service<RunAction>()("vault/RunAction", {
  args: { action: ActionSchema, state: AppStateSchema },
  success: Message,
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const services = yield* Effect.context<ActionServices>();

      return ({ action, state }) =>
        actions[action](state).pipe(
          Effect.provideContext(services),
          Effect.catchDefect(() =>
            Effect.succeed(withNotification(state, "Unexpected application error", "error")),
          ),
          Effect.map((next) => Message.ActionFinished({ action, state: next })),
        );
    }),
  );
}

export const actionLayer = RunAction.layer;

const expireNotification = Command.make(
  "vault/ExpireNotification",
  { args: { id: Schema.Finite } },
  ({ id }) => Effect.sleep("2800 millis").pipe(Effect.as(Message.NotificationExpired({ id }))),
);

export const App = OpenTui.component({
  name: "Vault",
  model: AppStateSchema,
  message: Message,
}).make({
  init: ($) =>
    $.set(initialState).run(RunAction.make({ action: "initialize", state: initialState })),
  update: {
    KeyPressed: ($, { key }) => {
      const { state, action } = press($.model, Redacted.value(key));

      return action
        ? $.set({ ...state, busy: true }).run(RunAction.make({ action, state }))
        : state;
    },
    TextPasted: ($, { text }) => paste($.model, text),
    ActionFinished: ($, { action, state }) => {
      if (action === "quit") {
        return $.set(state).run(OpenTuiCommand.quit());
      }

      if ($.model.quitRequested) {
        return $.run(RunAction.make({ action: "quit", state }));
      }

      const newNotification = state.notificationId !== $.model.notificationId;

      const next = {
        ...state,
        busy: false,
        notification: newNotification ? state.notification : $.model.notification,
      };

      return newNotification && next.notification
        ? $.set(next).run(expireNotification.make({ id: next.notification.id }))
        : next;
    },
    NotificationExpired: ($, { id }) =>
      $.model.notification?.id === id ? $.evolve({ notification: null }) : $.model,
  },
  subscriptions: () => [
    OpenTuiSubscription.onKeyPress(({ key, sequence, ctrl, meta }) =>
      Message.KeyPressed({ key: Redacted.make({ key, sequence, ctrl, meta }) }),
    ),
    OpenTuiSubscription.onPaste(({ text }) => Message.TextPasted({ text: Redacted.make(text) })),
  ],
  view,
});
