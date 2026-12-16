import { selectDay } from "@/data/selectDay"
import { useEventHotkeys } from "@/hooks/useEventHotkeys"
import { useHotkeys } from "@/hooks/useHotkeys"
import { addDays, daysBetween, toDayKey, type DayKey } from "@/lib/dates"
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { AgendaDay } from "./AgendaDay"
import { EventPopover } from "./EventPopover"
import { EventDetail } from "./EventDetail"
import type { ViewProps } from "./types"

/** Days as an endless list, with the selected event in a detail pane. */
export function AgendaView(
  /** Component props. */
  { store, data, settings, now, target, onFocusChange, mobile }: Props,
) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [range, setRange] = useState(() => ({ start: addDays(target.day, -BEFORE), count: COUNT }))
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  // Content height before days are added above, to keep the view still afterwards.
  const heightBeforePrepend = useRef<number | null>(null)
  const pendingDay = useRef<DayKey | null>(target.day)
  const today = toDayKey(now)

  const days = useMemo(
    () => Array.from({ length: range.count }, (_, i) => addDays(range.start, i)),
    [range],
  )
  const items = useMemo(
    () => days.map(day => selectDay(data, day, settings)),
    [days, data, settings],
  )
  const events = useMemo(
    () => items.flatMap(i => [...i.allDay, ...i.timed]).filter(event => !event.busy),
    [items],
  )
  const selected = events.find(event => event.key === selectedKey)

  useEffect(() => void store.ensureDays(days[0], days.at(-1)!), [store, days])

  const scrollToDay = useCallback((day: DayKey, smooth: boolean) => {
    const section = scrollRef.current?.querySelector<HTMLElement>(`[data-day="${day}"]`)
    scrollRef.current?.scrollTo({
      top: section?.offsetTop ?? 0,
      behavior: smooth ? "smooth" : "instant",
    })
  }, [])

  // Go to the target, moving the list there if it isn't already loaded.
  useLayoutEffect(() => {
    const offset = daysBetween(range.start, target.day)
    if (offset >= 0 && offset < range.count - 7) scrollToDay(target.day, target.smooth)
    else {
      pendingDay.current = target.day
      setRange({ start: addDays(target.day, -BEFORE), count: COUNT })
    }
    // Only a new target should move the view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target])

  // After the list changes, finish a pending jump or keep the view still after adding days above.
  useLayoutEffect(() => {
    const element = scrollRef.current
    if (!element) return
    if (pendingDay.current) {
      scrollToDay(pendingDay.current, false)
      pendingDay.current = null
    } else if (heightBeforePrepend.current !== null) {
      element.scrollTop += element.scrollHeight - heightBeforePrepend.current
      heightBeforePrepend.current = null
    }
  }, [range, scrollToDay])

  // Report the first visible day, and add days as either end comes near.
  useEffect(() => {
    const element = scrollRef.current
    if (!element) return
    let frame = 0
    const onScroll = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const sections = element.querySelectorAll<HTMLElement>("[data-day]")
        const first = [...sections].find(s => s.offsetTop + s.offsetHeight > element.scrollTop + 1)
        if (first?.dataset.day) onFocusChange(first.dataset.day)
        const fromBottom = element.scrollHeight - element.scrollTop - element.clientHeight
        if (fromBottom < LOAD_AHEAD_PX) setRange(r => ({ ...r, count: r.count + EXTEND }))
        if (element.scrollTop < LOAD_AHEAD_PX && heightBeforePrepend.current === null) {
          heightBeforePrepend.current = element.scrollHeight
          setRange(r => ({ start: addDays(r.start, -EXTEND), count: r.count + EXTEND }))
        }
      })
    }
    element.addEventListener("scroll", onScroll, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      element.removeEventListener("scroll", onScroll)
    }
  }, [onFocusChange])

  // Keep the selected event in view.
  useEffect(() => {
    if (selectedKey)
      scrollRef.current
        ?.querySelector(`[data-event="${CSS.escape(selectedKey)}"]`)
        ?.scrollIntoView({ block: "nearest" })
  }, [selectedKey])

  const move = (direction: 1 | -1) => {
    const index = events.findIndex(event => event.key === selectedKey)
    const next =
      index === -1
        ? direction === 1
          ? events.find(event => event.end > now)
          : events.findLast(event => event.end <= now)
        : events[index + direction]
    if (next) setSelectedKey(next.key)
  }
  useHotkeys({
    ArrowDown: () => move(1),
    j: () => move(1),
    ArrowUp: () => move(-1),
    k: () => move(-1),
  })
  useEventHotkeys(selected?.event, () => setSelectedKey(null))

  return (
    <div className="absolute inset-0 flex">
      <div
        ref={scrollRef}
        data-testid="agenda-scroller"
        className={
          mobile
            ? "relative w-full overflow-y-auto overscroll-none px-4 pb-10"
            : "relative w-[520px] flex-none overflow-y-auto overscroll-none border-r border-stone-200 px-[30px] pb-10"
        }
      >
        {days.map((day, i) => (
          <AgendaDay
            key={day}
            mobile={mobile}
            day={day}
            items={items[i]}
            today={today}
            now={now}
            selectedKey={selectedKey}
            onSelect={setSelectedKey}
            store={store}
          />
        ))}
      </div>
      {mobile ? (
        selected && <EventPopover event={selected} onClose={() => setSelectedKey(null)} />
      ) : (
        <div className="min-w-0 flex-1 overflow-y-auto bg-stone-50 px-8 py-6">
          {selected ? (
            <EventDetail event={selected} onClose={() => setSelectedKey(null)} />
          ) : (
            <p className="pt-10 text-center text-[13px] text-stone-400">No event selected</p>
          )}
        </div>
      )}
    </div>
  )
}

/** Days before the target when the list is placed around it. */
const BEFORE = 7
/** Days in a freshly placed list. */
const COUNT = 42
/** Days added at an end. */
const EXTEND = 21
/** Distance from an end that adds days. */
const LOAD_AHEAD_PX = 600

type Props = ViewProps
