import type { Contact } from "./types"

/** Match all typed words against a cached name or email. */
export function contactMatches(
  /** The person to search. */
  contact: Contact,
  /** The query, with outer whitespace removed. */
  query: string,
) {
  const text = `${contact.name ?? ""} ${contact.email}`.toLowerCase()
  return query
    .toLowerCase()
    .split(/\s+/)
    .every(word => text.includes(word))
}
