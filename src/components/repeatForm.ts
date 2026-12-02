import { recurrence } from "@/data/recurrence"
import { fromDayKey, type DayKey } from "@/lib/dates"
import { zonedDateTime } from "@/lib/dates/zonedDateTime"
import { Temporal } from "temporal-polyfill"

/** Convert between recurrence lines and the repeat controls. */
export const repeatForm = {
  read,
  write,
  selectedWeekdays,
  monthlyWeekdayLabel,
  weekdayCodes: ["SU", "MO", "TU", "WE", "TH", "FR", "SA"] as const,
  frequencies: ["DAILY", "WEEKLY", "MONTHLY", "YEARLY"] as const,
}

/** Read an existing series without changing rules outside the editor's supported patterns. */
function read(
  /** Existing repeat lines, if any. */
  lines: string[] | undefined,
  /** First displayed date. */
  day: DayKey,
  /** Zone used to interpret timed limits. */
  zone: string,
): RepeatForm {
  const defaults: RepeatForm = {
    choice: "none",
    custom: {
      freq: "WEEKLY",
      interval: "1",
      days: [],
      monthly: "date",
      end: "never",
      until: day,
      count: "10",
    },
  }
  if (!lines?.length) return defaults
  const rule = new Map(
    lines
      .find(line => line.startsWith("RRULE:"))
      ?.slice(6)
      .split(";")
      .map(value => value.split("=", 2) as [string, string]),
  )
  const freq = frequencies.find(value => value === rule.get("FREQ"))
  const days = rule.get("BYDAY")?.split(",") ?? []
  const dayCode = weekdayCodes[fromDayKey(day).getDay()]
  const only = (keys: string[]) =>
    lines.length === 1 && [...rule.keys()].every(key => keys.includes(key))
  const interval = rule.get("INTERVAL") ?? "1"
  const count = rule.get("COUNT")
  const until = readUntil(rule.get("UNTIL"), zone)
  const noLimits = interval === "1" && !count && !until
  const everyWeekday = days.length === 5 && weekdays.every(day => days.includes(day))
  const monthlyWeekday = days.length === 1 && days[0] === ordinalWeekday(day)
  let choice: RepeatChoice = "custom"
  if (freq && noLimits && only(["FREQ", "INTERVAL", "BYDAY"])) {
    if (!days.length) choice = presetFor[freq]
    else if (freq === "WEEKLY" && everyWeekday) choice = "weekdays"
    else if (freq === "WEEKLY" && days.length === 1 && days[0] === dayCode) choice = "weekly"
    else if (freq === "MONTHLY" && monthlyWeekday) choice = "monthly-weekday"
  }
  const editable =
    Boolean(freq) &&
    only(["FREQ", "INTERVAL", "BYDAY", "UNTIL", "COUNT"]) &&
    (freq === "WEEKLY"
      ? days.every(day => weekdayCodes.some(code => code === day))
      : !days.length || (freq === "MONTHLY" && monthlyWeekday))
  return {
    choice,
    original: lines,
    advanced: choice === "custom" && !editable,
    custom: {
      freq: freq ?? defaults.custom.freq,
      interval,
      days: freq === "WEEKLY" ? days : [],
      monthly: monthlyWeekday ? "weekday" : "date",
      end: count ? "after" : until ? "on" : "never",
      count: count ?? defaults.custom.count,
      until: until ?? day,
    },
  }
}

