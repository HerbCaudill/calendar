import { expect, test, type Page } from "@playwright/test"
import { openMeteoFixture } from "./fixtures/openMeteoFixture"

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-02T10:40:00+01:00"))
  await page.route("https://api.open-meteo.com/**", route =>
    route.fulfill({ json: openMeteoFixture(), headers: { "access-control-allow-origin": "*" } }),
  )
  await page.goto("/?fixtures")
})

test("fills an outlined invitation as soon as I accept", async ({ page }) => {
  const invite = page.getByRole("button", { name: /^1:1 with Brent,/ })
  const confirmed = page.getByRole("button", { name: /^Board prep with Shane,/ })
  await expect(invite).toHaveCSS("background-color", "rgb(255, 255, 255)")
  const color = await confirmed.evaluate(element => getComputedStyle(element).backgroundColor)
  await expect(invite).toHaveCSS("border-color", color)
  await invite.tap()
  await page.getByRole("group", { name: "Reply" }).getByRole("button", { name: "Accept" }).tap()
  await expect(invite).toHaveCSS("background-color", color)
})

test("keeps the morning in view as the forecast and tasks load", async ({ page }) => {
  const grid = page.getByTestId("week-scroller")
  await expect(grid.getByRole("button", { name: "Weather forecast" }).first()).toBeVisible()
  await expect(grid.getByText("Book Calvin's flight home").first()).toBeVisible()
  await expect(grid.getByText("9:00", { exact: true })).toBeInViewport()
  const top = await grid.locator("[data-day]").first().boundingBox()
  const hour = await grid.getByText("9:00", { exact: true }).boundingBox()
  expect(hour!.y).toBeGreaterThan(top!.y + top!.height)
})

test("keeps the chosen date across the five phone views", async ({ page }) => {
  await choose(page, "Month")
  await page.getByRole("button", { name: "Thursday 3 December", exact: true }).tap()
  await expect(page.getByRole("heading", { name: "Thursday 3 December" })).toBeVisible()
  await choose(page, "Week")
  await expect(
    page.getByRole("button", { name: "Thursday 3 December", pressed: true }),
  ).toBeInViewport()
  await choose(page, "3 days")
  await expect(page.getByRole("button", { name: "Saturday 5 December" })).toBeInViewport()
  await choose(page, "Agenda")
  await expect(page.getByRole("heading", { name: "Thursday 3 December" })).toBeInViewport()
  await choose(page, "Day")
  await expect(
    page.getByRole("button", { name: "Thursday 3 December", pressed: true }),
  ).toBeInViewport()
  await page.getByRole("button", { name: /Board prep with Shane,/ }).tap()
  await expect(page.getByRole("article", { name: "Board prep with Shane" })).toBeVisible()
})

test("keeps separate phone and desktop views when the window changes size", async ({ page }) => {
  await choose(page, "Month")
  await page.getByRole("button", { name: "Thursday 31 December", exact: true }).tap()
  await page.getByRole("button", { name: "Next month" }).tap()
  await page.getByRole("button", { name: "Next month" }).tap()
  const date = page.getByRole("heading", { name: "Sunday 28 February" })
  await expect(date).toBeInViewport()
  await page.setViewportSize({ width: 1280, height: 840 })
  const views = page.getByRole("group", { name: "View", exact: true })
  await expect(views.getByRole("button", { name: "Week", pressed: true })).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(date).toBeInViewport()
})

test("keeps the selected agenda day when the forecast arrives and filters change", async ({
  page,
}) => {
  await choose(page, "Agenda")
  const heading = page.getByRole("heading", { name: "Wednesday 2 December" })
  await expect(heading).toBeInViewport()
  await page.getByRole("button", { name: "Open sidebar" }).tap()
  await page.getByRole("switch", { name: "Weather" }).tap()
  await page.getByRole("button", { name: "Personal", exact: true }).tap()
  await page.getByRole("button", { name: "Close sidebar" }).tap()
  await expect(heading).toBeInViewport()
  await expect(page.getByRole("button", { name: /Dentist/ })).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole("button", { name: /Calendar design review/ })).toBeInViewport()
  await expect(heading).toBeInViewport()
})

test("creates and edits an event on the chosen day on a small phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await choose(page, "Month")
  await page.getByRole("button", { name: "Thursday 3 December", exact: true }).tap()
  await page.getByRole("button", { name: "New event" }).tap()
  const form = page.getByRole("dialog", { name: "New event" })
  await expect(form.getByLabel("Start date")).toHaveValue("2026-12-03")
  await form.getByLabel("Title").fill("Call the plumber")
  await form.getByRole("button", { name: "Save" }).tap()
  await page.getByRole("button", { name: /Call the plumber/ }).tap()
  await page.getByRole("button", { name: "Edit", exact: true }).tap()
  const editor = page.getByRole("dialog", { name: "Edit event" })
  await editor.getByLabel("Title").fill("Call the electrician")
  await editor.getByRole("button", { name: "Save" }).tap()
  await expect(page.getByRole("article", { name: "Call the electrician" })).toBeVisible()
})

/** Choose a view from the phone drawer. */
async function choose(
  /** Calendar page. */
  page: Page,
  /** View label. */
  name: string,
) {
  await page.getByRole("button", { name: "Open sidebar" }).tap()
  await page
    .getByRole("navigation", { name: "Views" })
    .getByRole("button", { name, exact: true })
    .tap()
}
