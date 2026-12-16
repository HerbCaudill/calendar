import type { Attendee, Rsvp } from "./types"

/** Change only the invitee's answer on this calendar copy. */
export function withReply(
  /** Guests on the invitation. */
  attendees: Attendee[] = [],
  /** Selected reply. */
  response: Rsvp,
) {
  return attendees.map(guest => (guest.self && !guest.organizer ? { ...guest, response } : guest))
}
