import { Redacted } from "effect";
import { MessageLog } from "effect/ui";
import { expect, it } from "vitest";

import { paste, press } from "../src/app/input.ts";
import { initialState } from "../src/app/state.ts";
import type { AppState } from "../src/app/state.ts";

const unlockPrompt: AppState = { ...initialState, screen: "master-password", busy: false };
const enter = { key: "return", sequence: "\r", ctrl: false, meta: false };

it("accepts a pasted master password without exposing it in log values", () => {
  const password = "fixture-master-password";
  const state = paste(unlockPrompt, Redacted.make(`${password}\r\n`));
  const result = press(state, enter);

  expect(result.action).toBe("unlock");
  expect(Redacted.value(result.state.input)).toBe(password);
  expect(MessageLog.structural(result.state)).toMatchObject({ input: { "~redacted": true } });
});

it("ignores overlapping submissions and retains a quit request while a save runs", () => {
  const state: AppState = { ...unlockPrompt, busy: true };

  expect(paste(state, Redacted.make("another password"))).toBe(state);
  expect(press(state, enter)).toEqual({ state });
  expect(press(state, { key: "c", sequence: "\u0003", ctrl: true, meta: false })).toEqual({
    state: { ...state, quitRequested: true },
  });
});
