import type { CalendarStore } from "@/data/createCalendarStore"
import { guestSuggestions } from "@/data/guestSuggestions"
import type { Attendee, Contact, ContactSearchResult } from "@/data/types"
import { useEffect, useRef, useState } from "react"

/** Search local guest history immediately and the address book after the user pauses typing. */
export function useGuestSuggestions(
  /** Guest history and contact lookup. */
  store: GuestLookup,
  /** Current guest search text. */
  query: string,
  /** People already on the event. */
  attendees: Attendee[],
) {
  const [history, setHistory] = useState<Contact[]>([])
  const [result, setResult] = useState<(ContactSearchResult & { query: string }) | null>(null)
  const warmup = useRef<Promise<unknown> | null>(null)
  const historyRequested = useRef(false)
  const { frequentGuests, searchContacts } = store

  /** Prepare both sources when the field first gets focus. */
  const prepare = () => {
    if (!historyRequested.current) {
      historyRequested.current = true
      void frequentGuests().then(setHistory)
    }
    if (searchContacts) warmup.current ??= searchContacts("").catch(() => undefined)
  }

  useEffect(() => {
    if (!query || !searchContacts) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      await warmup.current
      if (controller.signal.aborted) return
      try {
        const found = await searchContacts(query, controller.signal)
        if (!controller.signal.aborted) setResult({ ...found, query })
      } catch {
        if (!controller.signal.aborted)
          setResult({ contacts: [], query, notice: "Google Contacts is unavailable. Try again." })
      }
    }, 200)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [query, searchContacts])

  const matches = result?.query === query ? result : null
  const pending = Boolean(query && searchContacts && !matches)
  const suggestions = guestSuggestions(query, history, matches?.contacts ?? [], attendees)
  return { suggestions, pending, notice: matches?.notice, prepare }
}

/** Guest search dependencies supplied by the calendar's data layer. */
export type GuestLookup = Pick<CalendarStore, "frequentGuests" | "searchContacts">
