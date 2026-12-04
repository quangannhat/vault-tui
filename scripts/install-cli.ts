#!/usr/bin/env bun
import { BunFileSystem, BunPath, BunRuntime } from "@effect/platform-bun";
import { Console, Effect, FileSystem, Path } from "effect";
import { homedir } from "node:os";

const quote = (value: string) => `'${value.replaceAll("'", String.raw`'\''`)}'`;

const install = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const paths = yield* Path.Path;
  const bin = paths.join(homedir(), ".local", "bin");
  const destination = paths.join(bin, "vault");
  const main = paths.resolve(import.meta.dirname, "..", "src", "main.tsx");
  const launcher = `#!/bin/sh\nexec ${quote(process.execPath)} ${quote(main)} "$@"\n`;

  yield* fs.makeDirectory(bin, { recursive: true });
  yield* fs.writeFileString(destination, launcher, { mode: 0o755 });
  yield* fs.chmod(destination, 0o755);
  yield* Console.log(`Installed ${destination}`);
  yield* Console.log("Run `vault` from any directory to open the password manager.");
});

BunRuntime.runMain(install.pipe(Effect.provide([BunFileSystem.layer, BunPath.layer])));
