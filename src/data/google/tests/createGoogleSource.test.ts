import { describe, expect, it, vi } from "vitest"
import { createGoogleSource } from "../createGoogleSource"
import { GoogleApiError } from "../GoogleApiError"
import type { GoogleApi } from "../createGoogleApi"
import type { GoogleEvent } from "../types"

describe("createGoogleSource", () => {
  it("lists calendars in their closest palette colors without changing Google", async () => {
    const { source, api } = setup()
    expect(await source.listCalendars()).toEqual([
      {
        id: "herb@example.com",
        name: "Herb",
        color: "#00d3f3",
        access: "events",
        kind: "mine",
        writable: true,
        primary: true,
        defaultReminders: [{ method: "popup", minutes: 10 }],
      },
      {
        id: "es.spain#holiday@group.v.calendar.google.com",
        name: "Holidays in Spain",
        holidays: true,
        color: "#e17100",
        access: "events",
        kind: "mine",
        writable: false,
      },
      {
        id: "c_0123abcd@group.calendar.google.com",
        name: "Tamariu House",
        color: "#f0b100",
        access: "events",
        kind: "mine",
        writable: true,
      },
      {
        id: "leslie@example.com",
        name: "Leslie",
        color: "#7f22fe",
        access: "events",
        kind: "person",
        writable: true,
      },
      {
        id: "shane@example.com",
        name: "Shane",
        color: "#7f22fe",
        access: "freeBusy",
        kind: "person",
        writable: false,
      },
    ])
    await source.sync()
    expect(api.patch).not.toHaveBeenCalled()
  })

  it("syncs each calendar once and serves events in a range from the cache", async () => {
    const { source, api } = setup()
    await source.listCalendars()
    const first = await source.listEvents(DEC_2)
    const second = await source.listEvents(DEC_2)
    expect(first.map(e => e.title)).toEqual(["Review", "Standup"])
    expect(second).toHaveLength(2)
    // Four calendars with event access, each read once, Herb's in two pages; Shane's isn't read.
    expect(eventCalls(api)).toHaveLength(5)
  })

  it("applies incremental changes from the sync token and tells subscribers", async () => {
    const { source, api, server } = setup()
    await source.listCalendars()
    await source.listEvents(DEC_2)
    const listener = vi.fn()
    source.subscribe!(listener)
    server.changes = [
      { ...review, summary: "Design review" },
      { id: "review-old", status: "cancelled" },
    ]
    await source.sync()
    expect(eventCalls(api).at(-3)?.[1]).toMatchObject({ syncToken: "token-1" })
    expect((await source.listEvents(DEC_2)).map(e => e.title)).toEqual(["Design review", "Standup"])
    expect(listener).toHaveBeenCalled()
  })

  it("starts over when Google says the sync token has expired", async () => {
    const { source, api, server } = setup()
    await source.listCalendars()
    await source.listEvents(DEC_2)
    server.expired = true
    await source.sync()
    const herbCalls = eventCalls(api).filter(([path]) => path.includes("herb%40example.com"))
    expect(herbCalls.at(-1)?.[1]).not.toHaveProperty("syncToken")
  })

  it("serves cached events before syncing again", async () => {
    const cache = new Map<string, unknown>()
    const first = setup(cache)
    await first.source.listCalendars()
    await first.source.listEvents(DEC_2)
    const second = setup(cache)
    second.server.offline = true
    expect((await second.source.listCalendars()).map(c => c.name)).toContain("Herb")
    expect(await second.source.listEvents(DEC_2)).toHaveLength(2)
  })

  it("uses the full local event cache for guest history without asking Google again", async () => {
    const cache = new Map<string, unknown>()
    const { source } = setup(cache)
    await source.listCalendars()
    await source.listEvents(DEC_2)

    const offline = setup(cache)
    offline.server.offline = true
    await offline.source.listCalendars()
    const history = await offline.source.listGuestHistory!()
    expect(history.map(event => event.title)).toEqual(["Review", "Old review"])
    expect(offline.api.get).not.toHaveBeenCalled()
  })

  it("snaps existing cached Google colors without waiting for Google", async () => {
    const cache = new Map<string, unknown>([
      ["calendars", [{ id: "herb@example.com", name: "Herb", color: "#9fc6e7" }]],
    ])
    const { source, api, server } = setup(cache)
    server.offline = true
    expect(await source.listCalendars()).toMatchObject([{ name: "Herb", color: "#00d3f3" }])
    expect(api.get).not.toHaveBeenCalled()
    expect(api.patch).not.toHaveBeenCalled()
  })

  it("refreshes the calendar list when it syncs", async () => {
    const cache = new Map<string, unknown>()
    await setup(cache).source.listCalendars()
    const second = setup(cache)
    await second.source.listCalendars()
    second.server.renamed = true
    await second.source.sync()
    expect((await second.source.listCalendars()).map(c => c.name)).toContain("Herb Caudill")
  })

  it("asks Google for free/busy times", async () => {
    const { source } = setup()
    const busy = await source.listBusy(["shane@example.com"], DEC_2)
    expect(busy["shane@example.com"]).toEqual([
      { start: new Date("2026-12-02T15:00:00+01:00"), end: new Date("2026-12-02T16:15:00+01:00") },
    ])
  })

  it("saves a read-only calendar's color in the calendar list and refreshes the cache", async () => {
    const cache = new Map<string, unknown>()
    const { source, api } = setup(cache)
    const id = "es.spain#holiday@group.v.calendar.google.com"
    await source.listCalendars()
    vi.mocked(api.patch).mockResolvedValue({ backgroundColor: "#FF8904" })

    await expect(source.setCalendarColor!(id, "#ff8904")).resolves.toBe("#ff8904")
    expect(api.patch).toHaveBeenCalledWith(
      "/users/me/calendarList/es.spain%23holiday%40group.v.calendar.google.com",
      { backgroundColor: "#ff8904", foregroundColor: "#000000" },
      { colorRgbFormat: true },
    )
    const reloaded = setup(cache)
    reloaded.server.offline = true
    for (const current of [source, reloaded.source]) {
      expect((await current.listCalendars()).find(calendar => calendar.id === id)?.color).toBe(
        "#ff8904",
      )
    }
  })
})

