import { expect, test, type Locator, type Page } from "@playwright/test"
import { createAllDayEvent } from "./fixtures/createAllDayEvent"
import { openMeteoFixture } from "./fixtures/openMeteoFixture"

const open = async (page: Page, weather = openMeteoFixture()) => {
  await page.clock.install({ time: NOW })
  await page.route("https://api.open-meteo.com/**", route =>
    route.fulfill({ json: weather, headers: { "access-control-allow-origin": "*" } }),
  )
  await page.goto("/?fixtures")
  await expect(page.getByLabel("Calendar design review, 17:00–18:00")).toBeVisible()
}

const title = (page: Page) => page.getByRole("heading", { level: 1 })

/** Dates across the first visible row of the calendar. */
const visibleWeek = (scroller: Locator) =>
  scroller.evaluate(element => {
    const viewport = element.getBoundingClientRect()
    return Array.from(element.querySelectorAll("[data-day][aria-label]"))
      .filter(day => {
        const { x, y, width, height } = day.getBoundingClientRect()
        return (
          x + width / 2 > viewport.left &&
          x + width / 2 < viewport.right &&
          y + height / 2 > viewport.top &&
          y + height / 2 < viewport.bottom
        )
      })
      .slice(0, 7)
      .map(day => day.getAttribute("data-day"))
  })

/** Drag from the middle of an element, or from a point inside it, by an offset. */
const drag = async (
  page: Page,
  locator: Locator,
  dx: number,
  dy: number,
  from?: { x: number; y: number },
) => {
  const box = (await locator.boundingBox())!
  const x = box.x + (from?.x ?? box.width / 2)
  const y = box.y + (from?.y ?? box.height / 2)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + dx / 2, y + dy / 2, { steps: 4 })
  await page.mouse.move(x + dx, y + dy, { steps: 4 })
  await page.mouse.up()
}

// The fixtures' "now": Wednesday 2 December 2026 at 10:40 in Barcelona.
const NOW = new Date("2026-12-02T10:40:00+01:00")
const TODAY_WEEK = [
  "2026-11-29",
  "2026-11-30",
  "2026-12-01",
  "2026-12-02",
  "2026-12-03",
  "2026-12-04",
  "2026-12-05",
]

test("spans all-day events across columns and opens their details in week and month", async ({
  page,
}) => {
  await open(page)
  await createAllDayEvent(page, { title: "Barcelona", from: "2026-11-27", through: "2026-12-01" })
  await createAllDayEvent(page, {
    title: "Family visit",
    from: "2026-12-01",
    through: "2026-12-08",
  })

  const week = page.getByTestId("week-scroller")
  const barcelona = week.getByRole("button", { name: "Barcelona", exact: true })
  const visit = week.getByRole("button", { name: "Family visit", exact: true })
  await expect(barcelona).toHaveCount(1)
  await expect(visit).toHaveCount(1)
  const day = (await week.locator('[data-day="2026-12-01"]').first().boundingBox())!
  const tripBox = (await barcelona.boundingBox())!
  const visitBox = (await visit.boundingBox())!
  expect(tripBox.width).toBeGreaterThan(day.width * 2.8)
  expect(visitBox.width).toBeGreaterThan(day.width * 4.8)
  expect(visitBox.y).toBeGreaterThanOrEqual(tripBox.y + tripBox.height)
  await expect(barcelona).toHaveAccessibleDescription("Continues from earlier")
  await expect(visit).toHaveAccessibleDescription("Continues later")
  await visit.click()
  await expect(page.getByRole("article", { name: "Family visit" })).toBeVisible()
  await page.keyboard.press("Escape")

  await page.keyboard.press("m")
  const month = page.getByTestId("month-scroller")
  const segments = month.getByRole("button", { name: "Family visit", exact: true })
  await expect(segments).toHaveCount(2)
  await expect(segments.first()).toHaveAccessibleDescription("Continues later")
  await expect(segments.last()).toHaveAccessibleDescription("Continues from earlier")
  await segments.last().click()
  await expect(page.getByRole("article", { name: "Family visit" })).toBeVisible()
})

