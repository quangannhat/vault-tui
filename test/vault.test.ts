import { BunFileSystem, BunPath } from "@effect/platform-bun";
import { expect, it } from "@effect/vitest";
import { Effect, FileSystem, Layer, Path } from "effect";
import { fileURLToPath } from "node:url";

import { Vault } from "../src/services/Vault.ts";

const password = "fixture-master-password";
// Written by the original Vault service at e403638 with an entry that has no group.

const fixture = fileURLToPath(new URL("./fixtures/vault-v1.json", import.meta.url));
const platform = Layer.merge(BunFileSystem.layer, BunPath.layer);

it.effect("opens and updates a version 1 vault with an ungrouped entry", () =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const paths = yield* Path.Path;
    const directory = yield* fs.makeTempDirectoryScoped();
    const path = paths.join(directory, "vault.json");

    yield* Effect.gen(function* () {
      const vault = yield* Vault;

      expect(yield* vault.exists).toBe(false);
      yield* fs.copyFile(fixture, path);

      expect(yield* vault.exists).toBe(true);

      const entries = yield* vault.open(password);

      expect(entries).toEqual([
        {
          title: "Legacy entry",
          username: "test-user",
          password: "fake-entry-password",
          url: "https://example.com",
          notes: "No group in this older record",
        },
      ]);

      const invalid = yield* vault.open("incorrect password").pipe(Effect.flip);

      expect(invalid.message).toContain("wrong master password");

      const updated = entries.map((entry) => ({ ...entry, group: "Work" }));

      yield* vault.save(updated, password);

      expect(yield* vault.open(password)).toEqual(updated);
      expect(yield* fs.readDirectory(directory)).toEqual(["vault.json"]);

      const encrypted = yield* fs.readFileString(path);

      expect(encrypted).toContain('"version":1');
      expect(encrypted).not.toContain("fake-entry-password");

      if (process.platform !== "win32") {
        const stat = yield* fs.stat(path);

        expect(stat.mode & 0o777).toBe(0o600);
      }
    }).pipe(Effect.provide(Vault.layer(path)));
  }).pipe(Effect.provide(platform), Effect.scoped),
);
