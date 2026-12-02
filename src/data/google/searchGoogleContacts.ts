import type { ContactSearchResult } from "../types"

/** Search Google Contacts through the calendar's authenticated server route. */
export async function searchGoogleContacts(
  /** The typed name or address, or an empty string to warm the People search cache. */
  query: string,
  /** Cancels a lookup once the field moves on. */
  signal?: AbortSignal,
): Promise<ContactSearchResult> {
  const response = await fetch("/api/google/contacts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
    signal,
  })
  if (response.status === 401)
    return { contacts: [], notice: "Sign in to Calendar again and allow Google Contacts access." }
  if (!response.ok) throw new Error(`Google Contacts search failed (${response.status})`)
  return response.json()
}
