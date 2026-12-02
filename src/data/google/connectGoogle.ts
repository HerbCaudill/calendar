import { get, set } from "idb-keyval"
import { createGoogleApi } from "./createGoogleApi"
import { createGoogleAuth } from "./createGoogleAuth"
import { createGoogleSource } from "./createGoogleSource"

/** Connect to Google Calendar: a sign-in session and a source cached in IndexedDB. */
export function connectGoogle(
  /** The web OAuth client ID. */
  clientId: string,
) {
  const auth = createGoogleAuth(clientId)
  const source = createGoogleSource({ api: createGoogleApi(auth.getToken), cache: { get, set } })
  return { auth, source }
}
