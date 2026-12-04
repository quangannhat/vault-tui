import { createCipheriv, createDecipheriv, randomBytes, scrypt } from "node:crypto";
import { Context, Effect, FileSystem, Layer, Path, Schema } from "effect";

import { EnvelopeSchema, VaultDataSchema } from "../domain.ts";
import type { Entry } from "../domain.ts";

export class VaultError extends Schema.TaggedError<VaultError, { readonly brand: unique symbol }>()(
  "VaultError",
  {
    message: Schema.String,
    cause: Schema.Defect(),
  },
) {}

const envelopeJson = Schema.fromJsonString(EnvelopeSchema);
const vaultJson = Schema.fromJsonString(VaultDataSchema);
const decodeEnvelope = Schema.decodeEffect(envelopeJson);
const decodeVault = Schema.decodeEffect(vaultJson);
const encodeVault = Schema.encodeEffect(vaultJson);
const encodeEnvelope = Schema.encodeEffect(envelopeJson);

const keyLength = 32;
const scryptOptions = { N: 32_768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

const vaultError = (message: string) => (cause: unknown) => new VaultError({ message, cause });

const deriveKey = (password: string, salt: Buffer) =>
  Effect.tryPromise({
    try: () =>
      new Promise<Buffer>((resolve, reject) => {
        scrypt(password, salt, keyLength, scryptOptions, (error, key) => {
          if (error) {
            reject(error);
          } else {
            resolve(key);
          }
        });
      }),
    catch: vaultError("Could not derive vault key"),
  });

const withKey = (password: string, salt: Buffer) =>
  Effect.acquireRelease(deriveKey(password, salt), (key) =>
    Effect.sync(() => {
      key.fill(0);
    }),
  );

export class Vault extends Context.Service<
  Vault,
  {
    readonly exists: Effect.Effect<boolean, VaultError>;
    readonly open: (password: string) => Effect.Effect<ReadonlyArray<Entry>, VaultError>;
    readonly save: (
      entries: ReadonlyArray<Entry>,
      password: string,
    ) => Effect.Effect<void, VaultError>;
  }
>()("pwd-manager/Vault") {
  static layer(path: string) {
    return Layer.effect(
      Vault,
      Effect.gen(function* () {
        const fs = yield* FileSystem.FileSystem;
        const paths = yield* Path.Path;
        const directory = paths.dirname(path);
        const exists = fs.exists(path).pipe(Effect.mapError(vaultError("Could not access vault")));

        const open = Effect.fn("Vault.open")(function* (password: string) {
          const text = yield* fs
            .readFileString(path)
            .pipe(Effect.mapError(vaultError("Could not read vault")));

          const envelope = yield* decodeEnvelope(text).pipe(
            Effect.mapError(vaultError("Vault format is invalid or unsupported")),
          );

          const key = yield* withKey(password, Buffer.from(envelope.salt, "base64"));

          const unlockError = vaultError(
            "Could not unlock vault: wrong master password or damaged vault",
          );

          const plaintext = yield* Effect.try({
            try: () => {
              const decipher = createDecipheriv(
                "aes-256-gcm",
                key,
                Buffer.from(envelope.iv, "base64"),
              );

              decipher.setAuthTag(Buffer.from(envelope.tag, "base64"));

              return Buffer.concat([
                decipher.update(Buffer.from(envelope.ciphertext, "base64")),
                decipher.final(),
              ]).toString("utf8");
            },
            catch: unlockError,
          });

          return yield* decodeVault(plaintext).pipe(
            Effect.mapError(unlockError),
            Effect.map((data) => data.entries),
          );
        }, Effect.scoped);

        const save = Effect.fn("Vault.save")(function* (
          entries: ReadonlyArray<Entry>,
          password: string,
        ) {
          const plaintext = yield* encodeVault({ entries }).pipe(
            Effect.mapError(vaultError("Could not encode vault")),
          );

          const salt = randomBytes(16);
          const iv = randomBytes(12);
          const key = yield* withKey(password, salt);
          const cipher = createCipheriv("aes-256-gcm", key, iv);
          const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);

          const envelope = yield* encodeEnvelope({
            version: 1,
            kdf: "scrypt",
            salt: salt.toString("base64"),
            iv: iv.toString("base64"),
            tag: cipher.getAuthTag().toString("base64"),
            ciphertext: ciphertext.toString("base64"),
          }).pipe(Effect.mapError(vaultError("Could not encode encrypted vault")));

          yield* fs
            .makeDirectory(directory, { recursive: true, mode: 0o700 })
            .pipe(Effect.mapError(vaultError("Could not create vault directory")));

          const tempPath = yield* fs
            .makeTempFileScoped({ directory })
            .pipe(Effect.mapError(vaultError("Could not create temporary vault")));

          yield* fs
            .chmod(tempPath, 0o600)
            .pipe(Effect.mapError(vaultError("Could not secure temporary vault")));
          yield* fs
            .writeFileString(tempPath, `${envelope}\n`)
            .pipe(Effect.mapError(vaultError("Could not write vault")));
          yield* fs
            .rename(tempPath, path)
            .pipe(Effect.mapError(vaultError("Could not replace vault")));
        }, Effect.scoped);

        return Vault.of({ exists, open, save });
      }),
    );
  }
}
