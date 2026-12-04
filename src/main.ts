#!/usr/bin/env bun
import { BunRuntime } from "@effect/platform-bun";
import { OpenTuiHost } from "@effect/ui-opentui";
import { Effect, Layer } from "effect";

import { actionLayer, App } from "./app/App.ts";
import { appLayer } from "./app/actions.ts";

OpenTuiHost.run(App, {}, { renderer: { exitOnCtrlC: false } }).pipe(
  Effect.provide(actionLayer.pipe(Layer.provide(appLayer))),
  BunRuntime.runMain,
);
