import type { Calendar } from "@/data/types"
import { calendarPalette } from "@/lib/calendarPalette"
import { contrastingTextColor } from "@/lib/contrastingTextColor"
import { IconCheck } from "@tabler/icons-react"
import { useRef, useState, type KeyboardEvent } from "react"
import { Modal } from "./Modal"

/** Choose and save a calendar color from a fixed palette. */
export function CalendarColorPicker(
  /** Component props. */
  { calendar, onSave, onClose }: Props,
) {
  const current = calendar.color.toLowerCase()
  const selected = swatches.findIndex(swatch => swatch.color === current)
  const [active, setActive] = useState(Math.max(0, selected))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const initialFocus = useRef<HTMLButtonElement>(null)
  const grid = useRef<HTMLDivElement>(null)

  /** Keep selection open on failure so a new attempt can reuse the same swatch. */
  const choose = async (color: string) => {
    if (saving) return
    if (color === current) return onClose()
    setSaving(true)
    setError("")
    try {
      await onSave(color)
      onClose()
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not save the color.")
      setSaving(false)
    }
  }

  /** Move one cell visually while keeping the palette to a single tab stop. */
  const moveFocus = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const next = neighbor(index, event.key)
    if (next === undefined) return
    event.preventDefault()
    setActive(next)
    grid.current?.querySelectorAll<HTMLButtonElement>("button")[next]?.focus()
  }

  return (
    <Modal
      title={`Color for ${calendar.name}`}
      onClose={onClose}
      initialFocus={initialFocus}
      dismissible={!saving}
      className="w-[588px] max-w-[calc(100%-12px)]"
    >
      {selected < 0 && (
        <div className="flex items-center gap-2 text-xs text-stone-600">
          <span
            aria-hidden="true"
            className="flex size-5 items-center justify-center rounded"
            style={{ backgroundColor: current, color: contrastingTextColor(current) }}
          >
            <IconCheck size={14} stroke={2.5} />
          </span>
          Current color <span className="font-mono">{current}</span>
        </div>
      )}
      <div
        ref={grid}
        role="grid"
        aria-label="Calendar colors"
        aria-busy={saving}
        className="grid gap-0.5 overflow-x-auto p-0.5"
      >
        {calendarPalette.map((row, y) => (
          <div
            key={y}
            role="row"
            className="grid gap-0.5"
            style={{ gridTemplateColumns: `repeat(${columns}, minmax(28px, 1fr))` }}
          >
            {row.map(({ color, label }, x) => {
              const index = y * columns + x
              return (
                <div key={color} role="gridcell" aria-selected={index === selected}>
                  <button
                    ref={index === Math.max(0, selected) ? initialFocus : undefined}
                    type="button"
                    title={label}
                    aria-label={label}
                    aria-pressed={index === selected}
                    aria-disabled={saving}
                    tabIndex={index === active ? 0 : -1}
                    onFocus={() => setActive(index)}
                    onClick={() => void choose(color)}
                    onKeyDown={event => moveFocus(event, index)}
                    className="flex h-7 w-full items-center justify-center rounded-[4px] hover:not-focus-visible:ring-2 hover:not-focus-visible:ring-stone-400 focus-visible:ring-1 focus-visible:ring-white focus-visible:outline-1 focus-visible:outline-offset-1 focus-visible:outline-black pointer-coarse:h-8"
                    style={{ backgroundColor: color, color: contrastingTextColor(color) }}
                  >
                    {index === selected && <IconCheck size={16} stroke={2.5} aria-hidden />}
                  </button>
                </div>
              )
            })}
          </div>
        ))}
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="flex items-center justify-end gap-3">
        {saving && (
          <span role="status" className="text-xs text-stone-600">
            Saving…
          </span>
        )}
        <button
          type="button"
          disabled={saving}
          onClick={onClose}
          className="rounded px-2.5 py-1.5 text-sm text-stone-700 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-stone-400 disabled:opacity-50 pointer-coarse:min-h-11"
        >
          Cancel
        </button>
      </div>
    </Modal>
  )
}

/** Clamp keyboard movement at the edge of the swatch grid. */
function neighbor(
  /** Index of the focused swatch. */
  index: number,
  /** Key used to move. */
  key: string,
) {
  const column = index % columns
  switch (key) {
    case "ArrowLeft":
      return column > 0 ? index - 1 : index
    case "ArrowRight":
      return column < columns - 1 ? index + 1 : index
    case "ArrowUp":
      return index >= columns ? index - columns : index
    case "ArrowDown":
      return index + columns < swatches.length ? index + columns : index
    case "Home":
      return index - column
    case "End":
      return index - column + columns - 1
  }
}

const columns = calendarPalette[0].length
const swatches = calendarPalette.flat()

type Props = {
  /** Calendar whose current color is shown. */
  calendar: Pick<Calendar, "name" | "color">
  /** Persist the chosen swatch. */
  onSave: (color: string) => Promise<void>
  /** Close the picker and return focus. */
  onClose: () => void
}