test("fits the all-day rail to the visible week or day", async ({ page }) => {
  await open(page)
  await page.getByRole("switch", { name: "Snoozed tasks" }).click()
  await createAllDayEvent(page, {
    title: "School concert",
    from: "2026-12-02",
    through: "2026-12-02",
  })
  for (const title of [
    "Board offsite",
    "School break",
    "Family dinner",
    "Holiday travel",
    "Out of office",
  ])
    await createAllDayEvent(page, { title, from: "2026-12-09", through: "2026-12-09" })

  const grid = page.getByTestId("week-scroller")
  const dayHeader = "Wednesday 2 December"
  const heavyHeader = "Wednesday 9 December"
  const header = (name: string) =>
    grid.locator("[data-day]").and(grid.getByLabel(name, { exact: true }))
  const concert = grid.getByRole("button", { name: "School concert" })
  const lastEvent = grid.getByRole("button", { name: "Out of office" })
  const height = async (name: string) => (await header(name).boundingBox())!.height
  const gapBelow = async (name: string, event: Locator) => {
    const headerBox = (await header(name).boundingBox())!
    const eventBox = (await event.boundingBox())!
    return headerBox.y + headerBox.height - eventBox.y - eventBox.height
  }
  await expect(concert).toBeInViewport()
  await expect.poll(() => gapBelow(dayHeader, concert)).toBeLessThan(9)
  const quietHeight = await height(dayHeader)

  await page.keyboard.press("n")
  await expect(lastEvent).toBeInViewport()
  expect(await height(heavyHeader)).toBeGreaterThan(quietHeight)
  expect(await gapBelow(heavyHeader, lastEvent)).toBeLessThan(9)

  await page.keyboard.press("p")
  await expect(concert).toBeInViewport()
  expect(await height(dayHeader)).toBe(quietHeight)

  await page.keyboard.press("d")
  await expect(concert).toBeInViewport()
  expect(await height(dayHeader)).toBe(quietHeight)
  await page.keyboard.press("n")
  await expect(header("Thursday 3 December")).toBeInViewport()
  expect(await height("Thursday 3 December")).toBeLessThan(quietHeight)
})

test("shows the year on January's vertical heading even while December is active", async ({
  page,
}) => {
  await open(page)
  await page.keyboard.press("m")
  await expect(title(page)).toHaveText("December 2026")

  const month = page.getByTestId("month-scroller")
  const december = month.getByText("December", { exact: true })
  const january = month.getByText("January 2027", { exact: true })
  await expect(december).toBeInViewport()
  await expect(january).toBeInViewport()
  await expect(january).toHaveCSS("writing-mode", "vertical-rl")
  await expect(january).toHaveCSS(
    "color",
    await december.evaluate(el => getComputedStyle(el).color),
  )
})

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

test("uses N and P to page by the active view's period", async ({ page }) => {
  await open(page)
  await page.keyboard.press("n")
  await page.keyboard.press("n")
  await expect(page.getByText("Week 51")).toBeVisible()
  await page.keyboard.press("p")
  await page.keyboard.press("p")
  await expect.poll(() => visibleWeek(page.getByTestId("week-scroller"))).toEqual(TODAY_WEEK)

  await page.keyboard.press("d")
  await page.keyboard.press("n")
  await expect(title(page)).toHaveText("Thursday 3 December")
  await page.keyboard.press("p")
  await expect(title(page)).toHaveText("Wednesday 2 December")

  await page.keyboard.press("a")
  const wednesday = page.getByRole("region", { name: "Wednesday 2 December" })
  await expect(wednesday).toBeInViewport()
  await page.keyboard.press("n")
  await expect(page.getByRole("region", { name: "Thursday 3 December" })).toBeInViewport()
  await expect(wednesday).not.toBeInViewport()
  await page.keyboard.press("p")
  await expect(wednesday).toBeInViewport()

  await page.keyboard.press("m")
  await page.keyboard.press("n")
  await expect(title(page)).toHaveText("January 2027")
  await page.keyboard.press("n")
  await expect(title(page)).toHaveText("February 2027")
  await page.keyboard.press("p")
  await expect(title(page)).toHaveText("January 2027")
})

