/** Search saved and other contacts in parallel, keeping either result if the other fails. */
export async function searchPeople(
  /** Google access token from the calendar's session. */
  token: string,
  /** Name or email prefix. An empty string warms Google's search cache. */
  query: string,
) {
  const results = await Promise.allSettled(
    PEOPLE_PATHS.map(async path => {
      const url = new URL(path, "https://people.googleapis.com")
      url.search = new URLSearchParams({
        query,
        readMask: "names,emailAddresses",
        pageSize: "30",
      }).toString()
      const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
      if (!response.ok) {
        const body = (await response.json()) as PeopleError
        return { reason: body.error?.details?.find(detail => detail.reason)?.reason ?? "unknown" }
      }
      const body = (await response.json()) as PeopleResponse
      return {
        contacts: (body.results ?? []).flatMap(({ person }) => {
          const names = person?.names ?? []
          const name =
            names.find(entry => entry.metadata?.primary)?.displayName ?? names[0]?.displayName
          return (person?.emailAddresses ?? []).flatMap(({ value }) =>
            value ? [{ name, email: value }] : [],
          )
        }),
      }
    }),
  )

  const reasons = results.flatMap(result => {
    if (result.status === "rejected") return ["unknown"]
    return result.value.reason ? [result.value.reason] : []
  })
  const notice = reasons.includes("SERVICE_DISABLED")
    ? "Enable the People API in the calendar’s Google Cloud project to search Google Contacts."
    : reasons.includes("ACCESS_TOKEN_SCOPE_INSUFFICIENT")
      ? "Sign in to Calendar again and allow Google Contacts access."
      : reasons.length
        ? "Some Google Contacts results are unavailable. Try again."
        : undefined
  const contacts = results.flatMap(result =>
    result.status === "fulfilled" ? (result.value.contacts ?? []) : [],
  )
  return { contacts, notice }
}

const PEOPLE_PATHS = ["/v1/people:searchContacts", "/v1/otherContacts:search"]

/** Contact fields requested from Google People API. */
type PeopleResponse = {
  /** People matching the query. */
  results?: {
    /** A matching contact. */
    person?: {
      /** Display names. */
      names?: {
        /** The formatted name. */
        displayName?: string
        /** Whether this is the primary name. */
        metadata?: { primary?: boolean }
      }[]
      /** Invitation addresses. */
      emailAddresses?: { value?: string }[]
    }
  }[]
}

/** Error details returned by Google People API. */
type PeopleError = {
  /** The API error. */
  error?: {
    /** Machine-readable details. */
    details?: { reason?: string }[]
  }
}
