import { cn } from "@/lib/utils"
import { IconChevronDown } from "@tabler/icons-react"
import { useId, useState } from "react"
import { buttonStyles } from "./buttonStyles"
import { eventFieldClass } from "./constants"

/** Show the event's wall-clock zone and let the user set start and end zones. */
export function TimeZoneFields(
  /** Component props. */
  { start, end, onChange }: Props,
) {
  const [open, setOpen] = useState(false)
  const [separate, setSeparate] = useState(start !== end)
  const id = useId()
  const zones = [...new Set([start, end, "UTC", ...timeZones])].sort()
  const choices = zones.map(zone => (
    <option key={zone} value={zone}>
      {zone.replaceAll("_", " ")}
    </option>
  ))
  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-1.5">
        <button
          type="button"
          className={cn(buttonStyles.quiet, "inline-flex items-center gap-1 px-0 py-0.5")}
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          onClick={() => setOpen(previous => !previous)}
        >
          Time zone <IconChevronDown size={13} aria-hidden />
        </button>
        <span className="text-xs text-stone-500">
          {(start === end ? start : `${start} → ${end}`).replaceAll("_", " ")}
        </span>
      </div>
      {open && (
        <fieldset
          id={id}
          className="mt-1.5 flex flex-col gap-2 rounded-md border border-stone-200 p-2.5"
        >
          <legend className="sr-only">Event time zone</legend>
          <label className="flex flex-col gap-1 text-xs font-semibold text-stone-500">
            Start time zone
            <select
              className={eventFieldClass}
              value={start}
              onChange={event => onChange(event.target.value, separate ? end : event.target.value)}
            >
              {choices}
            </select>
          </label>
          <label className="flex items-center gap-2 text-[13px]">
            <input
              type="checkbox"
              className="accent-stone-900"
              checked={separate}
              onChange={event => {
                setSeparate(event.target.checked)
                if (!event.target.checked) onChange(start, start)
              }}
            />
            Use separate start and end time zones
          </label>
          {separate && (
            <label className="flex flex-col gap-1 text-xs font-semibold text-stone-500">
              End time zone
              <select
                className={eventFieldClass}
                value={end}
                onChange={event => onChange(start, event.target.value)}
              >
                {choices}
              </select>
            </label>
          )}
        </fieldset>
      )}
    </div>
  )
}

const timeZones = Intl.supportedValuesOf("timeZone")

type Props = {
  /** Start time zone. */
  start: string
  /** End time zone. */
  end: string
  /** Apply both zones at once. */
  onChange: (start: string, end: string) => void
}
