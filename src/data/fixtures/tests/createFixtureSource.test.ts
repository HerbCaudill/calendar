import { atHour, formatTime, toDayKey } from "@/lib/dates"
import { describe, expect, it } from "vitest"
import { createFixtureSource } from "../createFixtureSource"

/** Each day's Herb standup start time, Monday to Friday. */
const standups = async (source: ReturnType<typeof createFixtureSource>) =>
  (await source.listEvents(WEEK))
    .filter(e => e.title === "Standup" && e.calendarId === "herb")
    .sort((a, b) => a.start.getTime() - b.start.getTime())
    .map(e => `${toDayKey(e.start).slice(8)} ${formatTime(e.start)}`)

const standupOn = async (source: ReturnType<typeof createFixtureSource>, day: string) =>
  (await source.listEvents(WEEK)).find(
    e => e.title === "Standup" && e.calendarId === "herb" && toDayKey(e.start) === day,
  )!

const WEEK = { start: atHour("2026-11-30", 0), end: atHour("2026-12-07", 0) }

describe("fixture source edits", () => {
  it("creates events", async () => {
    const source = createFixtureSource()
    await source.createEvent!({
      calendarId: "herb",
      title: "Lunch with Calvin",
      start: atHour("2026-12-03", 13),
      end: atHour("2026-12-03", 14),
      allDay: false,
    })
    expect((await source.listEvents(WEEK)).map(e => e.title)).toContain("Lunch with Calvin")
  })

  it("moves one occurrence of a recurring event", async () => {
    const source = createFixtureSource()
    const wednesday = await standupOn(source, "2026-12-02")
    await source.updateEvent!(
      wednesday,
      { start: atHour("2026-12-02", 16.5), end: atHour("2026-12-02", 16.75) },
      "this",
    )
    expect(await standups(source)).toEqual([
      "30 16:00",
      "01 16:00",
      "02 16:30",
      "03 16:00",
      "04 16:00",
    ])
  })

  it("moves this and following occurrences", async () => {
    const source = createFixtureSource()
    const wednesday = await standupOn(source, "2026-12-02")
    await source.updateEvent!(
      wednesday,
      { start: atHour("2026-12-02", 15), end: atHour("2026-12-02", 15.25) },
      "following",
    )
    expect(await standups(source)).toEqual([
      "30 16:00",
      "01 16:00",
      "02 15:00",
      "03 15:00",
      "04 15:00",
    ])
  })

  it("moves every occurrence", async () => {
    const source = createFixtureSource()
    const wednesday = await standupOn(source, "2026-12-02")
    await source.updateEvent!(
      wednesday,
      { start: atHour("2026-12-02", 9), end: atHour("2026-12-02", 9.5) },
      "all",
    )
    expect(await standups(source)).toEqual(["30 9:00", "01 9:00", "02 9:00", "03 9:00", "04 9:00"])
  })

  it("deletes this and following occurrences", async () => {
    const source = createFixtureSource()
    await source.deleteEvent!(await standupOn(source, "2026-12-03"), "following")
    expect(await standups(source)).toEqual(["30 16:00", "01 16:00", "02 16:00"])
  })

  it("records Herb's reply to an invitation", async () => {
    const source = createFixtureSource()
    const invite = (await source.listEvents(WEEK)).find(e => e.title === "1:1 with Brent")!
    await source.respond!(invite, "tentative")
    const updated = (await source.listEvents(WEEK)).find(e => e.title === "1:1 with Brent")!
    expect(updated.attendees?.find(a => a.self)?.response).toBe("tentative")
  })
})
