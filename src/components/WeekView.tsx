import type { CalendarStore } from "@/data/createCalendarStore"
import { layoutAllDay } from "@/data/layoutAllDay"
import { selectDay, type DayItems } from "@/data/selectDay"
import { sunTimes } from "@/data/weather/sunTimes"
import type { Position, Weather } from "@/data/weather/types"
import { useDoubleClickEdit } from "@/hooks/useDoubleClickEdit"
import { useElementSize } from "@/hooks/useElementSize"
import { useEndlessScroll } from "@/hooks/useEndlessScroll"
import { useEventHotkeys } from "@/hooks/useEventHotkeys"
import { useGridDrag } from "@/hooks/useGridDrag"
import { useHotkeys } from "@/hooks/useHotkeys"
import { useTaskDrop } from "@/hooks/useTaskDrop"
import { useWeatherLocation } from "@/hooks/useWeatherLocation"
import { weatherShortcut } from "@/lib/constants"
import {
  addDays,
  daysBetween,
  formatDay,
  hourOf,
  startOfWeek,
  toDayKey,
  type DayKey,
} from "@/lib/dates"
import { cn } from "@/lib/utils"
import { IconSunrise, IconSunset } from "@tabler/icons-react"
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { AllDayChip } from "./AllDayChip"
import { ALL_DAY_ROW_HEIGHT } from "./constants"
import { DayColumn } from "./DayColumn"
import { EventPopover } from "./EventPopover"
import { PhoneDate } from "./PhoneDate"
import { TaskItem } from "./TaskItem"
import type { ViewProps } from "./types"
import { WeatherStrip } from "./WeatherStrip"

