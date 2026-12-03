import { expect, test } from "@playwright/test"
import { openMeteoFixture } from "./fixtures/openMeteoFixture"

test("fades finished timed events in the week and day grids as the clock advances", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-12-02T12:59:30+01:00") })
  await page.clock.pauseAt(new Date("2026-12-02T12:59:40+01:00"))
  await page.route("https://api.open-meteo.com/**", route =>
    route.fulfill({ json: openMeteoFixture(), headers: { "access-control-allow-origin": "*" } }),
  )
  await page.goto("/?fixtures")

  const dentist = page.getByRole("button", { name: "Dentist, 12:00–13:00" })
  const lunch = page.getByRole("button", { name: "Lunch with Lynne, 13:30–15:00" })
  const dinner = page.getByRole("button", { name: "Dinner with Marta and Jordi, 19:30–21:00" })

  await expect(dentist).toBeInViewport()
  const fullColor = await dentist.evaluate(event => getComputedStyle(event).backgroundColor)
  await expect(dinner).toHaveCSS("background-color", fullColor)
  await expect(lunch).not.toHaveCSS("background-color", fullColor)
  const fadedColor = await lunch.evaluate(event => getComputedStyle(event).backgroundColor)

  await page.keyboard.press("d")
  await expect(dentist).toBeInViewport()
  await expect(dentist).toHaveCSS("background-color", fullColor)

  await page.clock.fastForward(30_000)
  await expect(dentist).toHaveCSS("background-color", fadedColor)
  await dentist.click()
  await expect(page.getByRole("article", { name: "Dentist" })).toBeVisible()
  await page.keyboard.press("Escape")

  await page.keyboard.press("w")
  await expect(dentist).toBeInViewport()
  await expect(dentist).toHaveCSS("background-color", fadedColor)
  await expect(dinner).toHaveCSS("background-color", fullColor)
})
