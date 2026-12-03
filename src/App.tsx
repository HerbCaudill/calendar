import { AgendaView } from "@/components/AgendaView"
import { EditingContext } from "@/components/EditingContext"
import { MonthView } from "@/components/MonthView"
import { ShortcutsDialog } from "@/components/ShortcutsDialog"
import { Sidebar } from "@/components/Sidebar"
import { TopBar } from "@/components/TopBar"
import { ViewHeader } from "@/components/ViewHeader"
import { WeekView } from "@/components/WeekView"
import type { CalendarStore } from "@/data/createCalendarStore"
import type { Group } from "@/data/types"
import { useCalendarData } from "@/hooks/useCalendarData"
import { useEventEditing } from "@/hooks/useEventEditing"
import type { ScrollTarget } from "@/hooks/useEndlessScroll"
import { useGoogleSession, type Google } from "@/hooks/useGoogleSession"
import { useHotkeys } from "@/hooks/useHotkeys"
import { useNow } from "@/hooks/useNow"
import { useSettings, type View } from "@/hooks/useSettings"
import { useWeather } from "@/hooks/useWeather"
import { addDays, daysBetween, startOfWeek, toDayKey, type DayKey } from "@/lib/dates"
import { useCallback, useState } from "react"

/** The calendar: a fixed top bar, a sidebar, and the current view. */
export function App(
  /** Component props. */
  { store, defaultGroups, google }: Props,
) {
  const now = useNow()
  const today = toDayKey(now)
  const data = useCalendarData(store)
  const { settings, update, setMode } = useSettings(defaultGroups)
  const { view } = settings
  const { weather, position, weatherPosition } = useWeather(settings.showWeather)
  const session = useGoogleSession(google)
  const [target, setTarget] = useState(() => viewTarget(view, today, false))
  const [leadingDay, setLeadingDay] = useState(target.day)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  // Keep the requested date when its row spans two months. When scrolling, use the middle of the row.
  const focus =
    leadingDay === target.day
      ? target.focus
      : view === "month"
        ? addDays(leadingDay, 3)
        : leadingDay
  // Today when it's on screen, otherwise the focused day.
  const todayOffset = daysBetween(leadingDay, today)
  const currentDay = todayOffset >= 0 && todayOffset < spanOf(view) ? today : focus
  const { editing, dialogs } = useEventEditing(store, data.calendars, settings, currentDay, now)

  const goTo = useCallback(
    (day: DayKey, smooth = false) => {
      const nextTarget = viewTarget(view, day, smooth)
      // Repeated navigation keys need the new leading day before the next browser scroll event.
      if (!smooth) setLeadingDay(nextTarget.day)
      setTarget(nextTarget)
    },
    [view],
  )
  const changeView = (next: View) => {
    if (next === view) return
    const nextTarget = viewTarget(next, currentDay, false)
    update({ view: next })
    setLeadingDay(nextTarget.day)
    setTarget(nextTarget)
  }
  const step = (direction: 1 | -1) => {
    if (view === "month") {
      const [year, month] = focus.split("-").map(Number)
      const first = new Date(year, month - 1 + direction, 1)
      goTo(toDayKey(first))
    } else goTo(addDays(leadingDay, direction * (view === "week" ? 7 : 1)))
  }

  useHotkeys({
    d: () => changeView("day"),
    w: () => changeView("week"),
    m: () => changeView("month"),
    a: () => changeView("agenda"),
    t: () => goTo(today),
    p: () => step(-1),
    n: () => step(1),
    ArrowLeft: () => step(-1),
    ArrowRight: () => step(1),
    "mod+/": () => setShortcutsOpen(true),
    "?": () => setShortcutsOpen(true),
    c: () => editing.create(),
  })

  const viewProps = { store, data, settings, now, target, onFocusChange: setLeadingDay }
  const weekProps = { ...viewProps, weather, position, weatherPosition }
  return (
    <EditingContext value={editing}>
      <div className="app-shell">
        <TopBar
          onShowShortcuts={() => setShortcutsOpen(true)}
          account={google ? { status: session.status, onSignIn: session.signIn } : undefined}
          error={data.error}
        />
        <div className="flex min-h-0 flex-1">
          <Sidebar
            data={data}
            settings={settings}
            hasTasks={store.hasTasks}
            today={today}
            focus={view === "week" ? addDays(leadingDay, 3) : focus}
            view={view}
            onSelectDay={day => goTo(day, true)}
            onModeChange={setMode}
            onColorChange={store.setCalendarColor}
            onSettingsChange={update}
          />
          <div className="flex min-w-0 flex-1 flex-col">
            <ViewHeader
              view={view}
              focus={view === "month" ? focus : leadingDay}
              onToday={() => goTo(today)}
              onStep={step}
              onViewChange={changeView}
              onNewEvent={() => editing.create()}
            />
            <main className="relative min-h-0 flex-1 overflow-hidden">
              {view === "week" && <WeekView key="week" daysPerView={7} {...weekProps} />}
              {view === "day" && <WeekView key="day" daysPerView={1} {...weekProps} />}
              {view === "month" && <MonthView {...viewProps} focus={focus} />}
              {view === "agenda" && <AgendaView {...viewProps} />}
            </main>
          </div>
        </div>
        {shortcutsOpen && <ShortcutsDialog onClose={() => setShortcutsOpen(false)} />}
        {dialogs}
      </div>
    </EditingContext>
  )
}

/** Get the requested date and the leading day that brings it into view. */
const viewTarget = (
  /** View to scroll. */
  view: View,
  /** Date to bring into view. */
  focus: DayKey,
  /** Whether to animate the scroll. */
  smooth: boolean,
): ScrollTarget & { focus: DayKey } => ({
  day: view === "week" || view === "month" ? startOfWeek(focus, 0) : focus,
  focus,
  smooth,
})

/** Days each view shows from its leading edge. */
const spanOf = (view: View) => ({ day: 1, week: 7, month: 35, agenda: 3 })[view]

type Props = {
  /** Where calendar data comes from. */
  store: CalendarStore
  /** Groups to start with before Herb defines his own. */
  defaultGroups: Group[]
  /** The Google connection; absent when running on fixtures. */
  google?: Google
}
