import type { ShownEvent } from "@/data/selectDay"
import type { Attendee } from "@/data/types"
import { formatDay, formatTimeRange, toDayKey } from "@/lib/dates"
import { IconCheck, IconCircle, IconMapPin, IconUsers, IconVideo, IconX } from "@tabler/icons-react"
import { Dot } from "./Dot"
import { Kbd } from "./Kbd"

/** The selected event's details. */
export function EventDetail(
  /** Component props. */
  { event, onClose }: Props,
) {
  const details = event.event
  const day = toDayKey(event.start)
  const when = event.allDay
    ? `${formatDay(day, "long")} · All day`
    : `${formatDay(day, "long")} · ${formatTimeRange(event.start, event.end)}`

  return (
    <article
      aria-label={event.title}
      className="rounded-[10px] border border-stone-200 bg-white px-6 py-[22px] shadow-[0_1px_3px_rgb(28_25_23/0.05)]"
    >
      <div className="flex items-center gap-[7px] text-xs text-stone-500">
        <Dot color={event.color} size={8} />
        {event.source}
        <span className="flex-1" />
        <span className="hide-on-touch flex items-center gap-1">
          <Kbd>Esc</Kbd> close
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="rounded p-0.5 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-stone-400"
        >
          <IconX size={14} />
        </button>
      </div>
      <h2 className="mt-3 text-[21px] font-semibold">{event.title}</h2>
      <p className="mt-1 text-[13.5px] text-stone-500">{when}</p>

      <div className="mt-5 flex flex-col gap-3 text-[13px]">
        {details?.conferenceUrl && (
          <div className="flex items-center gap-2.5">
            <IconVideo size={16} className="text-stone-500" />
            <a
              href={details.conferenceUrl}
              target="_blank"
              rel="noreferrer"
              className="underline decoration-stone-300 underline-offset-2 hover:decoration-stone-500"
            >
              Join video call
            </a>
            <Kbd>⌘J</Kbd>
          </div>
        )}
        {details?.location && (
          <div className="flex items-center gap-2.5">
            <IconMapPin size={16} className="text-stone-500" />
            {details.location}
          </div>
        )}
        {details?.attendees && (
          <div className="flex items-start gap-2.5">
            <IconUsers size={16} className="text-stone-500" />
            <ul className="flex-1">
              {details.attendees.map(attendee => (
                <li key={attendee.name} className="mb-1.5 flex items-center gap-2">
                  {attendee.response === "accepted" ? (
                    <IconCheck size={13} className="text-stone-900" />
                  ) : (
                    <IconCircle size={13} className="text-stone-400" />
                  )}
                  <span className="flex-1">{attendee.name}</span>
                  <span className="text-xs text-stone-500">{responseLabel(attendee)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {details?.description && (
        <>
          <h3 className="mt-4 text-xs font-semibold text-stone-500">Notes</h3>
          <Notes text={details.description} />
        </>
      )}
    </article>
  )
}

/** Plain-text notes, with paragraphs and `- ` bullet lists. */
function Notes({ text }: { text: string }) {
  return (
    <div className="mt-1.5 text-[13px] leading-relaxed text-stone-700">
      {text.split(/\n{2,}/).map((block, i) => {
        const lines = block.split("\n")
        return lines.every(line => line.startsWith("- ")) ? (
          <ul key={i} className="mb-1.5 list-disc pl-[18px]">
            {lines.map(line => (
              <li key={line}>{line.slice(2)}</li>
            ))}
          </ul>
        ) : (
          <p key={i} className="mb-1.5 whitespace-pre-line">
            {block}
          </p>
        )
      })}
    </div>
  )
}

const responseLabel = (attendee: Attendee) =>
  attendee.organizer
    ? "Organizer"
    : {
        accepted: "Accepted",
        declined: "Declined",
        tentative: "Maybe",
        needsAction: "Awaiting reply",
      }[attendee.response]

type Props = {
  /** The event. */
  event: ShownEvent
  /** Close the pane. */
  onClose: () => void
}
