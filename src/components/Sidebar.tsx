import type { CalendarData } from "@/data/CalendarData"
import { displayModeOf } from "@/data/displayModeOf"
import type { Calendar, DisplayMode, Group } from "@/data/types"
import type { Settings } from "@/hooks/useSettings"
import { cn } from "@/lib/utils"
import { ContextMenu } from "@base-ui/react/context-menu"
import {
  IconCheck,
  IconMinus,
  IconCircle,
  IconCloud,
  IconPalette,
  IconPencil,
  IconPinnedOff,
  IconPlus,
} from "@tabler/icons-react"
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react"
import { AddCalendarMenu } from "./AddCalendarMenu"
import { CalendarColorPicker } from "./CalendarColorPicker"
import { CalendarModeButton } from "./CalendarModeButton"
import { GroupDialog } from "./GroupDialog"
import { ModeSwitch } from "./ModeSwitch"

/** Navigation, calendars and groups with display modes, and layers. */
export function Sidebar(
  /** Component props. */
  {
    data,
    settings,
    hasTasks,
    navigation,
    phone,
    onModeChange,
    onColorChange,
    onSettingsChange,
  }: Props,
) {
  const people = data.calendars.filter(c => c.kind === "person")
  const calendars = [...data.calendars.filter(c => c.kind === "mine"), ...people]
  const addCalendar = useRef<HTMLButtonElement>(null)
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
  /** Use existing display preferences to decide which calendars start pinned. */
  const isPinned = (calendar: Calendar) =>
    settings.calendarPins[calendar.id] ?? modeOf(calendar) !== "hidden"

  const Container = phone ? "div" : "nav"
  const phoneRow = (calendar: Calendar) => {
    const mode = modeOf(calendar)
    const enabled = mode !== "hidden"
    return (
      <button
        key={calendar.id}
        type="button"
        aria-pressed={enabled}
        className="flex h-11 w-full items-center gap-5 rounded px-1 text-[15px]"
        onClick={() => onModeChange(calendar.id, enabled ? "hidden" : "detailed", { pinned: true })}
      >
        <span
          className="grid size-[19px] shrink-0 place-content-center rounded-[5px] border-2 text-white"
          style={{ borderColor: calendar.color, background: enabled ? calendar.color : undefined }}
        >
          {mode === "busy" ? (
            <IconMinus size={16} />
          ) : (
            enabled && <IconCheck size={16} stroke={2.5} />
          )}
        </span>
        <span className="truncate">{calendar.name}</span>
      </button>
    )
  }
  const more = people.filter(c => !isPinned(c))
  return (
    <Container
      aria-label="Calendars"
      className={
        phone
          ? "min-h-full pb-6"
          : "flex w-[240px] flex-none flex-col overflow-y-auto border-r border-stone-200 bg-white pb-6"
      }
    >
      {navigation}

      <Section title="Calendars">
        {phone
          ? calendars.filter(c => c.kind === "mine" || isPinned(c)).map(phoneRow)
          : calendars.filter(isPinned).map(calendar => (
              <SourceRow
                key={calendar.id}
                name={calendar.name}
                color={calendar.color}
                mode={modeOf(calendar)}
                onModeChange={mode => onModeChange(calendar.id, mode, { pinned: true })}
                onColorChange={onColorChange && (color => onColorChange(calendar.id, color))}
                onUnpin={() => {
                  onModeChange(calendar.id, "hidden", { pinned: false })
                  // The context menu traps focus until the unpinned row is removed.
                  requestAnimationFrame(() => addCalendar.current?.focus())
                }}
              />
            ))}
        {!phone && calendars.length > 0 && (
          <AddCalendarMenu
            triggerRef={addCalendar}
            calendars={calendars.filter(calendar => !isPinned(calendar))}
            onSelect={id => onModeChange(id, "detailed", { pinned: true })}
          />
        )}
      </Section>

      <Section title="Groups">
        {settings.groups.map(group =>
          phone ? (
            <div key={group.id} className="flex min-h-11 items-center gap-2 px-1">
              <button
                type="button"
                aria-label={`Edit ${group.name}`}
                onClick={() => setEditing(group)}
                className="flex h-11 min-w-0 flex-1 items-center gap-5 text-[15px]"
              >
                <span
                  className="mx-1 size-[11px] shrink-0 rounded-[3px]"
                  style={{ background: group.color }}
                />
                <span className="truncate">{group.name}</span>
              </button>
              <select
                className="h-9 w-[100px] rounded-lg bg-stone-100 px-1"
                aria-label={group.name}
                value={modeOf(group)}
                onChange={event => onModeChange(group.id, event.target.value as DisplayMode)}
              >
                <option value="hidden">Hidden</option>
                <option value="busy">Busy only</option>
                <option value="detailed">Events</option>
              </select>
            </div>
          ) : (
            <SourceRow
              key={group.id}
              name={group.name}
              color={group.color}
              square
              mode={modeOf(group)}
              onModeChange={mode => onModeChange(group.id, mode)}
              onEdit={() => setEditing(group)}
            />
          ),
        )}
        {!phone && (
          <button
            type="button"
            onClick={() => setEditing("new")}
            className="mt-1 flex items-center gap-1.5 rounded text-xs text-stone-400 hover:text-stone-700 focus-visible:outline-2 focus-visible:outline-stone-400"
          >
            <IconPlus size={13} />
            New group
          </button>
        )}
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
      {phone && (
        <div className="mt-2 border-t border-stone-200 px-5 text-sm text-stone-600">
          {more.length > 0 && (
            <details>
              <summary className="cursor-pointer py-3">Other calendars</summary>
              {more.map(phoneRow)}
            </details>
          )}
          <button
            type="button"
            className="flex h-11 items-center gap-2"
            onClick={() => setEditing("new")}
          >
            <IconPlus size={18} />
            New group
          </button>
        </div>
      )}
      {editing && (
        <GroupDialog
          group={editing === "new" ? undefined : editing}
          people={people}
          onSave={saveGroup}
          onDelete={deleteGroup}
          onClose={() => setEditing(null)}
        />
      )}
    </Container>
  )
}

