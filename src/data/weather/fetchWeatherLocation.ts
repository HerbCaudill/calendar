import type { Position } from "./types"

/** Look up a locality for a position granted by the browser's geolocation API. */
export async function fetchWeatherLocation(
  /** Coordinates used to fetch the forecast. */
  { latitude, longitude }: Position,
  /** Cancels the lookup when the view changes. */
  signal: AbortSignal,
) {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
  })
  const response = await fetch(
    `https://api.bigdatacloud.net/data/reverse-geocode-client?${params}`,
    { signal },
  )
  if (!response.ok) return undefined
  const { locality, city, principalSubdivision } = (await response.json()) as Record<
    string,
    unknown
  >
  return [locality, city, principalSubdivision]
    .find((name): name is string => typeof name === "string" && name.trim() !== "")
    ?.trim()
}
