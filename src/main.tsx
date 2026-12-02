import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import "./index.css"
import "./mobile.css"
import { App } from "./App"
import { UpdateNotice } from "./components/UpdateNotice"
import { createCalendarStore } from "./data/createCalendarStore"
import { createFixtureSource } from "./data/fixtures/createFixtureSource"
import { fixtureData } from "./data/fixtures/fixtureData"
import { connectGoogle } from "./data/google/connectGoogle"
import { preventPageZoom } from "./lib/preventPageZoom"

preventPageZoom()

// Without a Google client ID, or with ?fixtures in the URL, the app shows the mockups' fictional week.
const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined
const useFixtures = !clientId || new URLSearchParams(location.search).has("fixtures")
const fixtures = createFixtureSource()
const google = useFixtures ? undefined : connectGoogle()
const store = google
  ? // Snoozed tasks are off with Google until the calendar can reach the tasks app without a local server.
    createCalendarStore(google.source)
  : createCalendarStore(fixtures, fixtures)

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App store={store} defaultGroups={google ? [] : fixtureData.groups} google={google} />
    <UpdateNotice />
  </StrictMode>,
)
