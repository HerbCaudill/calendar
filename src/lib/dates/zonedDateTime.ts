import { Temporal } from "temporal-polyfill"

/** Get the wall date and time at a moment in the given IANA zone. */
export function zonedDateTime(
  /** The moment to represent. */
  date: Date,
  /** The zone whose wall time to use. */
  zone: string,
) {
  return Temporal.Instant.fromEpochMilliseconds(date.getTime()).toZonedDateTimeISO(zone)
}
