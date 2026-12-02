import type { Reminder } from "@/data/types"

/** Convert editable notification rows to and from stored minutes. */
export const reminderRows = {
  fromReminders,
  toReminders,
  unitMinutes: { weeks: 10080, days: 1440, hours: 60, minutes: 1 },
  units: ["weeks", "days", "hours", "minutes"] as const,
}

/** Represent stored minutes using the largest unit that divides them evenly. */
function fromReminders(
  /** The stored reminders to show. */
  reminders: Reminder[],
): ReminderRow[] {
  return reminders.map(({ method, minutes }) => {
    const unit = units.find(unit => minutes > 0 && minutes % unitMinutes[unit] === 0) ?? "minutes"
    return { method, unit, amount: String(minutes / unitMinutes[unit]) }
  })
}

/** Convert the entered amounts to minutes for storage. */
function toReminders(
  /** The edited rows, or undefined to keep inheriting. */
  rows: ReminderRow[] | undefined,
) {
  return rows?.map(({ method, amount, unit }) => ({
    method,
    minutes: Number(amount) * unitMinutes[unit],
  }))
}

const { unitMinutes, units } = reminderRows

/** Unit used to display the stored amount in a form row. */
export type Unit = (typeof units)[number]

/** A row as displayed in the editor. */
export type ReminderRow = {
  /** How the reminder is sent. */
  method: Reminder["method"]
  /** Local input value, which can be empty until the user finishes editing. */
  amount: string
  /** Unit for the amount. */
  unit: Unit
}
