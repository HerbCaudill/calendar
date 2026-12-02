import { cn } from "@/lib/utils"
import { IconBrandGoogle, IconCalendar, IconKeyboard } from "@tabler/icons-react"
import { Kbd } from "./Kbd"

/** The immobile top bar, with the Google connection's state. */
export function TopBar(
  /** Component props. */
  { onShowShortcuts, account, error }: Props,
) {
  return (
    <header className="app-header h-[50px] gap-3 border-stone-200 px-4 py-0">
      <span className="flex size-6 items-center justify-center rounded-md bg-stone-900">
        <IconCalendar size={15} className="text-white" stroke={2} />
      </span>
      <span className="text-sm font-semibold">Calendar</span>
      <span className="flex-1" />
      {account?.status === "signedOut" && (
        <button
          type="button"
          onClick={account.onSignIn}
          className="flex items-center gap-1.5 rounded-lg bg-stone-900 px-2.5 py-1 text-[13px] font-medium text-white hover:bg-stone-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-400"
        >
          <IconBrandGoogle size={14} />
          Sign in with Google
        </button>
      )}
      {account?.status === "signedIn" && (
        <span
          role="status"
          title={error ? `Couldn't load: ${error}` : "Connected to Google Calendar"}
          aria-label={error ? "Sync problem" : "Connected"}
          className={cn("size-2 rounded-full", error ? "bg-red-500" : "bg-stone-400")}
        />
      )}
      <button
        type="button"
        onClick={onShowShortcuts}
        title="Keyboard shortcuts"
        aria-label="Keyboard shortcuts"
        className="hide-on-touch flex items-center gap-1.5 rounded-md px-1.5 py-1 text-stone-500 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-stone-400"
      >
        <IconKeyboard size={17} stroke={2} />
        <Kbd>⌘/</Kbd>
      </button>
    </header>
  )
}

type Props = {
  /** Open the keyboard reference. */
  onShowShortcuts: () => void
  /** The Google account's state; absent on fixtures. */
  account?: {
    /** Whether Herb is signed in, or "unknown" until checked. */
    status: "unknown" | "signedIn" | "signedOut"
    /** Go to Google to sign in. */
    onSignIn: () => void
  }
  /** Why loading last failed, if it did. */
  error?: string
}
