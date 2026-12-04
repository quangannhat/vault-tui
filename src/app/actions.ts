import { BunFileSystem, BunPath } from "@effect/platform-bun";
import { homedir } from "node:os";
import { join } from "node:path";
import { Effect, Exit, Layer, Redacted, Schema } from "effect";
import { entryFields, emptyEntry } from "../domain.ts";
import type { Entry } from "../domain.ts";
import type { BrowserError } from "../services/Browser.ts";
import type { ClipboardError } from "../services/Clipboard.ts";
import type { VaultError } from "../services/Vault.ts";
import { Browser } from "../services/Browser.ts";
import { Clipboard } from "../services/Clipboard.ts";
import { Keychain } from "../services/Keychain.ts";
import { Vault } from "../services/Vault.ts";
import {
  allGroupsFilter,
  exposeEntry,
  protectEntry,
  groupsFor,
  selectedEntry,
  visibleEntries,
  withNotification,
} from "./state.ts";
import type { AppState } from "./state.ts";

export const appLayer = Layer.mergeAll(
  Vault.layer(join(homedir(), ".config", "pwd-manager", "vault.json")).pipe(
    Layer.provide([BunFileSystem.layer, BunPath.layer]),
  ),
  Clipboard.layer,
  Browser.layer,
  Keychain.layer,
);

const withError = (state: AppState, error: VaultError | BrowserError | ClipboardError) =>
  withNotification(
    {
      ...state,
      screen: state.screen === "loading" ? "master-password" : state.screen,
      input: state.screen === "master-password" ? Redacted.make("") : state.input,
    },
    error.message,
    "error",
  );

const initialize = (state: AppState) =>
  Effect.gen(function* () {
    const vault = yield* Vault;
    const vaultExists = yield* vault.exists;
    const keychain = yield* Keychain;
    const savedPassword = yield* keychain.get.pipe(Effect.orElseSucceed(() => null));

    if (vaultExists && savedPassword) {
      const opened = yield* vault.open(savedPassword).pipe(Effect.exit);

      if (Exit.isSuccess(opened)) {
        return withNotification(
          {
            ...state,
            screen: "unlocked",
            vaultExists: true,
            entries: opened.value.map(protectEntry),
            input: Redacted.make(""),
            masterPassword: Redacted.make(savedPassword),
          },
          "Vault unlocked from OS keychain",
        );
      }

      yield* keychain.delete.pipe(Effect.ignore);
    }

    return {
      ...state,
      screen: "master-password" as const,
      vaultExists,
      status: vaultExists
        ? "Enter your master password"
        : "Create a master password (12+ characters)",
    };
  }).pipe(Effect.orElseSucceed((error) => withError(state, error)));

const unlock = (state: AppState) =>
  Effect.gen(function* () {
    const password = Redacted.value(state.input);

    if (!state.vaultExists && password.length < 12) {
      return {
        ...state,
        input: Redacted.make(""),
        error: "Master password must be at least 12 characters",
      };
    }

    const vault = yield* Vault;
    let entries: ReadonlyArray<Entry> = [];

    if (state.vaultExists) {
      entries = yield* vault.open(password);
    } else {
      yield* vault.save(entries, password);
    }

    const keychain = yield* Keychain;

    const saved = yield* keychain.set(password).pipe(
      Effect.as(true),
      Effect.orElseSucceed(() => false),
    );

    const message = saved
      ? state.vaultExists
        ? "Vault unlocked · password saved in OS keychain"
        : "Vault created · password saved in OS keychain"
      : state.vaultExists
        ? "Vault unlocked"
        : "Encrypted vault created";

    return withNotification(
      {
        ...state,
        screen: "unlocked",
        vaultExists: true,
        entries: entries.map(protectEntry),
        input: Redacted.make(""),
        masterPassword: Redacted.make(password),
      },
      message,
    );
  }).pipe(Effect.orElseSucceed((error) => withError(state, error)));

