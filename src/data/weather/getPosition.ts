import { BARCELONA } from "./constants"
import type { Position } from "./types"

/** Get the device's location, or Barcelona when it's unavailable or refused. */
export function getPosition(): Promise<Position> {
  return new Promise(resolve => {
    if (!navigator.geolocation) return resolve(BARCELONA)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ latitude: coords.latitude, longitude: coords.longitude }),
      () => resolve(BARCELONA),
      { timeout: 10_000, maximumAge: 3_600_000 },
    )
  })
}
