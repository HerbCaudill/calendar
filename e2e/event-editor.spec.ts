import { expect, test, type Page } from "@playwright/test"
import { openMeteoFixture } from "./fixtures/openMeteoFixture"

test("offers only visible writable calendars for new events", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "calendar:settings",
      JSON.stringify({ modes: { herb: "hidden" }, calendarPins: { herb: true } }),
    )
  })
  await openCalendar(page)
  await page.keyboard.press("c")
  const editor = page.getByRole("dialog", { name: "New event" })
  const calendars = editor.getByRole("combobox", { name: "Calendar" })
  await expect(calendars.getByRole("option")).toHaveText(["Personal"])
  await expect(calendars).toHaveValue("personal")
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
  await expect(page.getByRole("region", { name: "Calendars" })).toContainText("Personal")
}