const addEntry = (state: AppState) =>
  Effect.gen(function* () {
    const groupedEntry = { ...state.addEntry, group: state.addEntry.group?.trim() || "Personal" };
    const entries = [...state.entries, groupedEntry];
    const vault = yield* Vault;
    yield* vault.save(entries.map(exposeEntry), Redacted.value(state.masterPassword));

    return withNotification(
      {
        ...state,
        screen: "unlocked",
        entries,
        groupFilter: allGroupsFilter,
        selected: entries.length - 1,
        addEntry: protectEntry(emptyEntry()),
        addField: entryFields[0],
        input: Redacted.make(""),
      },
      `Created “${groupedEntry.title}”`,
    );
  }).pipe(Effect.orElseSucceed((error) => withError(state, error)));

const updateSelectedEntry = (state: AppState) =>
  Effect.gen(function* () {
    const selected = selectedEntry(state);
    const updatedEntry = state.addEntry;
    const title = updatedEntry.title.trim();

    if (!selected) {
      return state;
    }

    if (!title) {
      return { ...state, error: "Title is required" };
    }

    const updated = { ...updatedEntry, title, group: updatedEntry.group?.trim() || "Personal" };
    const entries = state.entries.map((entry) => (entry === selected ? updated : entry));

    const groupFilter =
      state.groupFilter !== allGroupsFilter && state.groupFilter !== updated.group
        ? updated.group
        : state.groupFilter;

    const nextState = { ...state, entries, groupFilter };
    const vault = yield* Vault;
    yield* vault.save(entries.map(exposeEntry), Redacted.value(state.masterPassword));

    return withNotification(
      {
        ...nextState,
        screen: "unlocked",
        selected: Math.max(0, visibleEntries(nextState).indexOf(updated)),
        addEntry: protectEntry(emptyEntry()),
        addField: entryFields[0],
        input: Redacted.make(""),
      },
      `Updated “${updated.title}”`,
    );
  }).pipe(Effect.orElseSucceed((error) => withError(state, error)));

const deleteSelected = (state: AppState) =>
  Effect.gen(function* () {
    const selected = selectedEntry(state);

    if (!selected) {
      return state;
    }

    const entries = state.entries.filter((entry) => entry !== selected);
    const vault = yield* Vault;
    yield* vault.save(entries.map(exposeEntry), Redacted.value(state.masterPassword));

    const groupFilter =
      state.groupFilter !== allGroupsFilter && !groupsFor(entries).includes(state.groupFilter)
        ? allGroupsFilter
        : state.groupFilter;

    const nextState = { ...state, entries, groupFilter };

    return withNotification(
      {
        ...nextState,
        screen: "unlocked",
        selected: Math.max(0, Math.min(state.selected, visibleEntries(nextState).length - 1)),
      },
      `Deleted “${selected.title}”`,
    );
  }).pipe(Effect.orElseSucceed((error) => withError(state, error)));

const moveSelectedToGroup = (state: AppState) =>
  Effect.gen(function* () {
    const selected = selectedEntry(state);

    if (!selected) {
      return state;
    }

    const group = Redacted.value(state.input).trim() || "Personal";
    const moved = { ...selected, group };
    const entries = state.entries.map((entry) => (entry === selected ? moved : entry));
    const vault = yield* Vault;
    yield* vault.save(entries.map(exposeEntry), Redacted.value(state.masterPassword));
    const nextState = { ...state, entries, groupFilter: group };

    return withNotification(
      {
        ...nextState,
        screen: "unlocked",
        selected: Math.max(0, visibleEntries(nextState).indexOf(moved)),
        input: Redacted.make(""),
      },
      `Moved “${selected.title}” to ${group}`,
    );
  }).pipe(Effect.orElseSucceed((error) => withError(state, error)));

