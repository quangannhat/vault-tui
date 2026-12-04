import { Redacted, Schema } from "effect";

import { emptyEntry, EntrySchema, entryFields } from "../domain.ts";
import type { Entry } from "../domain.ts";

export const UiEntrySchema = Schema.Struct({
  ...EntrySchema.fields,
  password: Schema.Redacted(Schema.String),
});

type UiEntry = typeof UiEntrySchema.Type;

export const protectEntry = (entry: Entry): UiEntry => ({
  ...entry,
  password: Redacted.make(entry.password),
});

export const exposeEntry = (entry: UiEntry): Entry => ({
  ...entry,
  password: Redacted.value(entry.password),
});

export const AppStateSchema = Schema.Struct({
  screen: Schema.Literals([
    "loading",
    "master-password",
    "unlocked",
    "adding",
    "editing",
    "assign-group",
    "rename-entry",
    "confirm-delete",
  ]),
  vaultExists: Schema.Boolean,
  entries: Schema.Array(UiEntrySchema),
  selected: Schema.Finite,
  groupFilter: Schema.String,
  showPassword: Schema.Boolean,
  input: Schema.Redacted(Schema.String),
  addEntry: UiEntrySchema,
  addField: Schema.Literals(entryFields),
  status: Schema.String,
  error: Schema.NullOr(Schema.String),
  notification: Schema.NullOr(
    Schema.Struct({
      id: Schema.Finite,
      message: Schema.String,
      type: Schema.Literals(["success", "error"]),
    }),
  ),
  notificationId: Schema.Finite,
  masterPassword: Schema.Redacted(Schema.String),
  helpOpen: Schema.Boolean,
  busy: Schema.Boolean,
  quitRequested: Schema.Boolean,
});

export type AppState = typeof AppStateSchema.Type;

export const withNotification = (
  state: AppState,
  message: string,
  type: "success" | "error" = "success",
): AppState => ({
  ...state,
  status: message,
  error: type === "error" ? message : null,
  notificationId: state.notificationId + 1,
  notification: { id: state.notificationId + 1, message, type },
});

export const allGroupsFilter = "All groups";

export const initialState: AppState = {
  screen: "loading",
  vaultExists: false,
  entries: [],
  selected: 0,
  groupFilter: allGroupsFilter,
  showPassword: false,
  input: Redacted.make(""),
  addEntry: protectEntry(emptyEntry()),
  addField: "title",
  status: "Loading vault…",
  error: null,
  notification: null,
  notificationId: 0,
  masterPassword: Redacted.make(""),
  helpOpen: false,
  busy: true,
  quitRequested: false,
};

export const groupsFor = (entries: ReadonlyArray<UiEntry>): ReadonlyArray<string> => [
  allGroupsFilter,
  ...new Set(entries.map((entry) => entry.group?.trim() || "Personal")),
];

export const visibleEntries = (state: AppState): ReadonlyArray<UiEntry> =>
  state.groupFilter === allGroupsFilter
    ? state.entries
    : state.entries.filter((entry) => (entry.group?.trim() || "Personal") === state.groupFilter);

export const selectedEntry = (state: AppState): UiEntry | undefined =>
  visibleEntries(state)[state.selected];