/** Days side by side on an hourly grid, scrolling endlessly sideways a day at a time. */
export function WeekView(
  /** Component props. */
  {
    daysPerView,
    mobile,
    store,
    data,
    settings,
    now,
    target,
    onFocusChange,
    weather,
    position,
    weatherPosition,
  }: Props,
) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const single = mobile && daysPerView === 1
  const compact = mobile && daysPerView === 7
  const hourPx = mobile ? 50 : HOUR_PX
  const firstHour = mobile ? 8 : FIRST_HOUR
  const { width } = useElementSize(scrollRef)
  const columnWidth = width ? (width - GUTTER) / daysPerView : 0
  const [leadingDay, setLeadingDay] = useState(target.day)
  const reportFocus = useCallback(
    (day: DayKey) => {
      setLeadingDay(day)
      onFocusChange(day)
    },
    [onFocusChange],
  )
  const { start, units } = useEndlessScroll({
    scrollRef,
    axis: "x",
    unitPx: columnWidth,
    unitDays: 1,
    target,
    onFocusChange: reportFocus,
  })
  const days = useMemo(
    () => Array.from({ length: units }, (_, i) => addDays(start, i)),
    [start, units],
  )
  const items = useMemo(
    () => days.map(day => selectDay(data, day, settings)),
    [days, data, settings],
  )
  const suns = useMemo(() => days.map(day => sunTimes(day, position)), [days, position])
  const today = toDayKey(now)
  const currentHour = hourOf(now, today)

  useEffect(() => void store.ensureDays(days[0], days.at(-1)!), [store, days])

  // Open on the working day rather than midnight.
  useLayoutEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = firstHour * hourPx - 10
  }, [hourPx, firstHour])

  const firstVisible = Math.max(
    0,
    Math.min(days.length - daysPerView, daysBetween(start, leadingDay)),
  )
  const afterVisible = firstVisible + daysPerView
  const layouts = useMemo(
    () =>
      [
        [0, firstVisible],
        [firstVisible, afterVisible],
        [afterVisible, days.length],
      ].map(([from, to]) => ({
        from,
        ...layoutAllDay(days.slice(from, to), items.slice(from, to)),
      })),
    [days, items, firstVisible, afterVisible],
  )
  const occupiedRows = layouts.flatMap(layout => layout.rowsByDay)
  const allDayRows = Math.max(
    0,
    ...layouts[1].rowsByDay.map((rows, i) => {
      const tasks = items[firstVisible + i].tasks.length
      return rows + (compact ? Math.min(tasks, 1) : tasks)
    }),
  )
  const allDayHeight = allDayRows ? allDayRows * ALL_DAY_ROW_HEIGHT + 2 * RAIL_PADDING : 0
  const showWeather = settings.showWeather && (!mobile || daysPerView === 3)
  const [forecastExpanded, setForecastExpanded] = useState(false)
  const visibleDays = days.slice(firstVisible, afterVisible)
  const firstWeatherDay = visibleDays.find(day => weather.get(day)?.length === 24)
  const weatherLocation = useWeatherLocation(forecastExpanded ? weatherPosition : undefined)
  const toggleForecast = () => setForecastExpanded(expanded => !expanded)
  useHotkeys(
    showWeather && (firstWeatherDay || forecastExpanded)
      ? {
          [weatherShortcut]: event => {
            if (!event.repeat) toggleForecast()
          },
          ...(forecastExpanded && { Escape: () => setForecastExpanded(false) }),
        }
      : {},
  )
  const forecastTemperatures = forecastExpanded
    ? visibleDays
        .flatMap(day => (weather.get(day) ?? []).map(hour => hour.temperature))
        .filter(Number.isFinite)
    : []
  const temperatureRange = forecastTemperatures.length
    ? { low: Math.min(...forecastTemperatures), high: Math.max(...forecastTemperatures) }
    : undefined
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const selected = useMemo(
    () =>
      selectedKey
        ? items.flatMap(i => [...i.allDay, ...i.timed]).find(e => e.key === selectedKey)
        : undefined,
    [items, selectedKey],
  )
  const deselect = useCallback(() => setSelectedKey(null), [])
  const editOnDoubleClick = useDoubleClickEdit(deselect)
  useEventHotkeys(selected?.event, deselect)
  const { preview, startEventDrag, startCreateDrag } = useGridDrag({
    hourPx,
    columnWidth,
    onSelect: setSelectedKey,
  })
  const previewDay = preview && toDayKey(preview.start)

  return (
    <div className="absolute inset-0 flex flex-col">
      {single && (
        <div className="grid shrink-0 grid-cols-7 border-b border-stone-200">
          {Array.from({ length: 7 }, (_, i) => {
            const date = addDays(startOfWeek(leadingDay, 0), i)
            return (
              <PhoneDate
                key={date}
                day={date}
                today={date === today}
                selected={date === leadingDay}
                hours={weather.get(date)}
                onDay={mobile.onDay}
              />
            )
          })}
        </div>
      )}
      <div
        ref={scrollRef}
        data-testid="week-scroller"
        className="relative min-h-0 flex-1 snap-x snap-mandatory overflow-auto overscroll-none"
        style={{ scrollPaddingLeft: GUTTER, overflowAnchor: mobile ? "none" : undefined }}
      >
        <div className="relative" style={{ width: GUTTER + days.length * columnWidth }}>
          {/* Let a very tall all-day area scroll away so the hours remain reachable. */}
          <div
            className="sticky top-0 z-20 flex border-b border-stone-200 bg-white"
            style={mobile ? { top: `min(0px, 35dvh - ${allDayHeight + 80}px)` } : undefined}
          >
            <div className="sticky left-0 z-10 flex-none bg-white" style={{ width: GUTTER }} />
            {days.map((day, i) => (
              <DayHeader
                key={day}
                day={day}
                isToday={day === today}
                mobile={mobile}
                daysPerView={daysPerView}
                items={items[i]}
                width={columnWidth}
                allDayHeight={allDayHeight}
                occupiedRows={occupiedRows[i]}
                weatherStrip={
                  showWeather &&
                  (!mobile || weather.size > 0) && (
                    <WeatherStrip
                      day={day}
                      hours={weather.get(day)}
                      width={columnWidth}
                      nowHour={day === today ? currentHour : undefined}
                      expanded={forecastExpanded}
                      location={i === firstVisible ? weatherLocation : undefined}
                      temperatureRange={temperatureRange}
                      focusable={day === firstWeatherDay}
                      onToggle={toggleForecast}
                    />
                  )
                }
                store={store}
              />
            ))}
            <div
              className="pointer-events-none absolute right-0 bottom-0 grid content-start overflow-hidden"
              style={{
                left: GUTTER,
                height: allDayHeight,
                paddingTop: allDayRows ? RAIL_PADDING : 0,
                gridTemplateColumns: `repeat(${days.length}, ${columnWidth}px)`,
                gridAutoRows: ALL_DAY_ROW_HEIGHT,
              }}
            >
              {layouts.map(({ from, bars }, section) =>
                bars.map(({ event, start, end, row, continuesBefore, continuesAfter }) => (
                  <AllDayChip
                    key={`${section}:${event.key}:${start}`}
                    event={event}
                    continuesBefore={continuesBefore}
                    continuesAfter={continuesAfter}
                    className={compact ? "mx-px px-0.5" : "mx-1.5"}
                    style={{
                      gridColumn: `${from + start + 1} / ${from + end + 1}`,
                      gridRow: row + 1,
                    }}
                    onSelect={() => setSelectedKey(event.key)}
                    onDoubleClick={() => editOnDoubleClick(event)}
                    offscreen={section !== 1}
                  />
                )),
              )}
            </div>
          </div>
          <div className="flex">
            <HourGutter sun={sunTimes(leadingDay, position)} hourPx={hourPx} />
            {days.map((day, i) => (
              <DayColumn
                key={day}
                day={day}
                items={items[i]}
                width={columnWidth}
                hourPx={hourPx}
                hours={single ? weather.get(day) : undefined}
                phone={!!mobile}
                sun={suns[i]}
                now={now}
                nowHour={day === today ? currentHour : undefined}
                selectedKey={selectedKey}
                preview={preview && day === previewDay ? preview : undefined}
                onSelect={setSelectedKey}
                onDoubleClick={editOnDoubleClick}
                onEventPointerDown={(e, shown, mode) => startEventDrag(e, shown, day, mode)}
                onEmptyPointerDown={e => {
                  deselect()
                  startCreateDrag(e, day)
                }}
              />
            ))}
          </div>
        </div>
      </div>
      {selected && (
        <EventPopover
          event={selected}
          onClose={deselect}
          left={daysBetween(leadingDay, toDayKey(selected.start)) >= daysPerView / 2}
          bottom={daysPerView === 1 && (selected.allDay || selected.start.getHours() < 14)}
        />
      )}
    </div>
  )
}

