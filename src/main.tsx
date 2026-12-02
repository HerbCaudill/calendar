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
const google = useFixtures ? undefined : connectGoogle(clientId!)
// Snoozed tasks stay fictional on fixtures and empty with Google until the tasks app is connected.
const store = google
  ? createCalendarStore(google.source, { listSnoozedTasks: async () => [] })
  : createCalendarStore(fixtures, fixtures)

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App store={store} defaultGroups={google ? [] : fixtureData.groups} google={google} />
    <UpdateNotice />
  </StrictMode>,
)
