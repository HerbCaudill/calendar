import type { CalendarStore } from "@/data/createCalendarStore"
import { useSyncExternalStore } from "react"

/** Subscribe to a calendar store's data. */
export function useCalendarData(
  /** The store to read. */
  store: CalendarStore,
) {
  return useSyncExternalStore(store.subscribe, store.getSnapshot)
}
