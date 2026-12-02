import { expect, test, type Page } from "@playwright/test"
import { openMeteoFixture } from "./fixtures/openMeteoFixture"

const open = async (page: Page) => {
  await page.clock.install({ time: NOW })
  await page.route("https://api.open-meteo.com/**", route =>
    route.fulfill({ json: openMeteoFixture(), headers: { "access-control-allow-origin": "*" } }),
  )
  await page.goto("/?fixtures")
  await expect(page.getByLabel("Calendar design review, 17:00–18:00")).toBeVisible()
}

const title = (page: Page) => page.getByRole("heading", { level: 1 })

// The fixtures' "now": Wednesday 2 December 2026 at 10:40 in Barcelona.
const NOW = new Date("2026-12-02T10:40:00+01:00")

test("keeps the top bar still while the week scrolls", async ({ page }) => {
  await open(page)
  const header = page.getByRole("banner")
  const before = await header.boundingBox()
  await page.getByTestId("week-scroller").evaluate(element => {
    element.scrollTop = 600
    element.scrollLeft = 900
  })
  expect(await header.boundingBox()).toEqual(before)
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
})

test("pages through weeks with the arrow keys and returns to today", async ({ page }) => {
  await open(page)
  await expect(page.getByText("Week 49")).toBeVisible()
  await page.keyboard.press("ArrowRight")
  await expect(page.getByText("Week 50")).toBeVisible()
  await page.keyboard.press("ArrowRight")
  await expect(page.getByText("Week 51")).toBeVisible()
  await page.keyboard.press("t")
  await expect(page.getByText("Week 49")).toBeVisible()
})

test("scrolls endlessly sideways through days", async ({ page }) => {
  await open(page)
  const scroller = page.getByTestId("week-scroller")
  for (let i = 0; i < 8; i++) {
    await scroller.evaluate(element => (element.scrollLeft = element.scrollWidth))
    await page.waitForTimeout(100)
  }
  await expect(title(page)).toHaveText(/2027/)
  for (let i = 0; i < 16; i++) {
    await scroller.evaluate(element => (element.scrollLeft = 0))
    await page.waitForTimeout(100)
  }
  await expect(title(page)).toHaveText(/2026/)
  await expect(title(page)).not.toHaveText("December 2026")
})

test("scrolls endlessly down through weeks in the month view", async ({ page }) => {
  await open(page)
  await page.keyboard.press("m")
  await expect(title(page)).toHaveText("December 2026")
  const scroller = page.getByTestId("month-scroller")
  for (let i = 0; i < 3; i++) {
    await scroller.evaluate(element => (element.scrollTop = element.scrollHeight))
    await page.waitForTimeout(100)
  }
  // Each jump reaches the end of the loaded weeks, which then extend further.
  await expect(title(page)).toHaveText(/2028/)
  await page.keyboard.press("t")
  await expect(title(page)).toHaveText("December 2026")
})

test("walks through agenda events from the keyboard", async ({ page }) => {
  await open(page)
  await page.keyboard.press("a")
  await page.keyboard.press("ArrowDown")
  await expect(page.getByRole("article", { name: "Dentist" })).toBeVisible()
  await page.keyboard.press("ArrowDown")
  await page.keyboard.press("ArrowDown")
  await expect(page.getByRole("article", { name: "Calendar design review" })).toContainText(
    "Brent Keller",
  )
  await page.keyboard.press("Escape")
  await expect(page.getByRole("article")).toHaveCount(0)
})

test("opens the keyboard reference and returns focus when it closes", async ({ page }) => {
  await open(page)
  const button = page.getByRole("button", { name: "Keyboard shortcuts" })
  await button.click()
  const dialog = page.getByRole("dialog", { name: "Keyboard shortcuts" })
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText("Agenda view")
  await page.keyboard.press("Escape")
  await expect(dialog).toBeHidden()
  await expect(button).toBeFocused()
})

test("marks each day's high and low on the weather strips", async ({ page }) => {
  await open(page)
  const wednesday = page.locator('[data-day="2026-12-02"]')
  await expect(wednesday.getByRole("img", { name: "High 12°" })).toBeVisible()
  await expect(wednesday.getByRole("img", { name: "Low 9°" })).toBeVisible()
  await page.getByRole("switch", { name: "Weather" }).click()
  await expect(wednesday.getByRole("img", { name: "High 12°" })).toHaveCount(0)
})

test("shades the night and labels Barcelona's sunrise and sunset", async ({ page }) => {
  await open(page)
  // The week opens on Monday 30 November: sunrise just before 8:00, sunset around 17:20.
  await expect(page.getByTitle("Sunrise")).toHaveText(/^7:5\d$/)
  await expect(page.getByTitle("Sunset")).toHaveText(/^17:2\d$/)
})