const renameSelected = (state: AppState) =>
  Effect.gen(function* () {
    const selected = selectedEntry(state);
    const normalizedTitle = Redacted.value(state.input).trim();

    if (!selected) {
      return state;
    }

    if (!normalizedTitle) {
      return { ...state, error: "Title cannot be empty" };
    }

    const renamed = { ...selected, title: normalizedTitle };
    const entries = state.entries.map((entry) => (entry === selected ? renamed : entry));
    const vault = yield* Vault;
    yield* vault.save(entries.map(exposeEntry), Redacted.value(state.masterPassword));

    return withNotification(
      {
        ...state,
        screen: "unlocked",
        entries,
        input: Redacted.make(""),
      },
      `Renamed to “${renamed.title}”`,
    );
  }).pipe(Effect.orElseSucceed((error) => withError(state, error)));

const duplicateSelected = (state: AppState) =>
  Effect.gen(function* () {
    const selected = selectedEntry(state);

    if (!selected) {
      return state;
    }

    const baseTitle = `${selected.title} (copy)`;
    let title = baseTitle;
    let suffix = 2;

    while (state.entries.some((entry) => entry.title === title)) {
      title = `${baseTitle} ${suffix}`;
      suffix++;
    }

    const duplicate = { ...selected, title };
    const entries = [...state.entries, duplicate];
    const vault = yield* Vault;
    yield* vault.save(entries.map(exposeEntry), Redacted.value(state.masterPassword));
    const nextState = { ...state, entries };

    return withNotification(
      {
        ...nextState,
        screen: "unlocked",
        selected: visibleEntries(nextState).length - 1,
      },
      `Created “${title}”`,
    );
  }).pipe(Effect.orElseSucceed((error) => withError(state, error)));

const copySelected = (state: AppState) =>
  Effect.gen(function* () {
    const selected = selectedEntry(state);

    if (!selected) {
      return state;
    }

    const clipboard = yield* Clipboard;
    yield* clipboard.copy(Redacted.value(selected.password));

    return withNotification(state, "Password copied · clipboard clears in 30s");
  }).pipe(Effect.orElseSucceed((error) => withError(state, error)));

const copySelectedUsername = (state: AppState) =>
  Effect.gen(function* () {
    const selected = selectedEntry(state);

    if (!selected?.username) {
      return { ...state, status: "Selected entry has no username", error: null };
    }

    const clipboard = yield* Clipboard;
    yield* clipboard.copy(selected.username);

    return withNotification(state, "Username copied · clipboard clears in 30s");
  }).pipe(Effect.orElseSucceed((error) => withError(state, error)));

const openSelectedWebsite = (state: AppState) =>
  Effect.gen(function* () {
    const selected = selectedEntry(state);

    if (!selected?.url.trim()) {
      return { ...state, status: "Selected entry has no website link", error: null };
    }

    const browser = yield* Browser;
    yield* browser.open(selected.url.trim());

    return withNotification(state, "Opened website");
  }).pipe(Effect.orElseSucceed((error) => withError(state, error)));

const quit = (state: AppState) =>
  Effect.gen(function* () {
    const clipboard = yield* Clipboard;
    yield* clipboard.clear.pipe(Effect.ignore);

    return {
      ...state,
      entries: [],
      addEntry: protectEntry(emptyEntry()),
      input: Redacted.make(""),
      masterPassword: Redacted.make(""),
    };
  });

export const ActionSchema = Schema.Literals([
  "initialize",
  "unlock",
  "addEntry",
  "updateSelectedEntry",
  "deleteSelected",
  "moveSelectedToGroup",
  "renameSelected",
  "duplicateSelected",
  "copySelected",
  "copySelectedUsername",
  "openSelectedWebsite",
  "quit",
]);

const actionHandlers = {
  initialize,
  unlock,
  addEntry,
  updateSelectedEntry,
  deleteSelected,
  moveSelectedToGroup,
  renameSelected,
  duplicateSelected,
  copySelected,
  copySelectedUsername,
  openSelectedWebsite,
  quit,
};

export type Action = typeof ActionSchema.Type;

export type ActionServices = Vault | Keychain | Clipboard | Browser;

export const actions: Record<
  Action,
  (state: AppState) => Effect.Effect<AppState, never, ActionServices>
> = actionHandlers;
