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
  const { weather, position } = useWeather(settings.showWeather)
  const session = useGoogleSession(google, store)
  const [focus, setFocus] = useState(today)
  const [target, setTarget] = useState<ScrollTarget>(() => ({
    day: alignTo(view, today),
    smooth: false,
  }))
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  // Today when it's on screen, otherwise the focused day.
  const currentDay =
    daysBetween(focus, today) >= 0 && daysBetween(focus, today) < spanOf(view) ? today : focus
  const { editing, dialogs } = useEventEditing(store, data.calendars, currentDay, now)

  const goTo = useCallback(
    (day: DayKey, smooth = true) => setTarget({ day: alignTo(view, day), smooth }),
    [view],
  )
  const changeView = (next: View) => {
    if (next === view) return
    update({ view: next })
    setTarget({ day: alignTo(next, currentDay), smooth: false })
  }
  const step = (direction: 1 | -1) => {
    if (view === "month") {
      const [year, month] = focus.split("-").map(Number)
      const first = new Date(year, month - 1 + direction, 1)
      goTo(toDayKey(first))
    } else goTo(addDays(focus, direction * (view === "week" ? 7 : 1)))
  }

  useHotkeys({
    d: () => changeView("day"),
    w: () => changeView("week"),
    m: () => changeView("month"),
    a: () => changeView("agenda"),
    t: () => goTo(today),
    ArrowLeft: () => step(-1),
    ArrowRight: () => step(1),
    "mod+/": () => setShortcutsOpen(true),
    "?": () => setShortcutsOpen(true),
    n: () => editing.create(),
  })

  const viewProps = { store, data, settings, now, target, onFocusChange: setFocus }
  const weekProps = { ...viewProps, weather, position }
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
            focus={view === "week" ? addDays(focus, 3) : focus}
            view={view}
            onSelectDay={day => goTo(day)}
            onModeChange={setMode}
            onSettingsChange={update}
          />
          <div className="flex min-w-0 flex-1 flex-col">
            <ViewHeader
              view={view}
              focus={focus}
              onToday={() => goTo(today)}
              onStep={step}
              onViewChange={changeView}
              onNewEvent={() => editing.create()}
            />
            <main className="relative min-h-0 flex-1 overflow-hidden">
              {view === "week" && <WeekView key="week" daysPerView={7} {...weekProps} />}
              {view === "day" && <WeekView key="day" daysPerView={1} {...weekProps} />}
              {view === "month" && <MonthView {...viewProps} />}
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

/** Get the day a view puts at its leading edge to show a given day. */
const alignTo = (view: View, day: DayKey) =>
  view === "week"
    ? startOfWeek(day)
    : // The month view shows the week before, so the day's week is the second row.
      view === "month"
      ? addDays(startOfWeek(day), -7)
      : day

/** Days each view shows from its focus day. */
const spanOf = (view: View) => ({ day: 1, week: 7, month: 21, agenda: 3 })[view]

type Props = {
  /** Where calendar data comes from. */
  store: CalendarStore
  /** Groups to start with before Herb defines his own. */
  defaultGroups: Group[]
  /** The Google connection; absent when running on fixtures. */
  google?: Google
}
