import { weatherShortcut } from "./constants"

/** Every keyboard shortcut, grouped by where it works, for the reference and hints. */
export const shortcuts: ShortcutGroup[] = [
  {
    name: "Anywhere",
    items: [
      { keys: ["D"], label: "Day view" },
      { keys: ["W"], label: "Week view" },
      { keys: ["M"], label: "Month view" },
      { keys: ["A"], label: "Agenda view" },
      { keys: ["T"], label: "Go to today" },
      { keys: ["P", "←"], label: "Previous day, week or month" },
      { keys: ["N", "→"], label: "Next day, week or month" },
      { keys: ["C"], label: "New event" },
      { keys: ["⌘/"], label: "Keyboard shortcuts" },
    ],
  },
  {
    name: "Day and week views",
    items: [{ keys: [weatherShortcut.toUpperCase()], label: "Weather forecast" }],
  },
  {
    name: "Focused calendar in the sidebar",
    items: [{ keys: ["⇧F10"], label: "Open the calendar menu" }],
  },
  {
    name: "Selected event",
    items: [
      { keys: ["↑", "↓"], label: "Previous or next event, in the agenda" },
      { keys: ["E"], label: "Edit" },
      { keys: ["⌫"], label: "Delete" },
      { keys: ["⌘J"], label: "Join the video call" },
      { keys: ["Esc"], label: "Close" },
    ],
  },
  {
    name: "Dragging in the week and day views",
    items: [
      { keys: ["⌘"], label: "Snap to 5 minutes instead of 15" },
      { keys: ["⇧"], label: "Snap to 1 minute" },
    ],
  },
]

/** Shortcuts that work in one context. */
export type ShortcutGroup = {
  /** Context name. */
  name: string
  /** Shortcuts. */
  items: {
    /** Keys, each shown as a key cap. */
    keys: string[]
    /** What the shortcut does. */
    label: string
  }[]
}
