import { contrastingTextColor } from "./contrastingTextColor"

/** Equally spaced hues, arranged in regular lightness steps from bright to dark. */
export const calendarPalette = makePalette()

/** Limit each hue to lightness levels that can carry white event text. */
function makePalette() {
  const hues = [
    "Red",
    "Orange",
    "Yellow-green",
    "Lime",
    "Green",
    "Teal",
    "Blue",
    "Indigo",
    "Violet",
    "Magenta",
  ]
  const shades = 8
  const columns = hues.map((name, column) => {
    const hue = (360 * column) / hues.length
    let brightest = 100
    while (contrastingTextColor(hexAt(hue, brightest / 100)) !== "#fff") brightest--
    return { name, hue, brightest: brightest / 100 }
  })

  return Array.from({ length: shades }, (_, row) =>
    columns.map(({ name, hue, brightest }) => {
      const color = hexAt(hue, brightest * (1 - (0.4 * row) / (shades - 1)))
      return { color, label: `${name} ${color}` }
    }),
  )
}

/** Convert one HSL color to the hex format accepted by Google Calendar. */
function hexAt(
  /** Hue angle in degrees. */
  hue: number,
  /** Lightness as a fraction. */
  lightness: number,
) {
  const chroma = (1 - Math.abs(2 * lightness - 1)) * 0.78
  const secondary = chroma * (1 - Math.abs(((hue / 60) % 2) - 1))
  const channels = [
    [chroma, secondary, 0],
    [secondary, chroma, 0],
    [0, chroma, secondary],
    [0, secondary, chroma],
    [secondary, 0, chroma],
    [chroma, 0, secondary],
  ][Math.floor(hue / 60)]
  const offset = lightness - chroma / 2
  return (
    "#" +
    channels
      .map(channel =>
        Math.round(255 * (channel + offset))
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  )
}
