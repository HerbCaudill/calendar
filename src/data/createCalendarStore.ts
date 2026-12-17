import { addDays, atHour, daysBetween, startOfWeek, toDayKey, type DayKey } from "@/lib/dates"
import type { CalendarData } from "./CalendarData"
import { rankGuestHistory } from "./rankGuestHistory"
import type {
  CalendarEvent,
  CalendarSource,
  EventDraft,
  Interval,
  RecurrenceScope,
  Rsvp,
  SnoozedTask,
  TaskSource,
} from "./types"
import { withReply } from "./withReply"

/** Create a store that loads calendar data a week at a time and indexes it by day. */
export function createCalendarStore(
  /** Where calendars and events come from. */
  source: CalendarSource,
  /** Where snoozed tasks come from; without one, there are none. */
  taskSource?: TaskSource,
) {
  let data: CalendarData = {
    calendars: [],
    eventsByDay: new Map(),
    busyByDay: new Map(),
    tasksByDay: new Map(),
    saving: false,
  }
  const listeners = new Set<() => void>()
  const requested = new Set<DayKey>()
  let calendarsLoaded: Promise<void> | undefined

  const update = (next: Partial<CalendarData>) => {
    data = { ...data, ...next }
    for (const listener of listeners) listener()
  }

  let saves = 0
  /** Run a write, reporting that something is saving until every write has finished. */
  const saving = async <T>(write: () => Promise<T>) => {
    if (saves++ === 0) update({ saving: true })
    try {
      return await write()
    } finally {
      if (--saves === 0) update({ saving: false })
    }
  }

  const loadCalendars = () =>
    (calendarsLoaded ??= source.listCalendars().then(calendars => update({ calendars })))

  const saveCalendarColor = source.setCalendarColor?.bind(source)

  /** Load one run of consecutive missing weeks. */
  const loadWeeks = async (first: DayKey, weekCount: number) => {
    await loadCalendars()
    const end = addDays(first, weekCount * 7)
    const range = { start: atHour(first, 0), end: atHour(end, 0) }
    const freeBusyIds = data.calendars.filter(c => c.access === "freeBusy").map(c => c.id)
    // Busy blocks always come from the network, so events show first. Without busy blocks, say
    // offline, the week still shows its events.
    const busyLoaded = freeBusyIds.length
      ? source.listBusy(freeBusyIds, range).catch(() => ({}))
      : Promise.resolve({})
    const [events, tasks] = await Promise.all([
      source.listEvents(range),
      taskSource?.listSnoozedTasks(first, addDays(end, -1)) ?? [],
    ])
    const days = Array.from({ length: weekCount * 7 }, (_, i) => addDays(first, i))
    update({
      eventsByDay: indexEvents(data.eventsByDay, days, events),
      tasksByDay: indexTasks(data.tasksByDay, days, tasks),
    })
    const busy = await busyLoaded
    update({ busyByDay: indexBusy(data.busyByDay, days, busy) })
  }

  /** Load runs of weeks; record a failure and forget those weeks so they're tried again. */
  const load = (weeks: DayKey[]) =>
    Promise.all(
      runsOf(weeks).map(run =>
        loadWeeks(run[0], run.length).then(
          () => data.error && update({ error: undefined }),
          (error: unknown) => {
            for (const week of run) requested.delete(week)
            update({ error: error instanceof Error ? error.message : String(error) })
          },
        ),
      ),
    )

  /** Reload the calendar list and every week loaded so far. */
  const reload = async () => {
    calendarsLoaded = undefined
    await load([...requested].sort())
  }

  source.subscribe?.(() => void reload())

  /** Show a change straight away, save it, then reload; put things back if saving fails. */
  const edit = async (
    before: CalendarEvent | null,
    after: CalendarEvent | null,
    save: (() => Promise<unknown>) | undefined,
  ) => {
    const previous = data.eventsByDay
    update({ eventsByDay: replaceEvent(previous, before, after) })
    try {
      if (!save) throw new Error("This calendar can't be edited here")
      await saving(save)
      await reload()
    } catch (error) {
      update({
        eventsByDay: previous,
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }

  return {
    /** Get the current data; a new object after every change. */
    getSnapshot: () => data,

    /** Frequent guests from local events, including any Google events outside the loaded views. */
    async frequentGuests() {
      const history = await source.listGuestHistory?.().catch(() => undefined)
      if (history) return rankGuestHistory(history)
      const calendars = new Set(data.calendars.filter(c => c.kind === "mine").map(c => c.id))
      const visibleHistory = [...data.eventsByDay.values()]
        .flat()
        .filter(event => calendars.has(event.calendarId))
      return rankGuestHistory(visibleHistory)
    },

    /** Query the address book of the active calendar source. */
    searchContacts: source.searchContacts,

    /** Whether this store shows snoozed tasks at all. */
    hasTasks: Boolean(taskSource),

    /** Listen for changes; returns an unsubscribe function. */
    subscribe(
      /** Called after every change. */
      listener: () => void,
    ) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },

    /** Make sure every week touching a range of days is loaded or loading. */
    async ensureDays(
      /** First day. */
      start: DayKey,
      /** Last day, inclusive. */
      end: DayKey,
    ) {
      const first = startOfWeek(start)
      const weeks = Math.floor(daysBetween(first, end) / 7) + 1
      const missing = Array.from({ length: weeks }, (_, i) => addDays(first, i * 7)).filter(
        week => !requested.has(week),
      )
      for (const week of missing) requested.add(week)
      await load(missing)
    },

    /** Reload everything loaded so far, such as after signing in. */
    reload,

    /** Update the calendar's color everywhere as soon as the source saves it. */
    setCalendarColor:
      saveCalendarColor &&
      (async (id: string, color: string) => {
        await loadCalendars()
        const saved = await saving(() => saveCalendarColor(id, color))
        update({
          calendars: data.calendars.map(calendar =>
            calendar.id === id ? { ...calendar, color: saved } : calendar,
          ),
        })
      }),

    /** Fetch event fields that aren't included in the expanded calendar list. */
    readEventForEditing: source.readEventForEditing?.bind(source),

    /** Create an event. */
    createEvent: (
      /** What to create. */
      draft: EventDraft,
    ) =>
      edit(
        null,
        { id: `draft-${Date.now()}`, ...draft },
        source.createEvent && (() => source.createEvent!(draft)),
      ),

    /** Change an event or its series; only a single occurrence shows before saving finishes. */
    updateEvent: (
      /** The event as shown. */
      event: CalendarEvent,
      /** Fields to change. */
      changes: Partial<EventDraft>,
      /** Which occurrences to change. */
      scope: RecurrenceScope,
    ) =>
      edit(
        event,
        { ...event, ...changes },
        source.updateEvent && (() => source.updateEvent!(event, changes, scope)),
      ),

    /** Delete an event or part of its series. */
    deleteEvent: (
      /** The event as shown. */
      event: CalendarEvent,
      /** Which occurrences to delete. */
      scope: RecurrenceScope,
    ) => edit(event, null, source.deleteEvent && (() => source.deleteEvent!(event, scope))),

    /** Snooze a task until another day, showing it there straight away. */
    async snoozeTask(
      /** The task. */
      task: SnoozedTask,
      /** The new day. */
      day: DayKey,
    ) {
      const previous = data.tasksByDay
      const next = new Map(previous)
      const from = next.get(task.day)
      if (from)
        next.set(
          task.day,
          from.filter(t => t.id !== task.id),
        )
      const to = next.get(day)
      if (to) next.set(day, [...to, { ...task, day }])
      update({ tasksByDay: next })
      try {
        if (!taskSource?.snoozeTask) throw new Error("Tasks can't be re-snoozed here")
        await saving(() => taskSource.snoozeTask!(task, day))
      } catch (error) {
        update({
          tasksByDay: previous,
          error: error instanceof Error ? error.message : String(error),
        })
      }
    },

    /** Reply to an invitation. */
    respond: (
      /** The event. */
      event: CalendarEvent,
      /** Herb's answer. */
      response: Rsvp,
    ) =>
      edit(
        event,
        { ...event, attendees: withReply(event.attendees, response) },
        source.respond && (() => source.respond!(event, response)),
      ),
  }
}

/** Group sorted week starts into runs of consecutive weeks, so each run is one request. */
const runsOf = (weeks: DayKey[]) =>
  weeks.reduce<DayKey[][]>((runs, week) => {
    const run = runs.at(-1)
    if (run && addDays(run.at(-1)!, 7) === week) run.push(week)
    else runs.push([week])
    return runs
  }, [])

/** Add events to every day they touch, replacing what those days had. */
const indexEvents = (
  previous: Map<DayKey, CalendarEvent[]>,
  days: DayKey[],
  events: CalendarEvent[],
) => {
  const next = new Map(previous)
  for (const day of days) next.set(day, [])
  for (const event of events) for (const day of daysTouched(event)) next.get(day)?.push(event)
  return next
}

/** Swap one event for another in the days already loaded; either may be null. */
const replaceEvent = (
  eventsByDay: Map<DayKey, CalendarEvent[]>,
  before: CalendarEvent | null,
  after: CalendarEvent | null,
) => {
  const next = new Map(eventsByDay)
  if (before)
    for (const day of daysTouched(before)) {
      const events = next.get(day)
      if (events)
        next.set(
          day,
          events.filter(e => e.id !== before.id || e.calendarId !== before.calendarId),
        )
    }
  if (after)
    for (const day of daysTouched(after)) {
      const events = next.get(day)
      if (events) next.set(day, [...events, after])
    }
  return next
}

/** Add busy times to every day they touch, replacing what those days had. */
const indexBusy = (
  previous: Map<DayKey, Record<string, Interval[]>>,
  days: DayKey[],
  busy: Record<string, Interval[]>,
) => {
  const next = new Map(previous)
  for (const day of days) next.set(day, {})
  for (const [calendarId, intervals] of Object.entries(busy))
    for (const interval of intervals)
      for (const day of daysTouched(interval)) {
        const forDay = next.get(day)
        if (forDay) (forDay[calendarId] ??= []).push(interval)
      }
  return next
}

/** Add tasks to their days, replacing what those days had. */
const indexTasks = (previous: Map<DayKey, SnoozedTask[]>, days: DayKey[], tasks: SnoozedTask[]) => {
  const next = new Map(previous)
  for (const day of days) next.set(day, [])
  for (const task of tasks) next.get(task.day)?.push(task)
  return next
}

/** List the days a span touches; its exclusive end does not count. */
const daysTouched = ({ start, end }: Interval) => {
  const first = toDayKey(start)
  const last = toDayKey(new Date(Math.max(start.getTime(), end.getTime() - 1)))
  return Array.from({ length: daysBetween(first, last) + 1 }, (_, i) => addDays(first, i))
}

/** A calendar store. */
export type CalendarStore = ReturnType<typeof createCalendarStore>
