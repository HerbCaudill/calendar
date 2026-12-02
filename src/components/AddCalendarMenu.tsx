import type { Calendar } from "@/data/types"
import { Menu } from "@base-ui/react/menu"
import { IconChevronDown, IconPlus } from "@tabler/icons-react"
import type { Ref } from "react"
import { Dot } from "./Dot"

/** Pick an unpinned calendar to add to the sidebar and show in the calendar view. */
export function AddCalendarMenu(
  /** Component props. */
  { calendars, onSelect, triggerRef }: Props,
) {
  const people = calendars
    .filter(calendar => calendar.kind === "person")
    .toSorted((a, b) => a.name.localeCompare(b.name))
  const orderedCalendars = [...people, ...calendars.filter(calendar => calendar.kind !== "person")]

  return (
    <Menu.Root modal={false}>
      <Menu.Trigger
        ref={triggerRef}
        className="mt-1 flex min-h-7 w-full items-center gap-1.5 rounded px-1 text-left text-xs text-stone-600 hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-stone-400 data-popup-open:bg-stone-100 data-popup-open:text-stone-900 pointer-coarse:min-h-11"
      >
        <IconPlus size={13} aria-hidden />
        <span className="flex-1">Add calendar</span>
        <IconChevronDown size={13} aria-hidden />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="start" sideOffset={4} className="z-50">
          <Menu.Popup className="max-h-[min(18rem,var(--available-height))] w-(--anchor-width) overflow-y-auto overscroll-contain rounded-md border border-stone-200 bg-white p-1 text-[13px] text-stone-900 shadow-md outline-none">
            {orderedCalendars.length > 0 ? (
              orderedCalendars.map(({ id, name, color }) => (
                <Menu.Item
                  key={id}
                  label={name}
                  onClick={() => onSelect(id)}
                  className="flex min-h-8 cursor-pointer items-center gap-2 rounded px-2 outline-none data-highlighted:bg-stone-100 pointer-coarse:min-h-11"
                >
                  <Dot color={color} size={9} />
                  <span title={name} className="truncate">
                    {name}
                  </span>
                </Menu.Item>
              ))
            ) : (
              <Menu.Item disabled className="px-2 py-1.5 text-stone-500">
                All calendars are pinned
              </Menu.Item>
            )}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}

type Props = {
  /** Calendars available to add. */
  calendars: Calendar[]
  /** Pin and show the selected calendar. */
  onSelect: (id: string) => void
  /** Receives focus when a pinned calendar's row is removed. */
  triggerRef: Ref<HTMLButtonElement>
}
