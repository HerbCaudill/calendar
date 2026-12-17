import { AgendaView } from "@/components/AgendaView"
import { EditingContext } from "@/components/EditingContext"
import { MonthView } from "@/components/MonthView"
import { MiniMonth } from "@/components/MiniMonth"
import { PhoneMonth } from "@/components/PhoneMonth"
import { PhoneHeader } from "@/components/PhoneHeader"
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
import { useLeaveGuard } from "@/hooks/useLeaveGuard"
import { useNow } from "@/hooks/useNow"
import { useSettings, type PhoneView } from "@/hooks/useSettings"
import { usePhoneLayout } from "@/hooks/usePhoneLayout"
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
  useLeaveGuard(data.saving)
  const { settings, update, setMode } = useSettings(defaultGroups)
  const phone = usePhoneLayout()
  const view = phone ? settings.phoneView : settings.view
  const { weather, position, weatherPosition } = useWeather(settings.showWeather)
  const session = useGoogleSession(google)
  const [target, setTarget] = useState(() => viewTarget(view, today, false))
  const [leadingDay, setLeadingDay] = useState(target.day)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  // Keep the selected weekday as phone weeks scroll. Desktop month follows the middle of a row.
  const focus =
    leadingDay === target.day
      ? target.focus
      : phone && target.view === "week"
        ? addDays(leadingDay, daysBetween(target.day, target.focus))
        : target.view === "month"
          ? addDays(leadingDay, 3)
          : leadingDay
  // Today when it's on screen, otherwise the focused day.
  const todayOffset = daysBetween(leadingDay, today)
  const currentDay = !phone && todayOffset >= 0 && todayOffset < spanOf(view) ? today : focus
  // A resize can switch layouts while a date other than today is selected.
  if (target.view !== view) {
    const next = viewTarget(view, focus, false)
    setLeadingDay(next.day)
    setTarget(next)
  }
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
  const changeView = (next: PhoneView, day = currentDay) => {
    if (next === view && day === currentDay) return
    const nextTarget = viewTarget(next, day, false)
    if (phone) update({ phoneView: next })
    else if (next !== "three") update({ view: next })
    setLeadingDay(nextTarget.day)
    setTarget(nextTarget)
  }
  const step = (direction: 1 | -1) => {
    if (view === "month") {
      const [year, month] = focus.split("-").map(Number)
      const last = new Date(year, month + direction, 0).getDate()
      const date = new Date(
        year,
        month - 1 + direction,
        phone ? Math.min(last, Number(focus.slice(8))) : 1,
      )
      goTo(toDayKey(date))
    } else
      goTo(
        addDays(
          phone ? focus : leadingDay,
          direction * (view === "week" ? 7 : view === "three" ? 3 : 1),
        ),
      )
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
    "mod+/": () => !phone && setShortcutsOpen(true),
    "?": () => !phone && setShortcutsOpen(true),
    c: () => editing.create(),
  })

  const mobile = phone
    ? { focus, onDay: (day: DayKey) => changeView("day", day), weather }
    : undefined
  const viewProps = { store, data, settings, now, target, onFocusChange: setLeadingDay, mobile }
  const weekProps = { ...viewProps, weather, position, weatherPosition }
  const controls = {
    onToday: () => goTo(today),
    onStep: step,
    onViewChange: changeView,
    onNewEvent: () => editing.create(),
  }
  const sources = {
    data,
    settings,
    hasTasks: store.hasTasks,
    onModeChange: setMode,
    onSettingsChange: update,
  }
  const account = google ? { status: session.status, onSignIn: session.signIn } : undefined
  return (
    <EditingContext value={editing}>
      <div className="app-shell" data-phone={phone || undefined}>
        {phone ? (
          <PhoneHeader {...controls} {...sources} focus={focus} account={account} />
        ) : (
          <TopBar
            onShowShortcuts={() => setShortcutsOpen(true)}
            account={account}
            error={data.error}
          />
        )}
        <div className="flex min-h-0 flex-1">
          {!phone && (
            <Sidebar
              {...sources}
              navigation={
                <MiniMonth
                  today={today}
                  focus={view === "week" ? addDays(leadingDay, 3) : focus}
                  view={settings.view}
                  onSelectDay={day => goTo(day, true)}
                />
              }
              onColorChange={store.setCalendarColor}
            />
          )}
          <div className="flex min-w-0 flex-1 flex-col">
            {!phone && (
              <ViewHeader
                view={settings.view}
                focus={view === "month" ? focus : leadingDay}
                {...controls}
              />
            )}
            <main className="relative min-h-0 flex-1 overflow-hidden">
              {view === "week" && <WeekView key="week" daysPerView={7} {...weekProps} />}
              {view === "three" && <WeekView key="three" daysPerView={3} {...weekProps} />}
              {view === "day" && <WeekView key="day" daysPerView={1} {...weekProps} />}
              {view === "month" &&
                (mobile ? (
                  <PhoneMonth {...viewProps} mobile={mobile} onSelect={goTo} />
                ) : (
                  <MonthView {...viewProps} focus={focus} />
                ))}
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
  view: PhoneView,
  /** Date to bring into view. */
  focus: DayKey,
  /** Whether to animate the scroll. */
  smooth: boolean,
): ScrollTarget & { focus: DayKey; view: PhoneView } => ({
  view,
  day: view === "week" || view === "month" ? startOfWeek(focus, 0) : focus,
  focus,
  smooth,
})

/** Days each view shows from its leading edge. */
const spanOf = (view: PhoneView) => ({ day: 1, three: 3, week: 7, month: 35, agenda: 3 })[view]

type Props = {
  /** Where calendar data comes from. */
  store: CalendarStore
  /** Groups to start with before Herb defines his own. */
  defaultGroups: Group[]
  /** The Google connection; absent when running on fixtures. */
  google?: Google
}
