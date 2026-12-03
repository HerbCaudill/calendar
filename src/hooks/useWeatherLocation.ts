import { BARCELONA } from "@/data/weather/constants"
import { fetchWeatherLocation } from "@/data/weather/fetchWeatherLocation"
import type { Position } from "@/data/weather/types"
import { useEffect, useState } from "react"

/** Resolve the name of the location used for the displayed forecast. */
export function useWeatherLocation(
  /** Forecast position, when the forecast is expanded. */
  position: Position | undefined,
) {
  const [resolved, setResolved] = useState<{ position: Position; name: string }>()
  useEffect(() => {
    if (!position || position === BARCELONA || resolved?.position === position) return
    const controller = new AbortController()
    fetchWeatherLocation(position, controller.signal)
      .catch(() => undefined)
      .then(name => {
        if (controller.signal.aborted) return
        const { latitude, longitude } = position
        setResolved({
          position,
          name: name ?? `${latitude.toFixed(2)}°, ${longitude.toFixed(2)}°`,
        })
      })
    return () => controller.abort()
  }, [position, resolved])

  if (position === BARCELONA) return "Barcelona"
  return resolved?.position === position ? resolved?.name : undefined
}
