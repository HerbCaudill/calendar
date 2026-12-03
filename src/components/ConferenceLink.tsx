import { PERSONAL_ZOOM_URL } from "@/data/constants"
import { IconVideo } from "@tabler/icons-react"

/** Open the event's video call in a new tab. */
export function ConferenceLink(
  /** Component props. */
  { url }: Props,
) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-2.5 rounded text-[13px] underline decoration-stone-300 underline-offset-2 hover:decoration-stone-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-400"
    >
      <IconVideo aria-hidden size={16} className="shrink-0 text-stone-500" />
      {url === PERSONAL_ZOOM_URL ? "Join Zoom meeting" : "Join video call"}
    </a>
  )
}

type Props = {
  /** Video call join link. */
  url: string
}
