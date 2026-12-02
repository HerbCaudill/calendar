import type { Stripe } from "@/data/selectDay"
import { hourOf, type DayKey } from "@/lib/dates"
import { cn } from "@/lib/utils"

/** A calendar's or group's busy time across the waking day, as a thin bar. */
export function BusyBar(
  /** Component props. */
  { day, stripe, className }: Props,
) {
  const x = (date: Date) =>
    Math.min(1, Math.max(0, (hourOf(date, day) - START) / (END - START))) * 100
  return (
    <div
      title={`${stripe.name}: busy time ${START}:00–${END}:00`}
      className={cn("relative h-[3px] rounded-sm bg-stone-100", className)}
    >
      {stripe.intervals.map(interval => (
        <div
          key={interval.start.getTime()}
          className="absolute inset-y-0 rounded-sm"
          style={{
            left: `${x(interval.start)}%`,
            width: `${x(interval.end) - x(interval.start)}%`,
            background: stripe.color,
          }}
        />
      ))}
    </div>
  )
}

/** First hour shown. */
const START = 8
/** Last hour shown. */
const END = 22

type Props = {
  /** The day. */
  day: DayKey
  /** Busy time to show. */
  stripe: Stripe
  /** Extra classes. */
  className?: string
}
