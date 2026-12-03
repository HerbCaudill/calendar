import { expect, test, type Page } from "@playwright/test"
import { openMeteoFixture } from "./fixtures/openMeteoFixture"

test("cycles calendar visibility and remembers the selected mode", async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem("calendar:settings")) return
    localStorage.setItem("calendar:settings", JSON.stringify({ modes: { lynne: "busy" } }))
  })
  await openCalendar(page)
  const calendars = page.getByRole("region", { name: "Calendars" })
  const personal = calendars.getByRole("button", { name: /^Personal:/ })
  const lynne = calendars.getByRole("button", { name: /^Lynne:/ })
  const dentist = page.getByRole("button", { name: "Dentist, 12:00–13:00" })
  await expect(lynne).toHaveAccessibleName("Lynne: Busy times only. Switch to Events")
  await expect(personal).toHaveAccessibleName("Personal: Events. Switch to Hidden")
  await expect(dentist).toBeVisible()
  await personal.click()
  await expect(dentist).toHaveCount(0)
  await page.reload()
  await expect(personal).toHaveAccessibleName("Personal: Hidden. Switch to Busy times only")
  await personal.press("Space")
  await expect(personal).toHaveAccessibleName("Personal: Busy times only. Switch to Events")
  await expect(dentist).toHaveCount(0)
  await personal.press("Enter")
  await expect(personal).toHaveAccessibleName("Personal: Events. Switch to Hidden")
  await expect(dentist).toBeVisible()
})

test("pins and unpins a calendar from the keyboard and remembers the choice", async ({ page }) => {
  await openCalendar(page)
  const calendars = page.getByRole("region", { name: "Calendars" })
  const add = calendars.getByRole("button", { name: "Add calendar" })
  const item = page.getByRole("menuitem", { name: "Lynne" })
  const lynne = calendars.getByRole("button", { name: /^Lynne:/ })
  const unpin = page.getByRole("menuitem", { name: "Unpin Lynne" })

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
  await expect(lynne).toHaveAccessibleName("Lynne: Events. Switch to Hidden")

  await page.reload()
  await expect(lynne).toHaveAccessibleName("Lynne: Events. Switch to Hidden")
  await lynne.press("Shift+F10")
  await expect(unpin).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(lynne).toBeFocused()
  await lynne.press("ContextMenu")
  await expect(unpin).toBeFocused()
  await page.keyboard.press("Enter")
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
  await calendars.getByText("Personal", { exact: true }).click({ button: "right" })
  await page.getByRole("menuitem", { name: "Unpin Personal" }).click()
  await expect(dentist).toHaveCount(0)
  await page.reload()
  await expect(dentist).toHaveCount(0)
  await calendars.getByRole("button", { name: "Add calendar" }).click()
  await page.getByRole("menuitem", { name: "Personal" }).click()
  await expect(dentist).toBeVisible()
})

test("shows a calendar's visibility button only on hover or focus", async ({ page }) => {
  await openCalendar(page)
  const calendars = page.getByRole("region", { name: "Calendars" })
  const herb = calendars.getByRole("button", { name: /^Herb:/ })

  await page.mouse.move(800, 400)
  await expect(herb).toHaveCSS("opacity", "0")
  await calendars.getByText("Herb", { exact: true }).hover({ position: { x: 2, y: 2 } })
  await expect(herb).toHaveCSS("opacity", "1")
  await page.mouse.move(800, 400)
  await herb.focus()
  await expect(herb).toHaveCSS("opacity", "1")
})

test("changes a calendar color from the keyboard and keeps it after reload", async ({ page }) => {
  await openCalendar(page)
  await page.keyboard.press("m")
  const mode = page.getByRole("button", { name: /^Holidays in Spain:/ })
  await mode.press("Shift+F10")
  await expect(page.getByRole("menuitem", { name: "Unpin Holidays in Spain" })).toBeFocused()
  await page.keyboard.press("ArrowUp")
  await expect(page.getByRole("menuitem", { name: "Change color" })).toBeFocused()
  await page.keyboard.press("Enter")
  const picker = page.getByRole("dialog", { name: "Color for Holidays in Spain" })
  await expect(picker.getByText("#d97706", { exact: true })).toBeVisible()
  const grid = picker.getByRole("grid", { name: "Calendar colors" })
  const swatch = grid.getByRole("button", { name: "Orange 400" })
  const fill = "rgb(255, 137, 4)"
  await expect(swatch).toBeInViewport()
  await page.keyboard.press("ArrowRight")
  await expect(swatch).toBeFocused()
  await expect(swatch).toHaveCSS("box-shadow", /rgb\(255, 255, 255\) 0px 0px 0px 1px/)
  await expect(swatch).toHaveCSS("outline-width", "1px")
  await expect(swatch).toHaveCSS("outline-offset", "1px")
  await expect(swatch).toHaveCSS("outline-color", "rgb(0, 0, 0)")
  await page.keyboard.press("Enter")
  await expect(picker).toBeHidden()
  await expect(mode).toBeFocused()

  const holiday = page.getByRole("button", { name: "Constitution Day", exact: true })
  const dot = page.getByRole("button", { name: "Change color for Holidays in Spain" })
  await expect(holiday.locator("[aria-hidden]")).toHaveCSS("background-color", fill)
  await expect(holiday).toHaveCSS("color", "rgb(0, 0, 0)")
  await expect(dot.locator("[aria-hidden]")).toHaveCSS("background-color", fill)

  await page.reload()
  await expect(holiday.locator("[aria-hidden]")).toHaveCSS("background-color", fill)
  await dot.press("Enter")
  await expect(grid.getByRole("button", { name: "Orange 400", pressed: true })).toBeFocused()
  await page.keyboard.press("Escape")
  await expect(dot).toBeFocused()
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
