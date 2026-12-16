import type { RecurrenceScope } from "@/data/types"
import { useState, type FormEvent } from "react"
import { buttonStyles } from "./buttonStyles"
import { Modal } from "./Modal"

/** Confirm a change or deletion, choosing which occurrences of a recurring event it covers. */
export function ScopeDialog(
  /** Component props. */
  {
    action,
    eventTitle,
    recurring,
    allowThis = true,
    allowFollowing = true,
    onConfirm,
    onClose,
  }: Props,
) {
  const [scope, setScope] = useState<RecurrenceScope>(
    allowThis ? "this" : allowFollowing ? "following" : "all",
  )
  const submit = (event: FormEvent) => {
    event.preventDefault()
    onConfirm(recurring ? scope : "this")
  }
  const title =
    action === "delete"
      ? recurring
        ? "Delete recurring event"
        : `Delete “${eventTitle}”?`
      : action === "reply"
        ? "Reply to recurring invitation"
        : "Change recurring event"
  return (
    <Modal title={title} onClose={onClose} className="w-[340px]">
      <form onSubmit={submit} className="flex flex-col gap-4">
        {recurring && (
          <fieldset className="flex flex-col gap-1.5 text-[13px]">
            <legend className="sr-only">Which events</legend>
            {options
              .filter(
                ([value]) =>
                  (value !== "this" || allowThis) && (value !== "following" || allowFollowing),
              )
              .map(([value, label]) => (
                <label key={value} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="scope"
                    checked={scope === value}
                    onChange={() => setScope(value)}
                    className="accent-stone-900"
                  />
                  {label}
                </label>
              ))}
          </fieldset>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={buttonStyles.quiet}>
            Cancel
          </button>
          <button autoFocus type="submit" className={buttonStyles.primary}>
            {action === "delete" ? "Delete" : action === "reply" ? "Send reply" : "Save"}
          </button>
        </div>
      </form>
    </Modal>
  )
}

const options: [RecurrenceScope, string][] = [
  ["this", "This event"],
  ["following", "This and following events"],
  ["all", "All events"],
]

type Props = {
  /** What's being confirmed. */
  action: "change" | "reply" | "delete"
  /** The event's title. */
  eventTitle: string
  /** Whether to offer the recurring choices. */
  recurring: boolean
  /** Whether the change can apply to one occurrence. */
  allowThis?: boolean
  /** Whether a series split is available for this change. */
  allowFollowing?: boolean
  /** Called with the chosen scope. */
  onConfirm: (scope: RecurrenceScope) => void
  /** Called on cancel. */
  onClose: () => void
}
