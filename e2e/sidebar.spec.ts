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

test("pins a calendar from the keyboard and remembers pin and visibility choices", async ({
  page,
}) => {
  await openCalendar(page)
  const calendars = page.getByRole("region", { name: "Calendars" })
  const add = calendars.getByRole("button", { name: "Add calendar" })
  const item = page.getByRole("menuitem", { name: "Lynne" })
  const lynne = calendars.getByRole("radiogroup", { name: "Lynne display" })

  await add.press("Enter")
  await expect(item).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(add).toBeFocused()
  await add.press("ArrowDown")
  await expect(page.getByRole("menuitem")).toHaveText([
    "Ashe",
    "Brent",
    "Leslie",
    "Lynne",
    "Shane",
    "Holidays in US",
  ])
  await expect(page.getByRole("menuitem", { name: "Ashe" })).toBeFocused()
  await page.keyboard.type("ly")
  await expect(item).toBeFocused()
  await page.keyboard.press("Enter")
  await expect(lynne.getByRole("radio", { name: "Events" })).toBeChecked()

  await page.reload()
  await expect(lynne.getByRole("radio", { name: "Events" })).toBeChecked()
  await lynne.getByRole("radio", { name: "Events" }).press("ArrowRight")
  await page.reload()
  await expect(lynne.getByRole("radio", { name: "Hidden" })).toBeChecked()
  await calendars.getByRole("button", { name: "Unpin Lynne" }).press("Enter")
  await expect(add).toBeFocused()
  await expect(lynne).toHaveCount(0)
  await page.reload()
  await add.click()
  await expect(item).toBeVisible()
})

test("hides events when their calendar is unpinned and brings them back when added", async ({
  page,
}) => {
  await openCalendar(page)
  const calendars = page.getByRole("region", { name: "Calendars" })
  const dentist = page.getByRole("button", { name: "Dentist, 12:00–13:00" })
  await expect(dentist).toBeVisible()
  await calendars.getByRole("button", { name: "Unpin Personal" }).click()
  await expect(dentist).toHaveCount(0)
  await page.reload()
  await expect(dentist).toHaveCount(0)
  await calendars.getByRole("button", { name: "Add calendar" }).click()
  await page.getByRole("menuitem", { name: "Personal" }).click()
  await expect(dentist).toBeVisible()
})

test("shows a calendar's pin and visibility tools only on hover or focus", async ({ page }) => {
  await openCalendar(page)
  const calendars = page.getByRole("region", { name: "Calendars" })
  const herb = calendars.getByRole("radiogroup", { name: "Herb display" })
  // The tools fade in together, so check the opacity of the wrapper that holds them.
  const tools = calendars.getByRole("button", { name: "Unpin Herb" }).locator("..")

  await page.mouse.move(800, 400)
  await expect(tools).toHaveCSS("opacity", "0")
  await calendars.getByText("Herb", { exact: true }).hover({ position: { x: 2, y: 2 } })
  await expect(tools).toHaveCSS("opacity", "1")
  await page.mouse.move(800, 400)
  await herb.getByRole("radio", { name: "Events" }).focus()
  await expect(tools).toHaveCSS("opacity", "1")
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
