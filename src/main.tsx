import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import "./index.css"
import "./mobile.css"
import { App } from "./App"
import { UpdateNotice } from "./components/UpdateNotice"
import { createCalendarStore } from "./data/createCalendarStore"
import { fixtureData } from "./data/fixtures/fixtureData"
import { createFixtureSource } from "./data/fixtures/createFixtureSource"
import { preventPageZoom } from "./lib/preventPageZoom"

preventPageZoom()

// Fixtures stand in for Google Calendar and the tasks app until those are connected.
const fixtures = createFixtureSource()
const store = createCalendarStore(fixtures, fixtures)

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App store={store} defaultGroups={fixtureData.groups} />
    <UpdateNotice />
  </StrictMode>,
)
