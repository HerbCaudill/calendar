import { addDays, daysBetween, type DayKey } from "@/lib/dates"
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react"

/**
 * Scroll endlessly through equal-sized units of days (single days or weeks) by rendering a
 * sliding window of units and moving it, with a matching scroll correction, near either end.
 */
export function useEndlessScroll(
  /** Scroller options. */
  { scrollRef, axis, unitPx, unitDays, target, onFocusChange }: Options,
) {
  const [start, setStart] = useState(() => addDays(target.day, -BUFFER * unitDays))
  const startRef = useRef(start)
  startRef.current = start
  // A scroll position to apply once the next render has laid out the moved window.
  const pending = useRef<number | null>(null)
  const focusIndex = useRef(BUFFER)
  const reported = useRef<DayKey | null>(null)
  const scrollProp = axis === "x" ? "scrollLeft" : "scrollTop"
  const sizeProp = axis === "x" ? "clientWidth" : "clientHeight"

  /** Report the day at the leading edge when it changes. */
  const report = useCallback(() => {
    const element = scrollRef.current
    if (!element || !unitPx) return
    const index = Math.round(element[scrollProp] / unitPx)
    focusIndex.current = index
    const day = addDays(startRef.current, index * unitDays)
    if (day !== reported.current) {
      reported.current = day
      onFocusChange(day)
    }
  }, [scrollRef, scrollProp, unitPx, unitDays, onFocusChange])

  // Jump to the target, sliding the window there if it isn't already close.
  useLayoutEffect(() => {
    const element = scrollRef.current
    if (!element || !unitPx) return
    const index = Math.floor(daysBetween(startRef.current, target.day) / unitDays)
    const visible = Math.ceil(element[sizeProp] / unitPx)
    if (index >= EDGE && index <= UNITS - EDGE - visible) {
      element.scrollTo({
        [axis === "x" ? "left" : "top"]: index * unitPx,
        behavior: target.smooth ? "smooth" : "instant",
      })
      return
    }
    const next = addDays(target.day, -BUFFER * unitDays)
    if (next === startRef.current) element[scrollProp] = BUFFER * unitPx
    else {
      pending.current = BUFFER * unitPx
      setStart(next)
    }
    // Only a new target or a new unit size should move the view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, unitPx > 0])

  // Keep the same leading unit in place when the unit size changes.
  const lastUnitPx = useRef(unitPx)
  useLayoutEffect(() => {
    const element = scrollRef.current
    if (element && unitPx && lastUnitPx.current && unitPx !== lastUnitPx.current)
      element[scrollProp] = focusIndex.current * unitPx
    lastUnitPx.current = unitPx
  }, [scrollRef, scrollProp, unitPx])

  // Apply a correction after the window moves.
  useLayoutEffect(() => {
    const element = scrollRef.current
    if (element && pending.current !== null) {
      element[scrollProp] = pending.current
      pending.current = null
    }
    report()
  }, [start, scrollRef, scrollProp, report])

  // Slide the window when scrolling comes to rest near an end, or hits one.
  useEffect(() => {
    const element = scrollRef.current
    if (!element || !unitPx) return
    const recenter = (atRestOnly: boolean) => {
      const position = element[scrollProp]
      const index = position / unitPx
      const visible = element[sizeProp] / unitPx
      const max = UNITS - visible
      const nearStart = atRestOnly ? index < EDGE : position <= 0
      const nearEnd = atRestOnly ? index > max - EDGE : index >= max - 0.5
      if (!nearStart && !nearEnd) return
      const shift = nearStart ? -SHIFT : SHIFT
      pending.current = position - shift * unitPx
      setStart(addDays(startRef.current, shift * unitDays))
    }
    let frame = 0
    const onScroll = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        report()
        recenter(false)
      })
    }
    const onScrollEnd = () => recenter(true)
    element.addEventListener("scroll", onScroll, { passive: true })
    element.addEventListener("scrollend", onScrollEnd)
    return () => {
      cancelAnimationFrame(frame)
      element.removeEventListener("scroll", onScroll)
      element.removeEventListener("scrollend", onScrollEnd)
    }
  }, [scrollRef, scrollProp, sizeProp, unitPx, unitDays, report])

  return { start, units: UNITS }
}

/** Units rendered at once. */
const UNITS = 60
/** Units before the target when the window is placed around it. */
const BUFFER = 20
/** Distance from an end, in units, that triggers a slide once scrolling stops. */
const EDGE = 8
/** Units to slide by. */
const SHIFT = 20

/** Options for an endless scroller. */
type Options = {
  /** The scrolling element. */
  scrollRef: RefObject<HTMLElement | null>
  /** Scrolling direction. */
  axis: "x" | "y"
  /** Size of one unit in pixels; zero until measured. */
  unitPx: number
  /** Days per unit: 1 for days, 7 for weeks. */
  unitDays: number
  /** Where to scroll: a new object for each request, with the day at the leading edge. */
  target: ScrollTarget
  /** Called with the day at the leading edge when it changes. */
  onFocusChange: (day: DayKey) => void
}

/** A request to scroll a view. */
export type ScrollTarget = {
  /** The day to bring to the leading edge, already aligned to the view's units. */
  day: DayKey
  /** Whether to animate. */
  smooth: boolean
}
