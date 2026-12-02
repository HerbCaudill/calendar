import type { CalendarEvent, Contact } from "./types"

/** Rank people by how many distinct cached event occurrences they attended. */
export function rankGuestHistory(
  /** Events may repeat in day indexes or be copied across calendars. */
  events: Iterable<CalendarEvent>,
): Contact[] {
  const people = new Map<string, { contact: Contact; occurrences: Set<string> }>()
  for (const event of events) {
    const occurrence =
      event.iCalUID && event.recurringEventId
        ? `${event.iCalUID}:${(event.originalStart ?? event.start).getTime()}`
        : (event.iCalUID ?? event.id)
    for (const { email, name, self } of event.attendees ?? []) {
      if (!email || self) continue
      const address = email.toLowerCase()
      const person = people.get(address) ?? { contact: { email }, occurrences: new Set<string>() }
      if (name.toLowerCase() !== address) person.contact.name = name
      person.occurrences.add(occurrence)
      people.set(address, person)
    }
  }
  return [...people.values()]
    .sort(
      (a, b) =>
        b.occurrences.size - a.occurrences.size ||
        (a.contact.name ?? a.contact.email).localeCompare(b.contact.name ?? b.contact.email),
    )
    .map(({ contact }) => contact)
}
