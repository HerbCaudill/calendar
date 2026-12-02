import { get, set } from "idb-keyval"
import { createGoogleApi } from "./createGoogleApi"
import { createGoogleAuth } from "./createGoogleAuth"
import { createGoogleSource } from "./createGoogleSource"
import { searchGoogleContacts } from "./searchGoogleContacts"

/** Connect to Google Calendar: a sign-in session and a source cached in IndexedDB. */
export function connectGoogle() {
  const auth = createGoogleAuth()
  const source = {
    ...createGoogleSource({ api: createGoogleApi(auth.getToken), cache: { get, set } }),
    searchContacts: searchGoogleContacts,
  }
  return { auth, source }
}
