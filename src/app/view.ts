import type { OpenTui } from "@effect/ui-opentui";
import { Redacted } from "effect";

import { entryFields, entryLabels } from "../domain.ts";
import { groupsFor, selectedEntry, visibleEntries } from "./state.ts";
import type { AppState } from "./state.ts";

const colors = {
  background: "#1e1e2e",
  panel: "#181825",
  border: "#45475a",
  accent: "#89dceb",
  text: "#cdd6f4",
  muted: "#a6adc8",
  error: "#f38ba8",
  selected: "#313244",
};

const centered = {
  flexGrow: 1,
  alignItems: "center",
  justifyContent: "center",
} as const;

const panel = {
  width: "90%",
  maxWidth: 64,
  border: true,
  borderColor: colors.border,
  backgroundColor: colors.panel,
  padding: 2,
  flexDirection: "column",
  gap: 1,
} as const;

const shortcuts = [
  "j / k or ↑ / ↓ Navigate entries",
  "h / l or ← / → Switch group",
  "a Add entry",
  "e Edit entry",
  "c Duplicate entry",
  "r Rename entry",
  "g Move to a group",
  "o Open website",
  "u / y Copy username / password",
  "d Delete entry",
  "v / Space Reveal or hide password",
  "q / Ctrl+C Quit",
];

const prompt = <Msg>(h: OpenTui.H<Msg>, state: AppState) => {
  const input = Redacted.value(state.input);
  const error = state.error ? h.text(state.error).style({ fg: colors.error }) : null;

  const field = (placeholder: string, secret = false) =>
    h.box
      .style({ border: true, borderColor: colors.border, paddingX: 1 })
      .children(
        h
          .text(
            secret && input ? "•".repeat(input.length) : input || placeholder,
            h.span("▌").style({ fg: colors.accent }),
          )
          .style({ fg: colors.text }),
      );

  const heading = (title: string) => h.text(h.b(title)).style({ fg: colors.accent });
  const hint = (text: string) => h.text(text).style({ fg: colors.muted });

  switch (state.screen) {
    case "loading":
      return h.box.style(centered).children(h.text(state.status).style({ fg: colors.muted }));
    case "master-password":
      return h.box
        .style(centered)
        .children(
          h.box
            .style(panel)
            .children(
              heading(state.vaultExists ? "Unlock your vault" : "Create your vault"),
              hint(state.status),
              field("Type master password…", true),
              error,
              hint("Enter to continue · Backspace to edit · Esc to quit"),
            ),
        );
    case "adding":
    case "editing":
      return h.box
        .style(centered)
        .children(
          h.box
            .style(panel)
            .children(
              heading(
                `${state.screen === "editing" ? "Edit entry" : "Add entry"} · ${entryLabels[state.addField]}`,
              ),
              hint(`Field ${entryFields.indexOf(state.addField) + 1} of ${entryFields.length}`),
              field(
                `Enter ${entryLabels[state.addField].toLowerCase()}…`,
                state.addField === "password",
              ),
              error,
              hint("Enter next field · Esc cancels"),
            ),
        );
    case "assign-group":
      return h.box
        .style(centered)
        .children(
          h.box
            .style(panel)
            .children(
              heading(`Move “${selectedEntry(state)?.title ?? ""}” to a group`),
              field("Enter group name…"),
              hint("Enter to save · a new name creates a group · Esc cancels"),
              error,
            ),
        );
    case "rename-entry":
      return h.box
        .style(centered)
        .children(
          h.box
            .style(panel)
            .children(
              heading("Rename entry"),
              field("Enter a title…"),
              hint("Enter to save · Esc cancels"),
              error,
            ),
        );
    case "confirm-delete":
      return h.box
        .style(centered)
        .children(
          h.box
            .style({ ...panel, borderColor: colors.error })
            .children(
              h
                .text(h.b(`Delete “${selectedEntry(state)?.title ?? ""}”?`))
                .style({ fg: colors.error }),
              h.text("Press y to confirm · any other key to cancel").style({ fg: colors.text }),
              error,
            ),
        );
    case "unlocked":
      return null;
  }
};

const help = <Msg>(h: OpenTui.H<Msg>) =>
  h.box
    .key("help")
    .style(centered)
    .children(
      h.box.style({ ...panel, maxWidth: 68, borderColor: colors.accent }).children(
        h.text(h.b("Keyboard shortcuts")).style({ fg: colors.accent }),
        shortcuts.map((shortcut) => h.text(shortcut).style({ fg: colors.text })),
        h.text("Ctrl+H or Esc closes help").style({ fg: colors.muted }),
      ),
    );

