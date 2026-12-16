import type { Attendee, Rsvp } from "./types"

/** Detect an intentional reply so unrelated edits preserve the latest answer from Google. */
export function changedReply(
  /** Guests when the event opened. */
  before?: Attendee[],
  /** Edited guest list, if any. */
  after?: Attendee[],
): Rsvp | undefined {
  const response = after?.find(guest => guest.self && !guest.organizer)?.response
  if (!response || response === "needsAction") return
  if (response !== before?.find(guest => guest.self)?.response) return response
}
