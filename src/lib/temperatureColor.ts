/** Color a temperature on a fixed scale, so a cold day always looks cold. */
export function temperatureColor(
  /** °C. */
  temperature: number,
) {
  const i = Math.max(0, STOPS.findIndex(([value]) => value > temperature) - 1)
  const [v0, c0] = STOPS[i]
  const [v1, c1] = STOPS[Math.min(i + 1, STOPS.length - 1)]
  const f = v1 === v0 ? 0 : Math.max(0, Math.min(1, (temperature - v0) / (v1 - v0)))
  const a = rgb(c0)
  const b = rgb(c1)
  return `rgb(${a.map((x, k) => Math.round(x + (b[k] - x) * f)).join(",")})`
}

const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))

const STOPS: [number, string][] = [
  [-10, "#2f4fb0"],
  [0, "#3b6fd8"],
  [6, "#5b9be0"],
  [10, "#8cc9d8"],
  [13, "#b9dfa0"],
  [16, "#f3d36b"],
  [22, "#f39a4c"],
  [30, "#e5484d"],
  [40, "#9f1d35"],
]
