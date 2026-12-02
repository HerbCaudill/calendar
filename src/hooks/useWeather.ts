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
  const [weather, setWeather] = useState<Weather>(new Map())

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
        .then(w => current && setWeather(w))
        // Weather is decoration: keep what we have and try again next hour.
        .catch(() => {})
    load()
    const timer = setInterval(load, 3_600_000)
    return () => {
      current = false
      clearInterval(timer)
    }
  }, [enabled, position])

  return { position, weather: enabled ? weather : EMPTY }
}

const EMPTY: Weather = new Map()