const entryList = <Msg>(h: OpenTui.H<Msg>, state: AppState) => {
  const visible = visibleEntries(state);
  const selected = selectedEntry(state);

  const details = selected
    ? [
        ["GROUP", selected.group || "Personal"],
        ["USERNAME", selected.username || "—"],
        ["PASSWORD", state.showPassword ? Redacted.value(selected.password) : "••••••••••••"],
        ["WEBSITE", selected.url || "—"],
        ["NOTES", selected.notes || "—"],
      ]
    : [];

  return h.box
    .key("entries")
    .style({ flexGrow: 1, flexShrink: 1, minHeight: 0, flexDirection: "column" })
    .children(
      h.box.style({ height: 2, flexDirection: "row", gap: 1 }).children(
        h.text("GROUP").style({ fg: colors.muted }),
        groupsFor(state.entries).map((group) =>
          h.box
            .style({
              backgroundColor: group === state.groupFilter ? colors.selected : colors.background,
              paddingX: 1,
            })
            .children(
              h
                .text(group)
                .style({ fg: group === state.groupFilter ? colors.accent : colors.text }),
            ),
        ),
      ),
      h.box
        .style({ flexGrow: 1, flexShrink: 1, minHeight: 0, flexDirection: "row", gap: 1 })
        .children(
          h.box
            .style({
              width: "36%",
              border: true,
              borderColor: colors.border,
              backgroundColor: colors.panel,
              flexDirection: "column",
            })
            .children(
              h.text(h.b(` Entries (${visible.length}) `)).style({ fg: colors.accent }),
              h.scrollbox
                .style({ flexGrow: 1 })
                .focused(true)
                .children(
                  visible.length
                    ? visible.map((entry, index) =>
                        h.box
                          .style({
                            backgroundColor:
                              index === state.selected ? colors.selected : colors.panel,
                            paddingLeft: 1,
                          })
                          .children(
                            h
                              .text(
                                index === state.selected ? "› " : "  ",
                                entry.title || "(untitled)",
                              )
                              .style({
                                fg: index === state.selected ? colors.accent : colors.text,
                              }),
                          ),
                      )
                    : h
                        .text("No entries in this group. Press a to add one.")
                        .style({ fg: colors.muted }),
                ),
            ),
          h.box
            .style({
              flexGrow: 1,
              flexShrink: 1,
              minWidth: 0,
              border: true,
              borderColor: colors.border,
              backgroundColor: colors.panel,
              padding: 1,
              flexDirection: "column",
              gap: 1,
            })
            .children(
              selected
                ? [
                    h.text(h.b(selected.title)).style({ fg: colors.accent }),
                    ...details.flatMap(([label, value]) => [
                      h.text(label ?? "").style({ fg: colors.muted }),
                      h.text(value ?? "").style({ fg: colors.text }),
                    ]),
                  ]
                : h.text("Select an entry to view details.").style({ fg: colors.muted }),
            ),
        ),
    );
};

const footer = <Msg>(h: OpenTui.H<Msg>, state: AppState) => {
  const notification = state.notification;

  if (!notification) {
    return h.box
      .key("status")
      .style({ height: 1 })
      .children(
        h
          .text(state.error ?? state.status)
          .style({ fg: state.error ? colors.error : colors.muted }),
      );
  }

  return h.box
    .key("notification")
    .style({
      height: 3,
      border: true,
      borderColor: notification.type === "error" ? colors.error : colors.accent,
      backgroundColor: colors.panel,
      paddingLeft: 1,
      justifyContent: "center",
    })
    .children(
      h
        .text(notification.type === "error" ? "! " : "✓ ", notification.message)
        .style({ fg: notification.type === "error" ? colors.error : colors.accent }),
    );
};

export const view = <Msg>(h: OpenTui.H<Msg>, state: AppState) =>
  h.box
    .style({
      width: "100%",
      height: "100%",
      flexDirection: "column",
      backgroundColor: colors.background,
      padding: 1,
    })
    .children(
      h.box
        .style({ height: 3, flexDirection: "row", justifyContent: "space-between" })
        .children(
          h
            .text(h.b(" PWD "), h.span("Personal vault").style({ fg: colors.text }))
            .style({ fg: colors.accent }),
          h.text("AES-256-GCM · encrypted at rest").style({ fg: colors.muted }),
        ),
      state.screen === "unlocked"
        ? state.helpOpen
          ? help(h)
          : entryList(h, state)
        : prompt(h, state)?.key(state.screen),
      state.screen === "unlocked" ? footer(h, state) : null,
    );