test("snaps Today and week switches to Sunday through Saturday", async ({ page }) => {
  await open(page)
  const scroller = page.getByTestId("week-scroller")
  const expectTodayWeek = () => expect.poll(() => visibleWeek(scroller)).toEqual(TODAY_WEEK)
  const scrollTwoDays = () =>
    scroller.evaluate(element => {
      const day = element.querySelector("[data-day][aria-label]")!
      element.scrollLeft += 2 * day.getBoundingClientRect().width
    })
  const expectScrolled = () =>
    expect.poll(async () => (await visibleWeek(scroller))[0]).toBe("2026-12-01")

  await expectTodayWeek()
  await scrollTwoDays()
  await expectScrolled()
  await page.getByRole("button", { name: /Today/ }).click()
  await expectTodayWeek()
  await scrollTwoDays()
  await expectScrolled()
  await page.keyboard.press("t")
  await expectTodayWeek()

  await page.keyboard.press("d")
  await page.getByRole("button", { name: "Thursday 10 December" }).click()
  await expect(title(page)).toHaveText("Thursday 10 December")
  await page.keyboard.press("w")
  await expect
    .poll(() => visibleWeek(scroller))
    .toEqual([
      "2026-12-06",
      "2026-12-07",
      "2026-12-08",
      "2026-12-09",
      "2026-12-10",
      "2026-12-11",
      "2026-12-12",
    ])
})

