import { formatDay, fromDayKey, type DayKey } from "@/lib/dates"
import { cn } from "@/lib/utils"
import { buttonStyles } from "./buttonStyles"
import { eventFieldClass } from "./constants"
import { repeatForm, type CustomRepeat, type RepeatChoice, type RepeatForm } from "./repeatForm"

/** Choose a recurrence preset or customize its pattern and ending. */
export function RepeatFields(
  /** Component props. */
  { day, repeat, onChange }: Props,
) {
  const { choice, custom } = repeat
  const update = (patch: Partial<CustomRepeat>) =>
    onChange({ choice: "custom", custom: { ...custom, ...patch } })
  const chosenDays = repeatForm.selectedWeekdays(custom.days, day)
  const monthlyWeekday = repeatForm.monthlyWeekdayLabel(day)
  const dayOfMonth = Number(day.slice(8))

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label className="flex flex-col gap-1 text-xs font-semibold text-stone-500">
        Repeat
        <select
          value={choice}
          className={eventFieldClass}
          onChange={event => onChange({ choice: event.target.value as RepeatChoice, custom })}
        >
          <option value="none">Does not repeat</option>
          <option value="daily">Daily</option>
          <option value="weekly">Weekly on {weekdayNames[fromDayKey(day).getDay()]}</option>
          <option value="monthly">{`Monthly on day ${dayOfMonth}`}</option>
          <option value="monthly-weekday">{monthlyWeekday}</option>
          <option value="yearly">
            Annually on {formatDay(day, "shortMonth")} {dayOfMonth}
          </option>
          <option value="weekdays">Every weekday (Monday to Friday)</option>
          <option value="custom">Custom</option>
        </select>
      </label>
      {choice === "custom" &&
        (repeat.advanced ? (
          <div className="rounded-md border border-stone-200 p-2.5 text-xs">
            <p>Existing custom rule</p>
            <pre className="mt-1 overflow-x-auto">{repeat.original?.join("\n")}</pre>
            <button type="button" className={buttonStyles.quiet} onClick={() => update({})}>
              Replace rule
            </button>
          </div>
        ) : (
          <fieldset className="flex flex-col gap-2.5 rounded-md border border-stone-200 p-2.5 text-[13px]">
            <legend className="sr-only">Custom recurrence</legend>
            <div className="flex items-center gap-2">
              <span>Repeat every</span>
              <input
                aria-label="Repeat interval"
                required
                type="number"
                min={1}
                value={custom.interval}
                onChange={event => update({ interval: event.target.value })}
                className={cn(eventFieldClass, "w-20")}
              />
              <select
                aria-label="Repeat frequency"
                value={custom.freq}
                onChange={event => update({ freq: event.target.value as CustomRepeat["freq"] })}
                className={cn(eventFieldClass, "w-auto flex-1")}
              >
                {repeatForm.frequencies.map(freq => (
                  <option key={freq} value={freq}>
                    {periods[freq]}
                  </option>
                ))}
              </select>
            </div>
            {custom.freq === "WEEKLY" && (
              <div className="flex flex-wrap gap-1" role="group" aria-label="Repeat on">
                {repeatForm.weekdayCodes.map((code, index) => {
                  const selected = chosenDays.includes(code)
                  return (
                    <button
                      key={code}
                      type="button"
                      aria-label={weekdayNames[index]}
                      aria-pressed={selected}
                      className={cn(
                        "h-7 min-w-7 rounded-full px-1 text-xs focus-visible:outline-2 focus-visible:outline-stone-400",
                        selected ? "bg-stone-900 text-white" : "bg-stone-100 text-stone-700",
                      )}
                      onClick={() => {
                        if (!selected) update({ days: [...chosenDays, code] })
                        else if (chosenDays.length > 1)
                          update({ days: chosenDays.filter(day => day !== code) })
                      }}
                    >
                      {weekdayNames[index].slice(0, 2)}
                    </button>
                  )
                })}
              </div>
            )}
            {custom.freq === "MONTHLY" && (
              <select
                aria-label="Monthly pattern"
                value={custom.monthly}
                onChange={event =>
                  update({ monthly: event.target.value as CustomRepeat["monthly"] })
                }
                className={eventFieldClass}
              >
                <option value="date">{`Monthly on day ${dayOfMonth}`}</option>
                <option value="weekday">{monthlyWeekday}</option>
              </select>
            )}
            <div className="grid grid-cols-2 items-center gap-2">
              <select
                aria-label="Repeat ends"
                value={custom.end}
                onChange={event => update({ end: event.target.value as CustomRepeat["end"] })}
                className={eventFieldClass}
              >
                <option value="never">Never ends</option>
                <option value="on">Ends on date</option>
                <option value="after">Ends after</option>
              </select>
              {custom.end === "on" && (
                <input
                  aria-label="Last repeat date"
                  type="date"
                  required
                  min={day}
                  value={custom.until < day ? day : custom.until}
                  onChange={event => update({ until: event.target.value })}
                  className={eventFieldClass}
                />
              )}
              {custom.end === "after" && (
                <input
                  aria-label="Number of occurrences"
                  type="number"
                  required
                  min={1}
                  max={730}
                  value={custom.count}
                  onChange={event => update({ count: event.target.value })}
                  className={eventFieldClass}
                />
              )}
            </div>
          </fieldset>
        ))}
    </div>
  )
}

const weekdayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
const periods = { DAILY: "days", WEEKLY: "weeks", MONTHLY: "months", YEARLY: "years" }

type Props = {
  /** The date from which the event repeats. */
  day: DayKey
  /** Current repeat settings. */
  repeat: RepeatForm
  /** Apply the selected settings. */
  onChange: (repeat: RepeatForm) => void
}
