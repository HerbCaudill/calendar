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
      { keys: ["←", "→"], label: "Previous or next day, week or month" },
      { keys: ["⌘/"], label: "Keyboard shortcuts" },
    ],
  },
  {
    name: "Agenda",
    items: [
      { keys: ["↑", "↓"], label: "Previous or next event" },
      { keys: ["⌘J"], label: "Join the selected event's video call" },
      { keys: ["Esc"], label: "Close the event" },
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