test("puts the current Sunday–Saturday week at the top of the month", async ({ page }) => {
  await open(page)
  await page.keyboard.press("m")
  const scroller = page.getByTestId("month-scroller")
  await expect(scroller.getByText("Sun", { exact: true })).toBeInViewport()
  await expect.poll(() => visibleWeek(scroller)).toEqual(TODAY_WEEK)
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

test("tracks the current time on today's weather strip", async ({ page }) => {
  await open(page)
  const marker = page.getByRole("img", { name: "Current time on weather strip" })
  const wednesday = page.locator('[data-day="2026-12-02"][aria-label]')
  await expect(marker).toHaveCount(1)
  await expect(wednesday.getByRole("img", { name: "Current time on weather strip" })).toBeVisible()

  const day = (await wednesday.boundingBox())!
  const position = async () => {
    const box = (await marker.boundingBox())!
    return box.x + box.width / 2 - day.x
  }
  expect(await position()).toBeCloseTo((day.width * (10 + 40 / 60)) / 24, 0)
  const thinMarker = (await marker.boundingBox())!
  await page.keyboard.press("f")
  const chart = wednesday.getByRole("img", { name: "Hourly temperature" })
  const moon = wednesday.getByRole("img", { name: "Waning crescent" })
  const rain = wednesday.getByRole("img", { name: /15:00 · Rain · 12°C/ })
  await expect(chart).toBeVisible()
  await expect(moon).toBeVisible()
  await expect(rain).toBeVisible()
  await expect
    .poll(async () => {
      const { y, height } = (await marker.boundingBox())!
      const moonBox = (await moon.boundingBox())!
      const rainBox = (await rain.boundingBox())!
      const chartBox = (await chart.boundingBox())!
      return (
        y >= moonBox.y + moonBox.height &&
        y <= rainBox.y &&
        y + height >= chartBox.y + chartBox.height - 0.5
      )
    })
    .toBe(true)
  expect((await marker.boundingBox())!.height).toBeGreaterThan(thinMarker.height)
  expect(await position()).toBeCloseTo((day.width * (10 + 40 / 60)) / 24, 0)

  await page.clock.fastForward(30 * 60_000)
  await expect
    .poll(async () => Math.abs((await position()) - (day.width * (11 + 10 / 60)) / 24))
    .toBeLessThan(0.5)

  await page.keyboard.press("n")
  await expect(marker).not.toBeInViewport()
})

test("plots each hour's temperature on the same scale across the week", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await open(page)
  await expect(page.getByRole("button", { name: "Weather forecast" }).first()).toBeVisible()
  await page.keyboard.press("f")

  /** Find the hour bars on the given date. */
  const bars = (
    /** Local date in the fixture. */
    day: string,
  ) =>
    page
      .locator(`[data-day="${day}"][aria-label]`)
      .getByRole("img", { name: "Hourly temperature" })
      .locator("rect")
  const wednesday = bars("2026-12-02")
  const thursday = bars("2026-12-03")
  await expect(wednesday).toHaveCount(24)
  await expect(thursday).toHaveCount(24)

  /** Measure the visible bar in CSS pixels. */
  const box = async (
    /** Bar to measure. */
    bar: Locator,
  ) => (await bar.boundingBox())!
  const low = await box(wednesday.nth(7))
  const high = await box(wednesday.nth(15))
  expect(high.height).toBeGreaterThan(low.height)
  expect(high.x).toBeGreaterThan(low.x + low.width)
  expect(high.y + high.height).toBeCloseTo(low.y + low.height, 0)
  expect((await box(thursday.nth(15))).height).toBeGreaterThan(high.height)
  expect(await wednesday.nth(7).getAttribute("fill")).not.toBe(
    await wednesday.nth(15).getAttribute("fill"),
  )
})

test("shows clear, cloudy, and rainy nights in dark gray in both forecast states", async ({
  page,
}) => {
  await open(page)
  const tuesday = page.locator('[data-day="2026-12-01"][aria-label]')
  const wednesday = page.locator('[data-day="2026-12-02"][aria-label]')
  const nightHours = [
    tuesday.getByTitle(/^02:00 · Clear night/),
    wednesday.getByTitle(/^02:00 · Cloudy/),
    wednesday.getByTitle(/^17:00 · Rain/),
  ]
  const daytimeRain = wednesday.getByTitle(/^14:00 · Rain/)

  const strip = wednesday.getByRole("button", { name: "Weather forecast", exact: true })
  for (const expanded of ["false", "true"]) {
    await expect(strip).toHaveAttribute("aria-expanded", expanded)
    for (const hour of nightHours) {
      await expect(hour).toHaveCSS("background-color", "rgb(38, 38, 38)")
      await expect(hour).toHaveCSS("background-image", "none")
    }
    await expect(daytimeRain).toHaveCSS("background-image", /repeating-linear-gradient/)
    if (expanded === "false") await page.keyboard.press("f")
  }
})

test("expands the forecast in place from the weather strip or the F shortcut", async ({ page }) => {
  await open(page, openMeteoFixture("2026-12-05"))
  await page.getByRole("button", { name: "Keyboard shortcuts" }).click()
  const shortcuts = page.getByRole("dialog", { name: "Keyboard shortcuts" })
  await expect(shortcuts.getByText("Weather forecast").locator("..")).toContainText("F")
  await page.keyboard.press("Escape")

  const wednesday = page.locator('[data-day="2026-12-02"][aria-label]')
  const strip = wednesday.getByRole("button", { name: "Weather forecast", exact: true })
  const moon = wednesday.getByRole("img", { name: "Waning crescent" })
  const location = page.getByText("Barcelona", { exact: true })
  await expect(strip).toHaveAttribute("aria-expanded", "false")
  await expect(moon).toBeHidden()
  await expect(location).toBeHidden()
  const thin = (await strip.boundingBox())!
  await strip.click()
  await expect(strip).toHaveAttribute("aria-expanded", "true")
  await expect
    .poll(async () => (await strip.boundingBox())!.height)
    .toBeGreaterThan(thin.height + 30)
  await strip.evaluate(element =>
    Promise.all(element.getAnimations({ subtree: true }).map(animation => animation.finished)),
  )
  const thick = (await strip.boundingBox())!
  expect(thick.x).toBe(thin.x)
  expect(thick.y).toBe(thin.y)
  expect(thick.width).toBe(thin.width)

  const chart = wednesday.getByRole("img", { name: "Hourly temperature" })
  const rain = wednesday.getByRole("img", { name: /15:00 · Rain · 12°C/ })
  await expect(chart).toBeVisible()
  await expect(rain).toBeVisible()
  const chartBox = (await chart.boundingBox())!
  const rainBox = (await rain.boundingBox())!
  expect(chartBox.x).toBeCloseTo(thick.x, 0)
  expect(chartBox.width).toBeCloseTo(thick.width, 0)
  expect(rainBox.x + rainBox.width / 2 - thick.x).toBeCloseTo((thick.width * 15) / 24, 0)
  await expect(moon).toBeVisible()
  await expect(wednesday.getByRole("img", { name: "High 12°" })).toBeVisible()
  await expect(wednesday.getByRole("img", { name: "Low 9°" })).toBeVisible()
  const moonBox = (await moon.boundingBox())!
  expect(moonBox.width).toBeGreaterThan(8)
  expect(moonBox.width).toBeLessThan(15)
  expect(moonBox.y + moonBox.height).toBeLessThan(rainBox.y)

  const week = await visibleWeek(page.getByTestId("week-scroller"))
  expect(week).toHaveLength(7)
  const firstDay = page.locator(`[data-day="${week[0]}"][aria-label]`)
  await expect(firstDay.getByText("Barcelona", { exact: true })).toBeVisible()
  const locationBox = (await location.boundingBox())!
  expect(locationBox.y + locationBox.height / 2).toBeCloseTo(moonBox.y + moonBox.height / 2, 0)
  for (const date of week) {
    const day = page.locator(`[data-day="${date}"][aria-label]`)
    const phase = day.getByRole("img", {
      name: /^(New moon|Full moon|First quarter|Last quarter|(Waxing|Waning) (crescent|gibbous))$/,
    })
    await expect(phase).toHaveCount(1)
    const dayBox = (await day.boundingBox())!
    const phaseBox = (await phase.boundingBox())!
    expect(phaseBox.x + phaseBox.width / 2 - dayBox.x).toBeCloseTo(dayBox.width / 2, 0)
    expect(phaseBox.y).toBe(moonBox.y)
  }
  const tuesday = page.locator('[data-day="2026-12-01"][aria-label]')
  await expect(tuesday.getByRole("img", { name: "Last quarter" })).toBeVisible()

  await strip.click()
  await expect(strip).toHaveAttribute("aria-expanded", "false")
  await expect(chart).toBeHidden()
  await expect(moon).toBeHidden()
  await expect(location).toBeHidden()
  await expect.poll(async () => (await strip.boundingBox())!.height).toBe(thin.height)
  await expect(strip).toBeFocused()

  await page.keyboard.press("Space")
  await expect(chart).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(chart).toBeHidden()
  await expect(strip).toBeFocused()

  await page.keyboard.press("f")
  await expect(chart).toBeVisible()
  await page.keyboard.press("n")
  const sunday = page.locator('[data-day="2026-12-06"][aria-label]')
  const sundayChart = sunday.getByRole("img", { name: "Hourly temperature" })
  await expect(sundayChart).toBeInViewport()
  await expect(sunday.getByText("Barcelona", { exact: true })).toBeInViewport()
  await expect(chart).not.toBeInViewport()
  await page.keyboard.press("f")
  await expect(sundayChart).toBeHidden()
})

test("thickens the forecast band on hover while keeping the strip and labels in place", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await open(page)
  const wednesday = page.locator('[data-day="2026-12-02"][aria-label]')
  const strip = wednesday.getByRole("button", { name: "Weather forecast", exact: true })
  const hour = wednesday.getByTitle(/^14:00 · Rain · 12°C/)
  const high = wednesday.getByRole("img", { name: "High 12°" })
  for (const expanded of ["false", "true"]) {
    await page.mouse.move(0, 0)
    await expect(strip).toHaveAttribute("aria-expanded", expanded)
    const band = (await hour.boundingBox())!
    const labels = await high.boundingBox()
    const header = await wednesday.boundingBox()
    await hour.hover({ position: { x: 1, y: 1 } })
    await expect(strip).toHaveCSS("background-color", "rgba(0, 0, 0, 0)")
    const thicker = (await hour.boundingBox())!
    expect(thicker.height).toBeGreaterThan(band.height)
    expect(thicker.y + thicker.height / 2).toBe(band.y + band.height / 2)
    expect(await high.boundingBox()).toEqual(labels)
    expect(await wednesday.boundingBox()).toEqual(header)
    if (expanded === "false") await hour.click()
  }
})

