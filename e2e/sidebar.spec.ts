import { expect, test, type Page } from "@playwright/test"
import { openMeteoFixture } from "./fixtures/openMeteoFixture"

test("keeps calendar and people visibility controls together", async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem("calendar:settings")) return
    localStorage.setItem("calendar:settings", JSON.stringify({ modes: { lynne: "busy" } }))
  })
  await openCalendar(page)
  const calendars = page.getByRole("region", { name: "Calendars" })
  const herb = calendars.getByRole("radiogroup", { name: "Herb display" })
  const lynne = calendars.getByRole("radiogroup", { name: "Lynne display" })
  await expect(herb.getByRole("radio", { name: "Events" })).toBeChecked()
  await expect(lynne.getByRole("radio", { name: "Busy times only" })).toBeChecked()
  await lynne.getByRole("radio", { name: "Busy times only" }).press("ArrowRight")
  await page.reload()
  await expect(lynne.getByRole("radio", { name: "Events" })).toBeChecked()
  await expect(herb.getByRole("radio", { name: "Events" })).toBeChecked()
})

/** Open the fixture calendar during its example week. */
async function openCalendar(
  /** Browser page under test. */
  page: Page,
) {
  await page.clock.install({ time: new Date("2026-12-02T10:40:00+01:00") })
  await page.route("https://api.open-meteo.com/**", route =>
    route.fulfill({ json: openMeteoFixture(), headers: { "access-control-allow-origin": "*" } }),
  )
  await page.goto("/?fixtures")
}
