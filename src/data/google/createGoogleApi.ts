import { GoogleApiError } from "./GoogleApiError"

/** Create a small client for the Google Calendar API that adds the access token to each request. */
export function createGoogleApi(
  /** Get a current access token. */
  getToken: () => Promise<string>,
) {
  const request = async <T>(method: string, path: string, params?: Params, body?: unknown) => {
    const query = params ? `?${new URLSearchParams(clean(params))}` : ""
    const response = await fetch(`${BASE}${path}${query}`, {
      method,
      headers: {
        Authorization: `Bearer ${await getToken()}`,
        ...(body !== undefined && { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    if (!response.ok) {
      const detail = await response.json().catch(() => ({}))
      throw new GoogleApiError(response.status, detail?.error?.message ?? response.statusText)
    }
    return (response.status === 204 ? undefined : await response.json()) as T
  }
  return {
    /** GET a resource. */
    get: <T>(path: string, params?: Params) => request<T>("GET", path, params),
    /** POST a body. */
    post: <T>(path: string, body: unknown, params?: Params) =>
      request<T>("POST", path, params, body),
    /** PATCH a resource. */
    patch: <T>(path: string, body: unknown, params?: Params) =>
      request<T>("PATCH", path, params, body),
    /** DELETE a resource. */
    delete: (path: string, params?: Params) => request<void>("DELETE", path, params),
  }
}

/** Drop undefined parameters. */
const clean = (params: Params) =>
  Object.fromEntries(
    Object.entries(params).flatMap(([key, value]) =>
      value === undefined ? [] : [[key, String(value)]],
    ),
  )

const BASE = "https://www.googleapis.com/calendar/v3"

/** Query parameters. */
type Params = Record<string, string | number | boolean | undefined>

/** A Google Calendar API client. */
export type GoogleApi = ReturnType<typeof createGoogleApi>