test("names the device location only when its forecast arrives", async ({ page, context }) => {
  const latitude = 41.918
  const longitude = 3.205
  await context.grantPermissions(["geolocation"])
  await context.setGeolocation({ latitude, longitude })
  await page.addInitScript(() => {
    const geolocation = navigator.geolocation
    const request = geolocation.getCurrentPosition.bind(geolocation)
    geolocation.getCurrentPosition = (...args) => {
      addEventListener("use-device-position", () => request(...args), { once: true })
    }
  })

  await open(page)
  const deviceForecast = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
  })
  const forDevice = (url: URL) =>
    [...deviceForecast].every(([key, value]) => url.searchParams.get(key) === value)
  const { promise: deviceReady, resolve: releaseDevice } = Promise.withResolvers<void>()
  await page.route(
    url => url.hostname === "api.open-meteo.com" && forDevice(url),
    async route => {
      await deviceReady
      await route.fallback()
    },
  )
  await page.route("https://api.bigdatacloud.net/data/reverse-geocode-client?**", route =>
    route.fulfill({
      json: forDevice(new URL(route.request().url())) ? { locality: "Tamariu" } : {},
      headers: { "access-control-allow-origin": "*" },
    }),
  )

  const wednesday = page.locator('[data-day="2026-12-02"][aria-label]')
  await expect(wednesday.getByRole("button", { name: "Weather forecast" })).toBeVisible()
  await page.keyboard.press("f")
  const fallbackName = page.getByText("Barcelona", { exact: true })
  await expect(fallbackName).toBeVisible()
  const deviceRequest = page.waitForRequest(request => forDevice(new URL(request.url())))
  await page.evaluate(() => dispatchEvent(new Event("use-device-position")))
  await deviceRequest
  await expect(fallbackName).toBeVisible()
  releaseDevice()
  await expect(page.getByText("Tamariu", { exact: true })).toBeVisible()
})

