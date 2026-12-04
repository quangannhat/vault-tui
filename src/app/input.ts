import { Redacted, Schema } from "effect";

import { emptyEntry, entryFields } from "../domain.ts";
import type { Action } from "./actions.ts";
import {
  allGroupsFilter,
  groupsFor,
  protectEntry,
  selectedEntry,
  visibleEntries,
} from "./state.ts";
import type { AppState } from "./state.ts";

export const KeySchema = Schema.Struct({
  key: Schema.String,
  sequence: Schema.String,
  ctrl: Schema.Boolean,
  meta: Schema.Boolean,
});

type Key = typeof KeySchema.Type;

type InputResult = { readonly state: AppState; readonly action?: Action };

const isEditingEntry = (state: AppState) => state.screen === "adding" || state.screen === "editing";

const acceptsInput = (state: AppState) =>
  isEditingEntry(state) ||
  state.screen === "master-password" ||
  state.screen === "assign-group" ||
  state.screen === "rename-entry";

export const paste = (state: AppState, text: Redacted.Redacted<string>): AppState => {
  if (state.busy || !acceptsInput(state)) {
    return state;
  }

  const pasted = Redacted.value(text).replaceAll(/[\r\n]/g, "");

  return pasted
    ? { ...state, input: Redacted.make(Redacted.value(state.input) + pasted), error: null }
    : state;
};

const submitInput = (state: AppState): InputResult => {
  if (state.screen === "master-password") {
    return { state, action: "unlock" };
  }

  if (state.screen === "assign-group") {
    return { state, action: "moveSelectedToGroup" };
  }

  if (state.screen === "rename-entry") {
    return { state, action: "renameSelected" };
  }

  const value = Redacted.value(state.input);

  const draft =
    state.addField === "password"
      ? { ...state.addEntry, password: state.input }
      : { ...state.addEntry, [state.addField]: value };

  const nextField = entryFields[entryFields.indexOf(state.addField) + 1];

  if (nextField) {
    return {
      state: {
        ...state,
        addEntry: draft,
        addField: nextField,
        input: nextField === "password" ? draft.password : Redacted.make(draft[nextField] ?? ""),
        error: null,
      },
    };
  }

  if (!draft.title.trim()) {
    return {
      state: {
        ...state,
        addEntry: draft,
        addField: "title",
        input: Redacted.make(""),
        error: "Title is required",
      },
    };
  }

  return {
    state: { ...state, addEntry: draft },
    action: state.screen === "editing" ? "updateSelectedEntry" : "addEntry",
  };
};

const editInput = (state: AppState, key: string, character: string): InputResult => {
  if (key === "escape") {
    if (state.screen === "master-password") {
      return { state, action: "quit" };
    }

    return {
      state: {
        ...state,
        screen: "unlocked",
        input: Redacted.make(""),
        addEntry: protectEntry(emptyEntry()),
        error: null,
      },
    };
  }

  if (key === "return" || key === "enter") {
    return submitInput(state);
  }

  if (key === "backspace" || character) {
    const input = Redacted.value(state.input);

    return {
      state: {
        ...state,
        input: Redacted.make(key === "backspace" ? input.slice(0, -1) : input + character),
        error: null,
      },
    };
  }

  return { state };
};

const moveSelection = (state: AppState, direction: number): AppState => {
  const count = visibleEntries(state).length;

  return { ...state, selected: count ? (state.selected + direction + count) % count : 0 };
};

const moveGroup = (state: AppState, direction: number): AppState => {
  const groups = groupsFor(state.entries);
  const index = Math.max(0, groups.indexOf(state.groupFilter));
  const next = (index + direction + groups.length) % groups.length;

  return { ...state, groupFilter: groups[next] ?? allGroupsFilter, selected: 0 };
};

const unlockedKey = (state: AppState, key: string): InputResult => {
  const selected = selectedEntry(state);

  switch (key) {
    case "j":
    case "down":
      return { state: moveSelection(state, 1) };
    case "k":
    case "up":
      return { state: moveSelection(state, -1) };
    case "h":
    case "left":
      return { state: moveGroup(state, -1) };
    case "l":
    case "right":
      return { state: moveGroup(state, 1) };
    case "v":
    case "space":
      return { state: { ...state, showPassword: !state.showPassword } };
    case "y":
      return { state, action: "copySelected" };
    case "u":
      return { state, action: "copySelectedUsername" };
    case "o":
      return { state, action: "openSelectedWebsite" };
    case "c":
      return selected ? { state, action: "duplicateSelected" } : { state };
    case "a":
      return {
        state: {
          ...state,
          screen: "adding",
          addEntry: protectEntry(emptyEntry()),
          addField: "title",
          input: Redacted.make(""),
          error: null,
        },
      };
    case "e":
      return selected
        ? {
            state: {
              ...state,
              screen: "editing",
              addEntry: { ...selected, group: selected.group || "Personal" },
              addField: "title",
              input: Redacted.make(selected.title),
              error: null,
            },
          }
        : { state };
    case "d":
      return selected ? { state: { ...state, screen: "confirm-delete" } } : { state };
    case "g":
      return selected
        ? {
            state: {
              ...state,
              screen: "assign-group",
              input: Redacted.make(selected.group || "Personal"),
              error: null,
            },
          }
        : { state };
    case "r":
      return selected
        ? {
            state: {
              ...state,
              screen: "rename-entry",
              input: Redacted.make(selected.title),
              error: null,
            },
          }
        : { state };
    default:
      return { state };
  }
};

export const press = (state: AppState, event: Key): InputResult => {
  const { key, ctrl, meta, sequence } = event;

  if (ctrl && key === "c") {
    return state.busy ? { state: { ...state, quitRequested: true } } : { state, action: "quit" };
  }

  if (state.busy) {
    return { state };
  }

  if (state.screen === "unlocked" && (key === "q" || (key === "escape" && !state.helpOpen))) {
    return { state, action: "quit" };
  }

  if (
    state.screen === "unlocked" &&
    ((ctrl && key === "h") || (state.helpOpen && key === "escape"))
  ) {
    return { state: { ...state, helpOpen: !state.helpOpen } };
  }

  const character = !ctrl && !meta && sequence.length === 1 ? sequence : "";

  if (acceptsInput(state)) {
    return ctrl && key === "u"
      ? { state: { ...state, input: Redacted.make(""), error: null } }
      : editInput(state, key, character);
  }

  if (state.screen === "confirm-delete") {
    return character.toLowerCase() === "y"
      ? { state, action: "deleteSelected" }
      : { state: { ...state, screen: "unlocked", status: "Delete cancelled" } };
  }

  return state.screen === "unlocked" && !state.helpOpen && !ctrl && !meta
    ? unlockedKey(state, key)
    : { state };
};