/** Calls to an events list. */
const eventCalls = (api: GoogleApi) =>
  vi.mocked(api.get).mock.calls.filter(([path]) => path.endsWith("/events")) as [
    string,
    Record<string, unknown>,
  ][]

/** A fake Google with three calendars, one event change queue, and a shared cache. */
const setup = (cache = new Map<string, unknown>()) => {
  const server = {
    changes: [] as GoogleEvent[],
    expired: false,
    offline: false,
    stalled: false,
    renamed: false,
  }
  const get = vi.fn(async (path: string, params: Record<string, unknown> = {}) => {
    if (server.offline) throw new TypeError("Failed to fetch")
    if (server.stalled) return new Promise(() => {})
    if (path === "/users/me/calendarList")
      return {
        items: [
          {
            id: "herb@example.com",
            summary: "herb@example.com",
            summaryOverride: server.renamed ? "Herb Caudill" : "Herb",
            backgroundColor: "#9fc6e7",
            primary: true,
            defaultReminders: [{ method: "popup", minutes: 10 }],
            accessRole: "owner",
          },
          {
            id: "es.spain#holiday@group.v.calendar.google.com",
            summary: "Holidays in Spain",
            backgroundColor: "#d97706",
            accessRole: "reader",
          },
          {
            id: "c_0123abcd@group.calendar.google.com",
            summary: "Tamariu House",
            backgroundColor: "#ffad46",
            accessRole: "owner",
          },
          {
            id: "leslie@example.com",
            summary: "leslie@example.com",
            backgroundColor: "#7c3aed",
            // As a Workspace admin, Herb can own colleagues' calendars; they're still theirs.
            accessRole: "owner",
          },
          {
            id: "shane@example.com",
            summary: "shane@example.com",
            backgroundColor: "#7c3aed",
            accessRole: "freeBusyReader",
          },
        ],
      }
    const isHerb = path.includes("herb%40example.com")
    if (params.syncToken) {
      if (server.expired) throw new GoogleApiError(410, "Sync token is no longer valid")
      return { items: isHerb ? server.changes : [], nextSyncToken: "token-2" }
    }
    // Herb's calendar comes back in two pages.
    if (isHerb && !params.pageToken) return { items: [review, yesterday], nextPageToken: "page-2" }
    if (isHerb) return { items: [], nextSyncToken: "token-1" }
    return { items: path.includes("leslie") ? [standup] : [], nextSyncToken: "token-1" }
  })
  const post = vi.fn(async () => ({
    calendars: {
      "shane@example.com": {
        busy: [{ start: "2026-12-02T15:00:00+01:00", end: "2026-12-02T16:15:00+01:00" }],
      },
    },
  }))
  const api = { get, post, patch: vi.fn(), delete: vi.fn() } as unknown as GoogleApi
  const store = {
    get: async <T>(key: string) => cache.get(key) as T | undefined,
    set: async (key: string, value: unknown) => void cache.set(key, structuredClone(value)),
  }
  const source = createGoogleSource({ api, cache: store, now: () => new Date(2026, 11, 2, 10, 40) })
  return { source, api, server }
}

const DEC_2 = { start: new Date(2026, 11, 2), end: new Date(2026, 11, 3) }

const review: GoogleEvent = {
  id: "review",
  summary: "Review",
  start: { dateTime: "2026-12-02T12:00:00+01:00" },
  end: { dateTime: "2026-12-02T13:00:00+01:00" },
}

const standup: GoogleEvent = {
  id: "standup",
  summary: "Standup",
  start: { dateTime: "2026-12-02T16:00:00+01:00" },
  end: { dateTime: "2026-12-02T16:15:00+01:00" },
}

const yesterday: GoogleEvent = {
  id: "review-old",
  summary: "Old review",
  start: { dateTime: "2026-12-01T12:00:00+01:00" },
  end: { dateTime: "2026-12-01T13:00:00+01:00" },
}