/** Write recurrence lines for the current form, keeping untouched rules intact. */
function write(
  /** Repeat fields. */
  repeat: RepeatForm,
  /** Event's start date. */
  day: DayKey,
  /** The series' time zone. */
  zone: string,
  /** Whether the event uses dates without times. */
  allDay: boolean,
): string[] {
  if (repeat.original) return repeat.original
  const { choice, custom } = repeat
  if (choice === "none") return []
  if (choice === "weekdays") return [`RRULE:FREQ=WEEKLY;BYDAY=${weekdays.join(",")}`]
  if (choice === "monthly-weekday") return [`RRULE:FREQ=MONTHLY;BYDAY=${ordinalWeekday(day)}`]
  if (choice !== "custom") return [`RRULE:FREQ=${choice.toUpperCase()}`]
  const parts = [`FREQ=${custom.freq}`]
  if (custom.interval !== "1") parts.push(`INTERVAL=${custom.interval}`)
  if (custom.freq === "WEEKLY") parts.push(`BYDAY=${selectedWeekdays(custom.days, day).join(",")}`)
  if (custom.freq === "MONTHLY" && custom.monthly === "weekday")
    parts.push(`BYDAY=${ordinalWeekday(day)}`)
  if (custom.end === "after") parts.push(`COUNT=${custom.count}`)
  if (custom.end === "on") {
    const untilDay = custom.until < day ? day : custom.until
    const until = allDay
      ? untilDay.replaceAll("-", "")
      : recurrence.utcDate(
          new Date(
            Temporal.PlainDate.from(untilDay).toZonedDateTime({
              timeZone: zone,
              plainTime: "23:59:59",
            }).epochMilliseconds,
          ),
        )
    parts.push(`UNTIL=${until}`)
  }
  return [`RRULE:${parts.join(";")}`]
}

/** Keep at least one weekday selected for a weekly repeat. */
function selectedWeekdays(
  /** Explicit weekday choices, if the user made any. */
  days: string[],
  /** The start date. */
  day: DayKey,
) {
  return days.length ? days : [weekdayCodes[fromDayKey(day).getDay()]]
}

/** Display the ordinal weekday for a monthly rule. */
function monthlyWeekdayLabel(
  /** The event's start date. */
  day: DayKey,
) {
  const date = fromDayKey(day)
  const ordinal = ordinals[Math.floor((date.getDate() - 1) / 7)]
  return `Monthly on the ${ordinal} ${weekdayFormat.format(date)}`
}

/** Bind a monthly event to its current ordinal weekday. */
const ordinalWeekday = (day: DayKey) => {
  const date = fromDayKey(day)
  return `${Math.ceil(date.getDate() / 7)}${weekdayCodes[date.getDay()]}`
}

/** Read date-only or UTC UNTIL as a date in the rule's zone. */
const readUntil = (value: string | undefined, zone: string) => {
  const parts = value?.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})Z)?$/)
  if (!parts) return
  const [, year, month, day, hour, minute, second] = parts
  const date = `${year}-${month}-${day}`
  return hour
    ? zonedDateTime(new Date(`${date}T${hour}:${minute}:${second}Z`), zone)
        .toPlainDate()
        .toString()
    : date
}

const { weekdayCodes, frequencies } = repeatForm
const weekdays = weekdayCodes.slice(1, 6)
const weekdayFormat = new Intl.DateTimeFormat("en-GB", { weekday: "long" })
const ordinals = ["first", "second", "third", "fourth", "fifth"]
const presetFor = {
  DAILY: "daily",
  WEEKLY: "weekly",
  MONTHLY: "monthly",
  YEARLY: "yearly",
} as const

/** Built-in and custom repeat choices. */
export type RepeatChoice =
  | "none"
  | "daily"
  | "weekly"
  | "monthly"
  | "monthly-weekday"
  | "yearly"
  | "weekdays"
  | "custom"

/** Editable parts of a Google-style custom rule. */
export type CustomRepeat = {
  /** Repeat cadence. */
  freq: (typeof frequencies)[number]
  /** Periods between occurrences. */
  interval: string
  /** Weekdays used for weekly repeats. */
  days: string[]
  /** Monthly date or ordinal weekday. */
  monthly: "date" | "weekday"
  /** How the repeat ends. */
  end: "never" | "on" | "after"
  /** Last inclusive local date. */
  until: DayKey
  /** Total occurrences. */
  count: string
}

/** The repeat editor's state. */
export type RepeatForm = {
  /** Which choice the menu displays. */
  choice: RepeatChoice
  /** Original recurrence lines, kept until the rule is changed. */
  original?: string[]
  /** Existing rule with details outside the editor's custom fields. */
  advanced?: boolean
  /** Values for a custom repeat. */
  custom: CustomRepeat
}