test("shades the night and labels Barcelona's sunrise and sunset", async ({ page }) => {
  await open(page)
  // The week opens on Sunday 29 November: sunrise just before 8:00, sunset around 17:20.
  await expect(page.getByTitle("Sunrise")).toHaveText(/^7:5\d$/)
  await expect(page.getByTitle("Sunset")).toHaveText(/^17:2\d$/)
})

test("fills timed events with their calendar color and keeps the title and time legible", async ({
  page,
}) => {
  await open(page)

  const designReview = page.getByRole("button", { name: "Calendar design review, 17:00–18:00" })
  await expect(designReview).toHaveCSS("background-color", "rgb(37, 99, 235)")
  await expect(designReview.getByText("Calendar design review")).toHaveCSS(
    "color",
    "rgb(255, 255, 255)",
  )
  await expect(designReview.getByText("17:00–18:00")).toHaveCSS("color", "rgb(255, 255, 255)")

  await page.keyboard.press("d")
  const wednesday = page.getByRole("group", { name: "Wednesday 2 December" })
  const dentist = wednesday.getByRole("button", { name: "Dentist, 12:00–13:00" })
  await expect(dentist).toBeInViewport()
  await expect(dentist).toHaveCSS("background-color", "rgb(22, 163, 74)")
  await expect(dentist.getByText("Dentist")).toHaveCSS("color", "rgb(0, 0, 0)")
  await expect(dentist.getByText(/12:00–13:00/)).toHaveCSS("color", "rgb(0, 0, 0)")

  const standup = wednesday.getByRole("button", { name: "Standup, 16:00–16:15" })
  await expect(standup.getByText("Standup")).toHaveCSS("color", "rgb(255, 255, 255)")
  await expect(standup.getByText("16:00")).toHaveCSS("color", "rgb(255, 255, 255)")
})