/** A titled sidebar section. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className="mt-6 px-[18px]">
      <h2 id={headingId} className="mb-1 text-xs font-semibold text-stone-500">
        {title}
      </h2>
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
  onUnpin,
  onColorChange,
}: SourceRowProps) {
  const unpinItem = useRef<HTMLDivElement>(null)
  const colorButton = useRef<HTMLButtonElement>(null)
  const returnFocus = useRef<HTMLElement | null>(null)
  const [choosingColor, setChoosingColor] = useState(false)
  const hidden = mode === "hidden"
  const Row = onUnpin ? ContextMenu.Trigger : "div"
  const colorDot = (
    <span
      aria-hidden
      className={cn(
        "size-[9px] flex-none",
        square ? "rounded-[2px]" : "rounded-full",
        hidden && "opacity-40",
      )}
      style={{ backgroundColor: color }}
    />
  )

  const row = (
    <Row
      onKeyDown={onUnpin ? openRowMenuFromKeyboard : undefined}
      onContextMenu={event => {
        const active = document.activeElement
        returnFocus.current =
          active instanceof HTMLElement && event.currentTarget.contains(active)
            ? active
            : colorButton.current
      }}
      className={cn(
        "group/row relative flex h-[28px] items-center gap-[9px] text-[13px]",
        hidden ? "text-stone-400" : "text-stone-900",
        onUnpin && "pointer-coarse:h-11",
      )}
    >
      {onColorChange ? (
        <button
          ref={colorButton}
          type="button"
          aria-label={`Change color for ${name}`}
          aria-haspopup="dialog"
          title={`Change color for ${name}`}
          onClick={event => {
            returnFocus.current = event.currentTarget
            setChoosingColor(true)
          }}
          className="-mx-1.5 flex h-full w-[21px] flex-none items-center justify-center rounded hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-stone-400 pointer-coarse:-mx-3 pointer-coarse:w-11"
        >
          {colorDot}
        </button>
      ) : (
        colorDot
      )}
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
        <span title={name} className="min-w-0 flex-1 truncate">
          {name}
        </span>
      )}
      {onUnpin ? (
        <CalendarModeButton name={name} mode={mode} onChange={onModeChange} />
      ) : (
        <ModeSwitch name={name} mode={mode} onChange={onModeChange} />
      )}
    </Row>
  )
  if (!onUnpin) return row

  return (
    <ContextMenu.Root
      onOpenChangeComplete={open => {
        if (open) unpinItem.current?.focus()
      }}
    >
      {row}
      <ContextMenu.Portal>
        <ContextMenu.Positioner className="z-50">
          <ContextMenu.Popup
            aria-label={name}
            className="rounded-md border border-stone-200 bg-white p-1 text-[13px] text-stone-900 shadow-md outline-none"
          >
            {onColorChange && (
              <ContextMenu.Item onClick={() => setChoosingColor(true)} className={rowMenuItem}>
                <IconPalette size={14} aria-hidden />
                Change color
              </ContextMenu.Item>
            )}
            <ContextMenu.Item ref={unpinItem} onClick={onUnpin} className={rowMenuItem}>
              <IconPinnedOff size={14} aria-hidden />
              Unpin {name}
            </ContextMenu.Item>
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
      {choosingColor && onColorChange && (
        <CalendarColorPicker
          calendar={{ name, color }}
          onSave={onColorChange}
          onClose={() => {
            setChoosingColor(false)
            requestAnimationFrame(() => (returnFocus.current ?? colorButton.current)?.focus())
          }}
        />
      )}
    </ContextMenu.Root>
  )
}

/** Give Base UI a row-relative position when opening the context menu from a keyboard. */
function openRowMenuFromKeyboard(
  /** Key pressed while the calendar's visibility button has focus. */
  event: KeyboardEvent<HTMLDivElement>,
) {
  if (event.key !== "ContextMenu" && !(event.shiftKey && event.key === "F10")) return
  event.preventDefault()
  const row = event.currentTarget
  const { left, bottom } = row.getBoundingClientRect()
  row.dispatchEvent(
    new MouseEvent("contextmenu", {
      bubbles: true,
      cancelable: true,
      clientX: left,
      clientY: bottom,
    }),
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

const rowMenuItem =
  "flex min-h-8 cursor-pointer items-center gap-2 rounded px-2 outline-none focus-visible:bg-stone-100 data-highlighted:bg-stone-100 pointer-coarse:min-h-11"

type SourceRowProps = {
  /** Calendar or group name. */
  name: string
  /** Color used across the calendar views. */
  color: string
  /** Show the group marker. */
  square?: boolean
  /** Current display mode. */
  mode: DisplayMode
  /** Change visibility. */
  onModeChange: (mode: DisplayMode) => void
  /** Open the group editor. */
  onEdit?: () => void
  /** Remove a pinned calendar from the sidebar and hide it in the calendar view. */
  onUnpin?: () => void
  /** Persist a new calendar color. */
  onColorChange?: (color: string) => Promise<void>
}

type Props = {
  /** Loaded calendar data. */
  data: CalendarData
  /** Display settings. */
  settings: Settings
  /** Whether there are snoozed tasks to show. */
  hasTasks: boolean
  /** View chooser on phones, mini month on desktop. */
  navigation: ReactNode
  /** Use touch controls inside the phone drawer. */
  phone?: boolean
  /** Change a calendar's or group's display mode. */
  onModeChange: (id: string, mode: DisplayMode, options?: { pinned?: boolean }) => void
  /** Persist a new calendar color. */
  onColorChange?: (id: string, color: string) => Promise<void>
  /** Change other settings. */
  onSettingsChange: (changes: Partial<Settings>) => void
}
