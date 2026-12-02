import { IconEye, IconEyeOff, IconMinusVertical } from "@tabler/icons-react"

/** The drag data type that carries a snoozed task's ID. */
export const TASK_DRAG_TYPE = "application/x-calendar-task"

/** Height of an all-day bar or task including the gap below it. */
export const ALL_DAY_ROW_HEIGHT = 19

/** Shared styling for fields in the event editor. */
export const eventFieldClass =
  "w-full rounded-md border border-stone-300 bg-white px-2 py-1.5 text-[13px] font-normal text-stone-900 outline-none focus:border-stone-500 disabled:bg-stone-50 disabled:text-stone-500"

/** Labels and icons for the calendar and group visibility controls. */
export const displayModes = {
  hidden: { label: "Hidden", Icon: IconEyeOff, next: "busy" },
  busy: { label: "Busy times only", Icon: IconMinusVertical, next: "detailed" },
  detailed: { label: "Events", Icon: IconEye, next: "hidden" },
} as const
