import type { DisplayMode, Group } from "@/data/types"
import { useCallback, useEffect, useState } from "react"

/** Keep display settings in local storage. */
export function useSettings(
  /** Groups to start with when nothing is stored. */
  defaultGroups: Group[],
) {
  const [settings, setSettings] = useState<Settings>(() => ({
    ...defaults(defaultGroups),
    ...read(),
  }))

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(settings))
    } catch {
      // Storage can be unavailable in private windows; settings then last for the session.
    }
  }, [settings])

  const update = useCallback(
    (
      /** Changes to apply. */
      changes: Partial<Settings>,
    ) => setSettings(previous => ({ ...previous, ...changes })),
    [],
  )
  const setMode = useCallback(
    (
      /** Calendar or group ID. */
      id: string,
      /** New mode. */
      mode: DisplayMode,
      /** Set a calendar's pin alongside its mode. Groups leave this unset. */
      { pinned }: { pinned?: boolean } = {},
    ) =>
      setSettings(previous => ({
        ...previous,
        modes: { ...previous.modes, [id]: mode },
        calendarPins:
          pinned === undefined ? previous.calendarPins : { ...previous.calendarPins, [id]: pinned },
      })),
    [],
  )
  return { settings, update, setMode }
}

/** Read stored settings, if any. */
const read = (): Partial<Settings> => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}")
  } catch {
    return {}
  }
}

/** Settings before Herb changes anything. */
const defaults = (groups: Group[]): Settings => ({
  view: "week",
  phoneView: "three",
  modes: { "holidays-us": "hidden", team: "busy", family: "hidden" },
  calendarPins: {},
  groups,
  showTasks: true,
  showWeather: true,
})

const KEY = "calendar:settings"

/** The calendar's views. */
export type View = "day" | "week" | "month" | "agenda"

/** The phone also offers a rolling three-day grid. */
export type PhoneView = View | "three"

/** Persisted display settings. */
export type Settings = {
  /** The current view. */
  view: View
  /** Remember the phone view independently of the desktop. */
  phoneView: PhoneView
  /** Display mode per calendar or group ID. */
  modes: Record<string, DisplayMode>
  /** Explicit pin choices by calendar ID. Calendars without a choice start pinned if visible. */
  calendarPins: Record<string, boolean>
  /** User-defined groups. */
  groups: Group[]
  /** Whether snoozed tasks show. */
  showTasks: boolean
  /** Whether to show forecasts. */
  showWeather: boolean
}
