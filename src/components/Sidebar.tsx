import type { CalendarData } from "@/data/CalendarData"
import { displayModeOf } from "@/data/displayModeOf"
import type { DisplayMode, Group } from "@/data/types"
import type { Settings, View } from "@/hooks/useSettings"
import type { DayKey } from "@/lib/dates"
import { cn } from "@/lib/utils"
import { IconCircle, IconCloud, IconPencil, IconPlus } from "@tabler/icons-react"
import { useState, type ReactNode } from "react"
import { GroupDialog } from "./GroupDialog"
import { MiniMonth } from "./MiniMonth"
import { ModeSwitch } from "./ModeSwitch"

/** The sidebar: a mini month, calendars and groups with display modes, and layers. */
export function Sidebar(
  /** Component props. */
  {
    data,
    settings,
    hasTasks,
    today,
    focus,
    view,
    onSelectDay,
    onModeChange,
    onSettingsChange,
  }: Props,
) {
  const calendars = data.calendars.filter(c => c.kind === "mine")
  const people = data.calendars.filter(c => c.kind === "person")
  // The group being edited, or "new" while creating one.
  const [editing, setEditing] = useState<Group | "new" | null>(null)
  const saveGroup = (group: Group) => {
    const exists = settings.groups.some(g => g.id === group.id)
    onSettingsChange({
      groups: exists
        ? settings.groups.map(g => (g.id === group.id ? group : g))
        : [...settings.groups, group],
    })
    if (!exists) onModeChange(group.id, "busy")
    setEditing(null)
  }
  const deleteGroup = (id: string) => {
    onSettingsChange({ groups: settings.groups.filter(g => g.id !== id) })
    setEditing(null)
  }
  const modeOf = (source: { id: string; kind?: "mine" | "person" }) =>
    displayModeOf(settings.modes, source)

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
            mode={modeOf(calendar)}
            onModeChange={mode => onModeChange(calendar.id, mode)}
          />
        ))}
      </Section>

      {people.length > 0 && (
        <Section title="People">
          {people.map(person => (
            <SourceRow
              key={person.id}
              name={person.name}
              color={person.color}
              mode={modeOf(person)}
              onModeChange={mode => onModeChange(person.id, mode)}
            />
          ))}
        </Section>
      )}

      <Section title="Groups">
        {settings.groups.map(group => (
          <SourceRow
            key={group.id}
            name={group.name}
            color={group.color}
            square
            mode={modeOf(group)}
            onModeChange={mode => onModeChange(group.id, mode)}
            onEdit={() => setEditing(group)}
          />
        ))}
        <button
          type="button"
          onClick={() => setEditing("new")}
          className="mt-1 flex items-center gap-1.5 rounded text-xs text-stone-400 hover:text-stone-700 focus-visible:outline-2 focus-visible:outline-stone-400"
        >
          <IconPlus size={13} />
          New group
        </button>
      </Section>

      <Section title="Layers">
        {hasTasks && (
          <LayerSwitch
            icon={<IconCircle size={14} className="text-stone-400" />}
            name="Snoozed tasks"
            on={settings.showTasks}
            onChange={showTasks => onSettingsChange({ showTasks })}
          />
        )}
        <LayerSwitch
          icon={<IconCloud size={14} className="text-stone-400" />}
          name="Weather"
          on={settings.showWeather}
          onChange={showWeather => onSettingsChange({ showWeather })}
        />
      </Section>
      {editing && (
        <GroupDialog
          group={editing === "new" ? undefined : editing}
          people={people}
          onSave={saveGroup}
          onDelete={deleteGroup}
          onClose={() => setEditing(null)}
        />
      )}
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
  onEdit,
}: {
  name: string
  color: string
  square?: boolean
  mode: DisplayMode
  onModeChange: (mode: DisplayMode) => void
  onEdit?: () => void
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
      {onEdit ? (
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Edit ${name}`}
          title="Edit group"
          className="group/edit flex min-w-0 flex-1 items-center gap-1 rounded text-left focus-visible:outline-2 focus-visible:outline-stone-400"
        >
          <span className="truncate">{name}</span>
          <IconPencil
            size={12}
            className="hidden flex-none text-stone-400 group-hover/edit:block group-focus-visible/edit:block"
          />
        </button>
      ) : (
        <span className="min-w-0 flex-1 truncate">{name}</span>
      )}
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
  /** Whether there are snoozed tasks to show. */
  hasTasks: boolean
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