test("fills month event strips with the calendar color and keeps the title legible", async ({
  page,
}) => {
  await open(page)
  await createAllDayEvent(page, { title: "Day off", from: "2026-12-03", through: "2026-12-05" })
  await page.keyboard.press("m")
  const month = page.getByTestId("month-scroller")
  const trip = month.getByRole("button", { name: "Day off", exact: true })
  await expect(trip).toHaveCSS("color", "rgb(255, 255, 255)")
  await expect(trip.locator("[aria-hidden]")).toHaveCSS("background-color", "rgb(37, 99, 235)")
  const holiday = month.getByRole("button", { name: "Constitution Day", exact: true })
  await expect(holiday).toHaveCSS("color", "rgb(0, 0, 0)")
  await expect(holiday.locator("[aria-hidden]")).toHaveCSS("background-color", "rgb(217, 119, 6)")
})

// One hour on the week grid.
const HOUR = 44

test.describe("editing in the week view", () => {
  test("selects an event to show its details", async ({ page }) => {
    await open(page)
    await page.getByRole("button", { name: "Dentist, 12:00–13:00" }).click()
    await expect(page.getByRole("article", { name: "Dentist" })).toContainText("Dr. Puig, Gràcia")
    await page.keyboard.press("Escape")
    await expect(page.getByRole("article")).toHaveCount(0)
  })

  test("moves an event by dragging, snapping to 15 minutes", async ({ page }) => {
    await open(page)
    await drag(page, page.getByRole("button", { name: "Dentist, 12:00–13:00" }), 0, HOUR + 5)
    await expect(page.getByRole("button", { name: "Dentist, 13:00–14:00" })).toBeVisible()
  })

  test("moves an event to another day", async ({ page }) => {
    await open(page)
    const dentist = page.getByRole("button", { name: "Dentist, 12:00–13:00" })
    const width = (await page.getByRole("group", { name: "Thursday 3 December" }).boundingBox())!
      .width
    await drag(page, dentist, width, 0)
    const thursday = page.getByRole("group", { name: "Thursday 3 December" })
    await expect(thursday.getByRole("button", { name: "Dentist, 12:00–13:00" })).toBeVisible()
  })

  test("stretches an event by dragging its bottom edge", async ({ page }) => {
    await open(page)
    const dentist = page.getByRole("button", { name: "Dentist, 12:00–13:00" })
    const height = (await dentist.boundingBox())!.height
    await drag(page, dentist, 0, HOUR / 2, { x: 20, y: height - 2 })
    await expect(page.getByRole("button", { name: "Dentist, 12:00–13:30" })).toBeVisible()
  })

  test("asks which occurrences to move when an event repeats", async ({ page }) => {
    await open(page)
    const wednesday = page.getByRole("group", { name: "Wednesday 2 December" })
    await drag(page, wednesday.getByRole("button", { name: "Standup, 16:00–16:15" }), 0, -HOUR)
    const dialog = page.getByRole("dialog", { name: "Change recurring event" })
    await dialog.getByLabel("All events").check()
    await dialog.getByRole("button", { name: "Save" }).click()
    const monday = page.getByRole("group", { name: "Monday 30 November" })
    await expect(monday.getByRole("button", { name: "Standup, 15:00–15:15" })).toBeVisible()
  })

  test("sweeps out a new event on an empty stretch", async ({ page }) => {
    await open(page)
    const thursday = page.getByRole("group", { name: "Thursday 3 December" })
    await drag(page, thursday, 0, HOUR * 1.5, { x: 30, y: HOUR * 9 + 2 })
    const dialog = page.getByRole("dialog", { name: "New event" })
    await expect(dialog.getByLabel("Start", { exact: true })).toHaveValue("09:00")
    await expect(dialog.getByLabel("End", { exact: true })).toHaveValue("10:30")
    await dialog.getByLabel("Title").fill("Write the year-end letter")
    await dialog.getByRole("button", { name: "Save" }).click()
    await expect(
      thursday.getByRole("button", { name: "Write the year-end letter, 9:00–10:30" }),
    ).toBeVisible()
  })
})

