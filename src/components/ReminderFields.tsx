import type { Reminder } from "@/data/types"
import { cn } from "@/lib/utils"
import { IconPlus, IconX } from "@tabler/icons-react"
import { buttonStyles } from "./buttonStyles"
import { eventFieldClass } from "./constants"
import { reminderRows, type ReminderRow, type Unit } from "./reminderRows"

/** Edit the event's notifications, showing inherited values until a row is changed. */
export function ReminderFields(
  /** Component props. */
  { defaults, overrides, onChange }: Props,
) {
  const rows = overrides ?? reminderRows.fromReminders(defaults)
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
            max={40320 / reminderRows.unitMinutes[row.unit]}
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
            {reminderRows.units.map(unit => (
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

type Props = {
  /** Calendar defaults when the event inherits its reminders. */
  defaults: Reminder[]
  /** A custom list, including an empty one, or undefined to inherit defaults. */
  overrides: ReminderRow[] | undefined
  /** Apply edited overrides or return to inherited defaults. */
  onChange: (rows: ReminderRow[] | undefined) => void
}
