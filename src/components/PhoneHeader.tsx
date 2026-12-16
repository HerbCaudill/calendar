import type { PhoneView } from "@/hooks/useSettings"
import { formatDay, type DayKey } from "@/lib/dates"
import { cn } from "@/lib/utils"
import {
  IconCalendar,
  IconCalendarMonth,
  IconCalendarWeek,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconColumns3,
  IconLayoutRows,
  IconList,
  IconMenu2,
  IconPlus,
  IconX,
} from "@tabler/icons-react"
import { useRef, type ComponentProps } from "react"
import { Sidebar } from "./Sidebar"
import type { TopBar } from "./TopBar"

/** One toolbar across all phone views, with the view chooser and filters in a drawer. */
export function PhoneHeader(
  /** Component props. */
  { focus, account, onToday, onStep, onViewChange, onNewEvent, ...sources }: Props,
) {
  const drawer = useRef<HTMLDialogElement>(null)
  const menu = useRef<HTMLButtonElement>(null)
  const view = sources.settings.phoneView
  const unit = view === "three" ? "3 days" : view === "agenda" ? "day" : view
  const close = () => drawer.current?.close()
  const navigation = (
    <>
      <div className="flex h-[54px] items-center gap-3 pr-3 pl-5 text-lg font-semibold">
        <span className="grid size-[30px] place-items-center rounded-lg bg-stone-900 text-white">
          <IconCalendar size={20} />
        </span>
        Calendar
        <button
          type="button"
          className="ml-auto grid size-11 place-items-center"
          aria-label="Close sidebar"
          onClick={close}
        >
          <IconX size={20} />
        </button>
      </div>
      <nav aria-label="Views" className="mt-1 pr-3.5">
        {views.map(([key, label, Icon]) => (
          <button
            type="button"
            key={key}
            aria-current={key === view ? "page" : undefined}
            className={cn(
              "flex h-11 w-full items-center gap-5 rounded-r-full px-[22px] text-base",
              key === view
                ? "bg-stone-200/75 font-semibold"
                : "font-medium text-stone-700 hover:bg-stone-100",
            )}
            onClick={() => {
              close()
              onViewChange(key)
            }}
          >
            <Icon size={22} stroke={1.8} />
            {label}
            {key === view && <IconCheck className="ml-auto" size={18} />}
          </button>
        ))}
      </nav>
    </>
  )
  return (
    <>
      <header className="app-header phone-header">
        <button
          ref={menu}
          type="button"
          aria-label="Open sidebar"
          aria-haspopup="dialog"
          onClick={() => {
            drawer.current?.showModal()
            drawer.current?.scrollTo(0, 0)
          }}
        >
          <IconMenu2 size={22} />
        </button>
        <h1 className="mr-auto truncate text-[17px] font-semibold">
          <span className="max-[386px]:hidden">{formatDay(focus, "month")}</span>
          <span className="min-[386px]:hidden">{formatDay(focus, "month").slice(0, 3)}</span>
          <span className="max-[347px]:hidden"> {focus.slice(0, 4)}</span>
          <span className="min-[347px]:hidden"> ’{focus.slice(2, 4)}</span>
        </h1>
        <button type="button" onClick={onToday}>
          <span className="rounded-lg border border-stone-200 px-2.5 py-1.5 text-sm font-medium">
            Today
          </span>
        </button>
        <button type="button" aria-label={`Previous ${unit}`} onClick={() => onStep(-1)}>
          <IconChevronLeft size={20} />
        </button>
        <button type="button" aria-label={`Next ${unit}`} onClick={() => onStep(1)}>
          <IconChevronRight size={20} />
        </button>
        <button type="button" aria-label="New event" onClick={onNewEvent}>
          <IconPlus size={22} />
        </button>
      </header>
      {account?.status === "signedOut" ? (
        <button
          type="button"
          className="min-h-11 bg-stone-900 text-sm font-medium text-white"
          onClick={account.onSignIn}
        >
          Sign in with Google
        </button>
      ) : (
        sources.data.error && (
          <p role="alert" className="bg-red-50 px-4 py-2 text-sm text-red-800">
            Couldn’t load the calendar. {sources.data.error}
          </p>
        )
      )}
      <dialog
        ref={drawer}
        aria-label="Calendar sidebar"
        className="phone-drawer m-0 h-full max-h-full w-[min(90%,310px)] max-w-full overscroll-contain bg-white text-stone-900 shadow-xl backdrop:bg-stone-900/35"
        onClose={() => menu.current?.focus({ preventScroll: true })}
        onClick={event => {
          if (event.target === event.currentTarget) close()
        }}
      >
        <Sidebar {...sources} phone navigation={navigation} />
      </dialog>
    </>
  )
}

const views = [
  ["agenda", "Agenda", IconList],
  ["day", "Day", IconLayoutRows],
  ["three", "3 days", IconColumns3],
  ["week", "Week", IconCalendarWeek],
  ["month", "Month", IconCalendarMonth],
] as const

type Props = Pick<
  ComponentProps<typeof Sidebar>,
  "data" | "settings" | "hasTasks" | "onModeChange" | "onSettingsChange"
> & {
  /** The date to show in the title. */
  focus: DayKey
  /** Google sign-in state, absent on fixtures. */
  account: ComponentProps<typeof TopBar>["account"]
  /** Return to today. */
  onToday: () => void
  /** Move by one page. */
  onStep: (direction: 1 | -1) => void
  /** Change the view without changing the date. */
  onViewChange: (view: PhoneView) => void
  /** Open the event editor. */
  onNewEvent: () => void
}