/** A day's weather, name, date and snoozed tasks. */
function DayHeader({
  day,
  isToday,
  mobile,
  daysPerView,
  items,
  width,
  allDayHeight,
  occupiedRows,
  weatherStrip,
  store,
}: {
  day: DayKey
  isToday: boolean
  mobile: ViewProps["mobile"]
  daysPerView: number
  items: DayItems
  width: number
  allDayHeight: number
  occupiedRows: number
  /** The weather strip, when the weather layer is on. */
  weatherStrip: ReactNode
  store: CalendarStore
}) {
  const drop = useTaskDrop(store, day)
  return (
    <div
      data-day={day}
      aria-label={formatDay(day, "long")}
      {...drop.handlers}
      className={cn(
        "relative flex-none border-l border-stone-100",
        mobile && "flex flex-col",
        drop.over && "bg-stone-100",
      )}
      style={{ width }}
    >
      {mobile ? (
        daysPerView !== 1 && (
          <>
            <PhoneDate
              day={day}
              selected={day === mobile.focus}
              today={isToday}
              onDay={mobile.onDay}
              wide={daysPerView === 3}
              hours={daysPerView === 7 ? mobile.weather.get(day) : undefined}
            />
            {weatherStrip}
          </>
        )
      ) : (
        <>
          {weatherStrip}
          <div
            className={cn(
              "flex h-[50px] gap-1.5 px-3",
              weatherStrip ? "items-end pb-3" : "items-center",
            )}
          >
            <span
              className={cn(
                "text-xs leading-6",
                isToday ? "font-semibold text-stone-900" : "font-medium text-stone-500",
              )}
            >
              {formatDay(day, "weekday")}
            </span>
            <span
              className={cn(
                "text-[15px] leading-6 font-semibold",
                isToday
                  ? "inline-block h-6 min-w-6 rounded-full bg-stone-900 text-center text-white"
                  : "text-stone-900",
              )}
            >
              {Number(day.slice(8))}
            </span>
          </div>
        </>
      )}
      <div
        className="mt-auto flex flex-col gap-px overflow-hidden px-1.5 [&>*]:shrink-0"
        style={{
          height: allDayHeight,
          paddingTop: Math.min(allDayHeight, RAIL_PADDING + occupiedRows * ALL_DAY_ROW_HEIGHT),
        }}
      >
        {mobile && daysPerView === 7 && items.tasks.length > 0 ? (
          <button
            type="button"
            className="text-center text-xs text-stone-500"
            aria-label={`${items.tasks.length} tasks on ${formatDay(day, "long")}`}
            onClick={() => mobile.onDay(day)}
          >
            ○ {items.tasks.length}
          </button>
        ) : (
          items.tasks.map(task => <TaskItem key={task.id} task={task} />)
        )}
      </div>
    </div>
  )
}

