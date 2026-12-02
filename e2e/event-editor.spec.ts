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

test("opens details on click and the editor on double-click", async ({ page }) => {
  await openCalendar(page)
  const event = page.getByRole("button", { name: "Calendar design review, 17:00–18:00" })
  const details = page.getByRole("article", { name: "Calendar design review" })
  await event.click()
  await expect(details).toBeVisible()
  await page.getByRole("button", { name: "Close", exact: true }).click()
  await event.dblclick()
  const editor = page.getByRole("dialog", { name: "Edit event" })
  await expect(editor.getByRole("textbox", { name: "Title" })).toHaveValue("Calendar design review")
  await page.keyboard.press("Escape")
  await expect(details).toHaveCount(0)
})

test("opens an event directly from the agenda and month", async ({ page }) => {
  await openCalendar(page)
  await page.keyboard.press("a")
  await page.getByRole("button", { name: /Dentist/ }).dblclick()
  const editor = page.getByRole("dialog", { name: "Edit event" })
  await expect(editor.getByRole("textbox", { name: "Title" })).toHaveValue("Dentist")
  await page.keyboard.press("Escape")
  await page.keyboard.press("m")
  await page.getByRole("button", { name: /Dentist/ }).dblclick()
  await expect(editor.getByRole("textbox", { name: "Title" })).toHaveValue("Dentist")
})

test("keeps a read-only event in details on double-click", async ({ page }) => {
  await openCalendar(page)
  await page.keyboard.press("n")
  await page.getByText("Constitution Day", { exact: true }).dblclick()
  await expect(page.getByRole("article", { name: "Constitution Day" })).toBeVisible()
  await expect(page.getByRole("dialog")).toHaveCount(0)
})

test("saves Markdown descriptions and renders their formatting in details", async ({ page }) => {
  await openCalendar(page)
  const event = page.getByRole("button", { name: /Dentist, / })
  await event.dblclick()
  const editor = page.getByRole("dialog", { name: "Edit event" })
  const description = "**Bring** your [insurance card](https://example.com/card)."
  await editor.getByRole("textbox", { name: "Description" }).fill(description)
  await editor.getByRole("button", { name: "Save" }).click()
  await event.click()
  const details = page.getByRole("article", { name: "Dentist" })
  await expect(details.getByText("Bring", { exact: true })).toHaveCSS("font-weight", "700")
  await expect(details.getByRole("link", { name: "insurance card" })).toHaveAttribute(
    "href",
    "https://example.com/card",
  )
  await details.getByRole("button", { name: /Edit$/ }).click()
  await expect(editor.getByRole("textbox", { name: "Description" })).toHaveValue(description)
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