test("re-snoozes a task by dragging it to another day", async ({ page }) => {
  await open(page)
  const task = page.getByRole("link", { name: "Renew car insurance" })
  const friday = page.locator('[data-day="2026-12-04"]')
  await task.dragTo(friday)
  await expect(friday.getByRole("link", { name: "Renew car insurance" })).toBeVisible()
  await expect(
    page.locator('[data-day="2026-12-02"]').getByRole("link", { name: "Renew car insurance" }),
  ).toHaveCount(0)
})

test("adds a suggested guest and a new address, then reopens the saved guest list", async ({
  page,
}) => {
  await open(page)
  const review = page.getByRole("button", { name: "Calendar design review, 17:00–18:00" })
  await review.click()
  await page.keyboard.press("e")
  const dialog = page.getByRole("dialog", { name: "Edit event" })
  const guests = dialog.getByRole("list", { name: "Guests and RSVP status" })
  await expect(guests.getByRole("listitem").filter({ hasText: "Brent Keller" })).toContainText(
    "Maybe",
  )
  await dialog.getByRole("button", { name: "Remove Brent Keller" }).click()
  const input = dialog.getByRole("combobox", { name: "Add guests" })
  await input.fill("Morgan")
  await expect(dialog.getByRole("option", { name: /Morgan Rivera/ })).toBeVisible()
  await input.press("ArrowDown")
  await input.press("Enter")
  await expect(guests.getByRole("listitem").filter({ hasText: "Morgan Rivera" })).toContainText(
    "Waiting",
  )
  await input.fill("outside@example.net")
  await input.press("Enter")
  await input.fill("Shane")
  await input.press("Escape")
  await expect(dialog).toBeVisible()
  await dialog.getByRole("button", { name: "Save" }).click()
  await review.click()
  await page.keyboard.press("e")
  await expect(guests.getByText("Morgan Rivera")).toBeVisible()
  await expect(guests.getByText("outside@example.net")).toBeVisible()
  await expect(guests.getByText("Brent Keller")).toHaveCount(0)
})

test("ranks frequent guests above matching address book contacts", async ({ page }) => {
  await open(page)
  await page.keyboard.press("c")
  const dialog = page.getByRole("dialog", { name: "New event" })
  await dialog.getByRole("combobox", { name: "Add guests" }).fill("Leslie")
  const matches = dialog.getByRole("option")
  await expect(matches).toHaveText([
    /Leslie Sage.*leslie.sage@example.com/,
    /Leslie Adams.*leslie.adams@example.com/,
  ])
})

test("accepts an invitation with the keyboard and lets me change my reply", async ({ page }) => {
  await open(page)
  const invite = page.getByRole("button", { name: /^1:1 with Brent,/ })
  await invite.press("Enter")
  const reply = page.getByRole("group", { name: "Reply" })
  await reply.getByRole("button", { name: "Accept" }).press("Enter")
  await expect(reply.getByRole("button", { name: "Accept", pressed: true })).toBeVisible()
  await page.keyboard.press("Escape")
  await invite.click()
  await expect(page.getByRole("article")).toContainText("Accepted")
  await reply.getByRole("button", { name: "Decline" }).click()
  await expect(invite).toBeHidden()
})

test("the event editor sends a reply only when I save", async ({ page }) => {
  await open(page)
  const invite = page.getByRole("button", { name: /^1:1 with Brent,/ })
  await invite.dblclick()
  const editor = page.getByRole("dialog", { name: "Edit event" })
  await editor.getByRole("button", { name: "Decline" }).click()
  await editor.getByRole("button", { name: "Cancel" }).click()
  await invite.dblclick()
  await expect(editor.getByRole("button", { name: "Decline", pressed: false })).toBeVisible()
  await editor.getByRole("button", { name: "Accept" }).click()
  await editor.getByRole("button", { name: "Save" }).click()
  await invite.click()
  await expect(page.getByRole("button", { name: "Accept", pressed: true })).toBeVisible()
})
