import { contactMatches } from "./contactMatches"
import type { Attendee, Contact } from "./types"

/** Put cached guests first, then append matches from Google Contacts and a manual address. */
export function guestSuggestions(
  /** The typed guest name or email. */
  query: string,
  /** Frequent guests, in order. */
  history: Contact[],
  /** Address book matches for this query. */
  contacts: Contact[],
  /** People already on the event. */
  attendees: Attendee[],
) {
  const used = new Set(attendees.map(({ email }) => email?.toLowerCase()))
  const contactsByAddress = new Map<string, Contact>()
  for (const contact of contacts) {
    const address = contact.email.toLowerCase()
    if (!contactsByAddress.get(address)?.name) contactsByAddress.set(address, contact)
  }

  const matchedHistory = history.flatMap(contact => {
    const match = contactsByAddress.get(contact.email.toLowerCase())
    return match || contactMatches(contact, query)
      ? [{ ...contact, name: match?.name ?? contact.name }]
      : []
  })
  const manual = EMAIL.test(query) ? [{ email: query }] : []
  return [...matchedHistory, ...contactsByAddress.values(), ...manual].filter(({ email }) => {
    const address = email.toLowerCase()
    if (used.has(address)) return false
    used.add(address)
    return true
  })
}

const EMAIL = /^[^\s@"<>(),:;\\]+@[^\s@"<>(),:;\\.]+(?:\.[^\s@"<>(),:;\\.]+)+$/
