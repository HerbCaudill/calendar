import type { Reminder } from "@/data/types"
import { cn } from "@/lib/utils"
import { IconPlus, IconX } from "@tabler/icons-react"
import { buttonStyles } from "./buttonStyles"
import { eventFieldClass } from "./constants"

/** Edit the event's notifications, showing inherited values until a row is changed. */
export function ReminderFields(
  /** Component props. */
  { defaults, overrides, onChange }: Props,
) {
  const rows = overrides ?? toReminderRows(defaults)
  const update = (index: number, change: Partial<ReminderRow>) =>
    onChange(rows.map((row, i) => (i === index ? { ...row, ...change } : row)))

  return (
    <fieldset className="flex min-w-0 flex-col gap-1.5">
      <legend className="mb-1 text-xs font-semibold text-stone-500">Notifications</legend>
      {rows.map((row, i) => (
        <div
          key={i}
          className="grid grid-cols-[minmax(0,1.3fr)_minmax(0,0.65fr)_minmax(0,1fr)_auto] items-center gap-1.5"
        >
          <select
            aria-label={`Method ${i + 1}`}
            value={row.method}
            onChange={e => update(i, { method: e.target.value as Reminder["method"] })}
            className={eventFieldClass}
          >
            <option value="popup">Notification</option>
            <option value="email">Email</option>
          </select>
          <input
            aria-label={`Amount ${i + 1}`}
            type="number"
            min={0}
            max={40320 / unitMinutes[row.unit]}
            required
            value={row.amount}
            onChange={e => update(i, { amount: e.target.value })}
            className={eventFieldClass}
          />
          <select
            aria-label={`Unit ${i + 1}`}
            value={row.unit}
            onChange={e => update(i, { unit: e.target.value as Unit })}
            className={eventFieldClass}
          >
            {units.map(unit => (
              <option key={unit} value={unit}>
                {unit}
              </option>
            ))}
          </select>
          <button
            type="button"
            aria-label={`Remove notification ${i + 1}`}
            onClick={() => onChange(rows.filter((_, index) => index !== i))}
            className="rounded-md p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-stone-400"
          >
            <IconX size={15} />
          </button>
        </div>
      ))}
      <div className="flex flex-wrap gap-1">
        {rows.length < 5 && (
          <button
            type="button"
            onClick={() => onChange([...rows, { method: "popup", amount: "10", unit: "minutes" }])}
            className={cn("inline-flex items-center gap-1", buttonStyles.quiet)}
          >
            <IconPlus size={14} /> Add notification
          </button>
        )}
        {overrides && (
          <button type="button" onClick={() => onChange(undefined)} className={buttonStyles.quiet}>
            Use calendar defaults
          </button>
        )}
      </div>
    </fieldset>
  )
}

/** Represent stored minutes using the largest unit that divides them evenly. */
export function toReminderRows(
  /** The stored reminders to show. */
  reminders: Reminder[],
): ReminderRow[] {
  return reminders.map(({ method, minutes }) => {
    const unit = units.find(unit => minutes > 0 && minutes % unitMinutes[unit] === 0) ?? "minutes"
    return { method, unit, amount: String(minutes / unitMinutes[unit]) }
  })
}

/** Convert the entered amounts to minutes for storage. */
export function fromReminderRows(
  /** The edited rows, or undefined to keep inheriting. */
  rows: ReminderRow[] | undefined,
) {
  return rows?.map(({ method, amount, unit }) => ({
    method,
    minutes: Number(amount) * unitMinutes[unit],
  }))
}

const unitMinutes = { weeks: 10080, days: 1440, hours: 60, minutes: 1 }
const units = Object.keys(unitMinutes) as Unit[]

type Unit = keyof typeof unitMinutes

/** A row as displayed in the editor. */
export type ReminderRow = {
  /** How the reminder is sent. */
  method: Reminder["method"]
  /** Local input value, which can be empty until the user finishes editing. */
  amount: string
  /** Unit for the amount. */
  unit: Unit
}

type Props = {
  /** Calendar defaults when the event inherits its reminders. */
  defaults: Reminder[]
  /** A custom list, including an empty one, or undefined to inherit defaults. */
  overrides: ReminderRow[] | undefined
  /** Apply edited overrides or return to inherited defaults. */
  onChange: (rows: ReminderRow[] | undefined) => void
}