/** Hour labels down the left edge, with sunrise and sunset for the leading day. */
function HourGutter({
  sun,
  hourPx,
}: {
  sun: { sunrise: number; sunset: number } | null
  hourPx: number
}) {
  const sunMarks = sun
    ? [
        { hour: sun.sunrise, Icon: IconSunrise, label: "Sunrise" },
        { hour: sun.sunset, Icon: IconSunset, label: "Sunset" },
      ]
    : []
  // Hide hour labels a sun label would overlap.
  const hours = Array.from({ length: 23 }, (_, i) => i + 1).filter(hour =>
    sunMarks.every(mark => Math.abs(mark.hour - hour) * hourPx > 14),
  )
  return (
    <div
      className="sticky left-0 z-10 flex-none bg-white"
      style={{ width: GUTTER, height: 24 * hourPx }}
    >
      {hours.map(hour => (
        <span
          key={hour}
          aria-hidden
          className="absolute right-2 text-[10.5px] leading-[14px] text-stone-400"
          style={{ top: hour * hourPx - 7 }}
        >
          {hour}:00
        </span>
      ))}
      {sunMarks.map(({ hour, Icon, label }) => (
        <span
          key={label}
          title={label}
          className="absolute right-2 flex items-center gap-0.5 text-[10px] leading-[14px] text-stone-500"
          style={{ top: hour * hourPx - 7 }}
        >
          <Icon size={11} aria-label={label} />
          {formatHour(hour)}
        </span>
      ))}
    </div>
  )
}

/** Format fractional hours as `8:06`. */
const formatHour = (hour: number) => {
  const minutes = Math.round(hour * 60)
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`
}

/** Width of the hour labels. */
const GUTTER = 50
/** Height of one hour. */
const HOUR_PX = 44
/** The hour at the top when the view opens. */
const FIRST_HOUR = 7
/** Space above and below the rows in a nonempty all-day rail. */
const RAIL_PADDING = 4

type Props = ViewProps & {
  /** Number of days sharing the screen. */
  daysPerView: number
  /** Hourly weather by day. */
  weather: Weather
  /** Where Herb is, for sunrise and sunset. */
  position: Position
  /** Position used for the weather currently displayed. */
  weatherPosition?: Position
}
