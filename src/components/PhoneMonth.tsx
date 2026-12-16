import { selectDay } from "@/data/selectDay"
import {
  addDays,
  daysBetween,
  formatDay,
  fromDayKey,
  startOfWeek,
  toDayKey,
  type DayKey,
} from "@/lib/dates"
import { cn } from "@/lib/utils"
import { useEffect, useState } from "react"
import { AgendaDay } from "./AgendaDay"
import { eventColors } from "./eventColors"
import { EventPopover } from "./EventPopover"
import type { PhoneControls, ViewProps } from "./types"

/** Show a Sunday-first month above the selected day's agenda. */
export function PhoneMonth(
  /** Component props. */
  { store, data, settings, now, mobile, onSelect }: Props,
) {
  const { focus } = mobile
  const first = focus.slice(0, 8) + "01"
  const start = startOfWeek(first, 0)
  const next = fromDayKey(first)
  next.setMonth(next.getMonth() + 1)
  const count = Math.ceil(daysBetween(start, toDayKey(next)) / 7) * 7
  const today = toDayKey(now)
  const [key, setKey] = useState<string | null>(null)
  const items = selectDay(data, focus, settings)
  const selected = [...items.allDay, ...items.timed].find(event => event.key === key)
  useEffect(() => void store.ensureDays(start, addDays(start, count - 1)), [store, start, count])
  return (
    <div className="phone-month absolute inset-0 flex flex-col">
      <div className="grid shrink-0 grid-cols-7 pb-1 text-center text-xs text-stone-500">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(name => (
          <span key={name} className="py-1.5">
            {name[0]}
          </span>
        ))}
        {Array.from({ length: count }, (_, i) => {
          const day = addDays(start, i)
          const dayItems = day === focus ? items : selectDay(data, day, settings)
          const labels = [
            ...dayItems.allDay,
            ...dayItems.timed.filter(event => !event.event?.recurringEventId),
          ]
          const recurring = dayItems.timed.filter(event => event.event?.recurringEventId)
          const outside = day.slice(0, 7) !== focus.slice(0, 7)
          return (
            <button
              key={day}
              type="button"
              aria-label={formatDay(day, "long")}
              aria-pressed={day === focus}
              onClick={() => onSelect(day)}
              className={cn(
                "flex min-w-0 flex-col items-stretch gap-0.5 border-t border-r border-stone-100 px-0.5 py-1 text-left",
                day === focus && "bg-stone-100",
              )}
            >
              <span
                className={cn(
                  "mx-auto grid size-[23px] shrink-0 place-items-center rounded-full text-[13px] font-medium",
                  outside ? "text-stone-400" : "text-stone-900",
                  day === today && "ring-1 ring-stone-400",
                  day === focus && "bg-stone-900 text-white ring-0",
                )}
              >
                {Number(day.slice(8))}
              </span>
              <span className="phone-marks flex w-full flex-col gap-0.5">
                {labels.slice(0, 2).map(event => (
                  <span
                    key={event.key}
                    className={cn(
                      "truncate rounded-[3px] px-0.5 text-[10px] leading-[15px] font-medium",
                      event.outlined && "border leading-[13px]",
                      event.end <= now && "opacity-50",
                    )}
                    style={eventColors(event.color, event.outlined)}
                  >
                    {event.title}
                  </span>
                ))}
                {labels.length < 2 && recurring.length > 0 && (
                  <span className="flex h-[15px] items-center justify-center gap-0.5">
                    {recurring.slice(0, 3).map(event => (
                      <span
                        key={event.key}
                        className={cn(
                          "size-1.5 rounded-full",
                          event.outlined && "border",
                          event.end <= now && "opacity-50",
                        )}
                        style={eventColors(event.color, event.outlined)}
                      />
                    ))}
                  </span>
                )}
                {!labels.length && !recurring.length && dayItems.tasks.length > 0 && (
                  <span className="mx-auto size-2 rounded-full border border-stone-400" />
                )}
              </span>
            </button>
          )
        })}
      </div>
      <div
        key={focus}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-t-2xl border-t border-stone-200 px-4 pb-6 shadow-[0_-4px_14px_#1c19170a]"
      >
        <div className="mx-auto mt-2 h-1 w-9 rounded-full bg-stone-300" />
        <AgendaDay
          day={focus}
          items={items}
          today={today}
          now={now}
          selectedKey={key}
          onSelect={setKey}
          store={store}
          mobile={mobile}
        />
      </div>
      {selected && <EventPopover event={selected} onClose={() => setKey(null)} />}
    </div>
  )
}

type Props = ViewProps & {
  /** Phone date and forecast controls. */
  mobile: PhoneControls
  /** Choose the day whose agenda appears below the month. */
  onSelect: (day: DayKey) => void
}
