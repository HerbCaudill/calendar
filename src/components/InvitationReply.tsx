import type { Attendee, Rsvp } from "@/data/types"
import { cn } from "@/lib/utils"
import { IconCheck, IconQuestionMark, IconX } from "@tabler/icons-react"

/** Offer a reply only to an invited guest, never the organizer. */
export function InvitationReply(
  /** Component props. */
  { attendees, onReply }: Props,
) {
  const self = attendees?.find(guest => guest.self && !guest.organizer)
  if (!self) return null

  return (
    <div role="group" aria-label="Reply" className="grid max-w-[340px] grid-cols-3 gap-1.5">
      {replies.map(([response, label, Icon]) => {
        const selected = self.response === response
        return (
          <button
            key={response}
            type="button"
            aria-pressed={selected}
            onClick={() => !selected && onReply(response)}
            className={cn(
              "flex min-h-9 items-center justify-center gap-1 rounded-lg border text-[13px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-500",
              selected
                ? "border-stone-900 bg-stone-900 text-white"
                : "border-stone-300 bg-white text-stone-800 hover:bg-stone-100",
            )}
          >
            <Icon size={16} aria-hidden />
            {label}
          </button>
        )
      })}
    </div>
  )
}

const replies = [
  ["accepted", "Accept", IconCheck],
  ["tentative", "Maybe", IconQuestionMark],
  ["declined", "Decline", IconX],
] as const

type Props = {
  /** Guest list, including the calendar owner's current response. */
  attendees?: Attendee[]
  /** Apply the selected reply. */
  onReply: (response: Rsvp) => void
}
