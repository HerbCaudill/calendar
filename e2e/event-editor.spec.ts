import { expect, test, type Page } from "@playwright/test"
import { PERSONAL_ZOOM_URL } from "../src/data/constants"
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

test("adds and removes the personal Zoom room from an event", async ({ page }) => {
  await openCalendar(page)
  const event = page.getByRole("button", { name: /Dentist, / })
  await event.dblclick()
  const editor = page.getByRole("dialog", { name: "Edit event" })
  const add = editor.getByRole("button", { name: "Add Zoom meeting" })
  const remove = editor.getByRole("button", { name: "Remove Zoom meeting" })
  const join = editor.getByRole("link", { name: "Join Zoom meeting" })
  await add.click()
  await expect(join).toHaveAttribute("href", PERSONAL_ZOOM_URL)
  await remove.click()
  await expect(add).toBeVisible()
  await add.click()
  await editor.getByRole("button", { name: "Save" }).click()

  await event.click()
  const details = page.getByRole("article", { name: "Dentist" })
  await expect(details.getByRole("link", { name: "Join Zoom meeting" })).toHaveAttribute(
    "href",
    PERSONAL_ZOOM_URL,
  )
  await details.getByRole("button", { name: /Edit$/ }).click()
  await expect(join).toHaveAttribute("href", PERSONAL_ZOOM_URL)
  await remove.click()
  await editor.getByRole("button", { name: "Save" }).click()
  await event.dblclick()
  await expect(add).toBeVisible()
})

test("starts with calendar defaults and saves changed notifications", async ({ page }) => {
  await openCalendar(page)
  await page.keyboard.press("c")
  const editor = page.getByRole("dialog", { name: "New event" })
  const notifications = editor.getByRole("group", { name: "Notifications", exact: true })
  await expect(notifications.getByRole("spinbutton", { name: "Amount 1" })).toHaveValue("10")
  await editor.getByRole("combobox", { name: "Calendar" }).selectOption("personal")
  await expect(notifications.getByRole("spinbutton", { name: "Amount 1" })).toHaveValue("1")
  await expect(notifications.getByRole("combobox", { name: "Unit 1" })).toHaveValue("days")

  await notifications.getByRole("button", { name: "Remove notification 1" }).click()
  await notifications.getByRole("button", { name: "Add notification" }).click()
  await notifications.getByRole("spinbutton", { name: "Amount 1" }).fill("2")
  await notifications.getByRole("combobox", { name: "Unit 1" }).selectOption("hours")
  await editor.getByRole("textbox", { name: "Title" }).fill("Pick up books")
  await editor.getByRole("button", { name: "Save" }).click()

  await page.getByRole("button", { name: /Pick up books, / }).dblclick()
  const reopened = page.getByRole("dialog", { name: "Edit event" })
  await expect(reopened.getByRole("spinbutton", { name: "Amount 1" })).toHaveValue("2")
  await expect(reopened.getByRole("combobox", { name: "Unit 1" })).toHaveValue("hours")
})

test("creates a custom series in another time zone and reopens its settings", async ({ page }) => {
  await openCalendar(page)
  await page.keyboard.press("c")
  const editor = page.getByRole("dialog", { name: "New event" })
  const repeat = editor.getByRole("combobox", { name: "Repeat", exact: true })
  await expect(repeat.getByRole("option")).toHaveText([
    "Does not repeat",
    "Daily",
    "Weekly on Wednesday",
    "Monthly on day 2",
    "Monthly on the first Wednesday",
    "Annually on Dec 2",
    "Every weekday (Monday to Friday)",
    "Custom",
  ])
  await editor.getByRole("button", { name: "Time zone" }).click()
  const zone = editor.getByRole("combobox", { name: "Start time zone" })
  await expect(zone).toHaveValue("Europe/Madrid")
  await zone.selectOption("America/New_York")
  await editor.getByLabel("Start", { exact: true }).fill("09:00")
  await editor.getByLabel("End", { exact: true }).fill("10:00")
  await repeat.selectOption("custom")
  await editor.getByRole("spinbutton", { name: "Repeat interval" }).fill("2")
  await editor.getByRole("combobox", { name: "Repeat ends" }).selectOption("after")
  await editor.getByRole("spinbutton", { name: "Number of occurrences" }).fill("2")
  await editor.getByRole("textbox", { name: "Title" }).fill("New York review")
  await editor.getByRole("button", { name: "Save" }).click()

  await page
    .getByRole("group", { name: "Wednesday 2 December" })
    .getByRole("button", { name: "New York review, 15:00–16:00" })
    .dblclick()
  const reopened = page.getByRole("dialog", { name: "Edit event" })
  await expect(reopened.getByLabel("Start", { exact: true })).toHaveValue("09:00")
  await expect(reopened.getByRole("combobox", { name: "Repeat", exact: true })).toHaveValue(
    "custom",
  )
  await expect(reopened.getByRole("spinbutton", { name: "Repeat interval" })).toHaveValue("2")
  await expect(reopened.getByRole("spinbutton", { name: "Number of occurrences" })).toHaveValue("2")
  await reopened.getByRole("button", { name: "Time zone" }).click()
  await expect(reopened.getByRole("combobox", { name: "Start time zone" })).toHaveValue(
    "America/New_York",
  )
})

test("changes a series' repeat pattern for this and following events", async ({ page }) => {
  await openCalendar(page)
  const wednesday = page.getByRole("group", { name: "Wednesday 2 December" })
  await wednesday.getByRole("button", { name: /Standup, 16:00/ }).dblclick()
  const editor = page.getByRole("dialog", { name: "Edit event" })
  const repeat = editor.getByRole("combobox", { name: "Repeat", exact: true })
  await expect(repeat).toHaveValue("weekdays")
  await repeat.selectOption("none")
  await editor.getByRole("button", { name: "Save" }).click()
  const scope = page.getByRole("dialog", { name: "Change recurring event" })
  await scope.getByRole("radio", { name: "This and following events" }).check()
  await scope.getByRole("button", { name: "Save" }).click()
  await wednesday.getByRole("button", { name: /Standup, 16:00/ }).dblclick()
  await expect(repeat).toHaveValue("none")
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
