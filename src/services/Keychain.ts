import { Context, Effect, Layer, Schema } from "effect";

const service = "com.pwd-manager";
const name = "default-vault";

export class KeychainError extends Schema.TaggedError<
  KeychainError,
  { readonly brand: unique symbol }
>()("KeychainError", {
  message: Schema.String,
  cause: Schema.Defect(),
}) {}

export class Keychain extends Context.Service<
  Keychain,
  {
    readonly get: Effect.Effect<string | null, KeychainError>;
    readonly set: (password: string) => Effect.Effect<void, KeychainError>;
    readonly delete: Effect.Effect<void, KeychainError>;
  }
>()("pwd-manager/Keychain") {
  static readonly layer = Layer.succeed(
    Keychain,
    Keychain.of({
      get: Effect.tryPromise({
        try: () => Bun.secrets.get({ service, name }),
        catch: (cause) => new KeychainError({ message: "Could not read the OS keychain", cause }),
      }),
      set: Effect.fn("Keychain.set")(function* (password: string) {
        yield* Effect.tryPromise({
          try: () => Bun.secrets.set({ service, name, value: password }),
          catch: (cause) =>
            new KeychainError({ message: "Could not save password to the OS keychain", cause }),
        });
      }),
      delete: Effect.tryPromise({
        try: () => Bun.secrets.delete({ service, name }),
        catch: (cause) =>
          new KeychainError({ message: "Could not remove password from the OS keychain", cause }),
      }).pipe(Effect.asVoid),
    }),
  );
}
