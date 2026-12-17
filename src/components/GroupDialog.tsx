import type { Calendar, Group } from "@/data/types"
import { useLeaveGuard } from "@/hooks/useLeaveGuard"
import { cn } from "@/lib/utils"
import { useEffect, useRef, useState, type FormEvent } from "react"

/** Create or edit a group: its name, color and member calendars. */
export function GroupDialog(
  /** Component props. */
  { group, people, onSave, onDelete, onClose }: Props,
) {
  const ref = useRef<HTMLDialogElement>(null)
  const [name, setName] = useState(group?.name ?? "")
  const [color, setColor] = useState(group?.color ?? COLORS[0].value)
  const [members, setMembers] = useState(new Set(group?.calendarIds ?? []))
  const startMembers = group?.calendarIds ?? []
  useLeaveGuard(
    name !== (group?.name ?? "") ||
      color !== (group?.color ?? COLORS[0].value) ||
      members.size !== startMembers.length ||
      startMembers.some(id => !members.has(id)),
  )

  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  const toggle = (id: string) =>
    setMembers(previous => {
      const next = new Set(previous)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim()) return
    onSave({
      id: group?.id ?? crypto.randomUUID(),
      name: name.trim(),
      color,
      // Keep the people list's order rather than the order of clicks.
      calendarIds: people.map(p => p.id).filter(id => members.has(id)),
    })
  }

  const title = group ? "Edit group" : "New group"
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={event => event.target === ref.current && onClose()}
      aria-labelledby="group-dialog-title"
      className="m-auto w-[360px] rounded-xl border border-stone-200 p-0 text-stone-900 shadow-xl backdrop:bg-stone-900/20"
    >
      <form onSubmit={submit} className="flex flex-col gap-4 p-5">
        <h2 id="group-dialog-title" className="text-[15px] font-semibold">
          {title}
        </h2>

        <label className="flex flex-col gap-1 text-xs font-semibold text-stone-500">
          Name
          <input
            autoFocus
            value={name}
            onChange={event => setName(event.target.value)}
            className="rounded-md border border-stone-300 px-2 py-1.5 text-[13px] font-normal text-stone-900 outline-none focus:border-stone-500"
          />
        </label>

        <fieldset>
          <legend className="mb-1.5 text-xs font-semibold text-stone-500">Color</legend>
          <div className="flex gap-1.5">
            {COLORS.map(option => (
              <label key={option.value} title={option.name} className="flex">
                <input
                  type="radio"
                  name="group-color"
                  aria-label={option.name}
                  checked={color === option.value}
                  onChange={() => setColor(option.value)}
                  className="peer sr-only"
                />
                <span
                  className={cn(
                    "size-5 cursor-pointer rounded-[4px] ring-offset-2 peer-focus-visible:outline-2 peer-focus-visible:outline-stone-400",
                    color === option.value && "ring-2 ring-stone-900",
                  )}
                  style={{ background: option.value }}
                />
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-1 text-xs font-semibold text-stone-500">People</legend>
          <div className="flex max-h-56 flex-col overflow-y-auto">
            {people.map(person => (
              <label key={person.id} className="flex h-7 items-center gap-2 text-[13px]">
                <input
                  type="checkbox"
                  aria-label={person.name}
                  checked={members.has(person.id)}
                  onChange={() => toggle(person.id)}
                  className="size-3.5 accent-stone-900"
                />
                <span className="flex-1">{person.name}</span>
                {person.access === "freeBusy" && (
                  <span className="text-xs text-stone-400">free/busy only</span>
                )}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="flex items-center gap-2 pt-1">
          {group && (
            <button
              type="button"
              onClick={() => onDelete(group.id)}
              className="rounded-md px-2.5 py-1.5 text-[13px] text-red-600 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-red-300"
            >
              Delete group
            </button>
          )}
          <span className="flex-1" />
          <button
            type="button"
            onClick={onClose}
            className="rounded-md px-2.5 py-1.5 text-[13px] text-stone-600 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-stone-400"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!name.trim()}
            className="rounded-lg bg-stone-900 px-3 py-1.5 text-[13px] font-medium text-white hover:bg-stone-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-400 disabled:opacity-40"
          >
            Save
          </button>
        </div>
      </form>
    </dialog>
  )
}

const COLORS = [
  { name: "Violet", value: "#7c3aed" },
  { name: "Orange", value: "#ea580c" },
  { name: "Cyan", value: "#0891b2" },
  { name: "Pink", value: "#db2777" },
  { name: "Lime", value: "#65a30d" },
  { name: "Amber", value: "#ca8a04" },
  { name: "Red", value: "#dc2626" },
  { name: "Indigo", value: "#4f46e5" },
]

type Props = {
  /** The group to edit; omitted for a new one. */
  group?: Group
  /** Other people's calendars that can be members. */
  people: Calendar[]
  /** Save the group. */
  onSave: (group: Group) => void
  /** Delete the group. */
  onDelete: (id: string) => void
  /** Close without saving. */
  onClose: () => void
}
