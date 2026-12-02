import type { CalendarData } from "@/data/CalendarData"
import type { DisplayMode } from "@/data/types"
import type { Settings, View } from "@/hooks/useSettings"
import type { DayKey } from "@/lib/dates"
import { cn } from "@/lib/utils"
import { IconCircle, IconCloud } from "@tabler/icons-react"
import type { ReactNode } from "react"
import { MiniMonth } from "./MiniMonth"
import { ModeSwitch } from "./ModeSwitch"

/** The sidebar: a mini month, calendars and groups with display modes, and layers. */
export function Sidebar(
  /** Component props. */
  { data, settings, today, focus, view, onSelectDay, onModeChange, onSettingsChange }: Props,
) {
  const calendars = data.calendars.filter(c => c.kind === "mine")
  const modeOf = (id: string) => settings.modes[id] ?? "detailed"

  return (
    <nav
      aria-label="Calendars"
      className="flex w-[240px] flex-none flex-col overflow-y-auto border-r border-stone-200 bg-white pb-6"
    >
      <MiniMonth today={today} focus={focus} view={view} onSelectDay={onSelectDay} />

      <Section title="Calendars">
        {calendars.map(calendar => (
          <SourceRow
            key={calendar.id}
            name={calendar.name}
            color={calendar.color}
            mode={modeOf(calendar.id)}
            onModeChange={mode => onModeChange(calendar.id, mode)}
          />
        ))}
      </Section>

      <Section title="Groups">
        {settings.groups.map(group => (
          <SourceRow
            key={group.id}
            name={group.name}
            color={group.color}
            square
            mode={modeOf(group.id)}
            onModeChange={mode => onModeChange(group.id, mode)}
          />
        ))}
      </Section>

      <Section title="Layers">
        <LayerSwitch
          icon={<IconCircle size={14} className="text-stone-400" />}
          name="Snoozed tasks"
          on={settings.showTasks}
          onChange={showTasks => onSettingsChange({ showTasks })}
        />
        <LayerSwitch
          icon={<IconCloud size={14} className="text-stone-400" />}
          name="Weather"
          on={settings.showWeather}
          onChange={showWeather => onSettingsChange({ showWeather })}
        />
      </Section>
    </nav>
  )
}

/** A titled sidebar section. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6 px-[18px]">
      <h2 className="mb-1 text-xs font-semibold text-stone-500">{title}</h2>
      {children}
    </section>
  )
}

/** A calendar or group with its color and display mode. */
function SourceRow({
  name,
  color,
  square = false,
  mode,
  onModeChange,
}: {
  name: string
  color: string
  square?: boolean
  mode: DisplayMode
  onModeChange: (mode: DisplayMode) => void
}) {
  const hidden = mode === "hidden"
  return (
    <div
      className={cn(
        "flex h-[28px] items-center gap-[9px] text-[13px]",
        hidden ? "text-stone-400" : "text-stone-900",
      )}
    >
      <span
        className={cn(
          "size-[9px] flex-none",
          square ? "rounded-[2px]" : "rounded-full",
          hidden && "opacity-40",
        )}
        style={{ background: color }}
      />
      <span className="min-w-0 flex-1 truncate">{name}</span>
      <ModeSwitch name={name} mode={mode} onChange={onModeChange} />
    </div>
  )
}

/** An on/off switch for a layer. */
function LayerSwitch({
  icon,
  name,
  on,
  onChange,
}: {
  icon: ReactNode
  name: string
  on: boolean
  onChange: (on: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="flex h-[28px] w-full items-center gap-[9px] rounded text-left text-[13px] text-stone-900 focus-visible:outline-2 focus-visible:outline-stone-400"
    >
      {icon}
      <span className="flex-1">{name}</span>
      <span
        className={cn(
          "relative h-4 w-7 rounded-full transition-colors",
          on ? "bg-stone-900" : "bg-stone-300",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 size-3 rounded-full bg-white transition-[left]",
            on ? "left-[14px]" : "left-0.5",
          )}
        />
      </span>
    </button>
  )
}

type Props = {
  /** Loaded calendar data. */
  data: CalendarData
  /** Display settings. */
  settings: Settings
  /** Today. */
  today: DayKey
  /** The main view's focus day. */
  focus: DayKey
  /** The main view. */
  view: View
  /** Jump to a day. */
  onSelectDay: (day: DayKey) => void
  /** Change a calendar's or group's display mode. */
  onModeChange: (id: string, mode: DisplayMode) => void
  /** Change other settings. */
  onSettingsChange: (changes: Partial<Settings>) => void
}
