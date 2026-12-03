import { fetchWeather } from "@/data/weather/fetchWeather"
import { BARCELONA } from "@/data/weather/constants"
import { getPosition } from "@/data/weather/getPosition"
import type { Position, Weather } from "@/data/weather/types"
import { useEffect, useState } from "react"

/** Get the position for daylight, and hourly weather while the weather layer is on, refreshed hourly. */
export function useWeather(
  /** Whether to fetch weather. */
  enabled: boolean,
) {
  const [position, setPosition] = useState<Position>(BARCELONA)
  const [forecast, setForecast] = useState<{ weather: Weather; position: Position }>()

  useEffect(() => {
    let current = true
    getPosition().then(p => current && setPosition(p))
    return () => void (current = false)
  }, [])

  useEffect(() => {
    if (!enabled) return
    let current = true
    const load = () =>
      fetchWeather(position)
        .then(weather => current && setForecast({ weather, position }))
        // Weather is decoration: keep what we have and try again next hour.
        .catch(() => {})
    load()
    const timer = setInterval(load, 3_600_000)
    return () => {
      current = false
      clearInterval(timer)
    }
  }, [enabled, position])

  return {
    position,
    weather: (enabled && forecast?.weather) || EMPTY,
    weatherPosition: enabled ? forecast?.position : undefined,
  }
}

const EMPTY: Weather = new Map()
