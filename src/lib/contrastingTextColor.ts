/** Choose black or white text, whichever has higher contrast on the given sRGB color. */
export function contrastingTextColor(
  /** Opaque background color in hex. */
  color: string,
) {
  const hex = color.length === 4 ? color.replace(/[\da-f]/gi, "$&$&") : color
  const [red, green, blue] = [1, 3, 5].map(offset => {
    const channel = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue
  return luminance > TEXT_COLOR_CROSSOVER ? "#000" : "#fff"
}

/** Relative luminance where white and black text have equal contrast. */
const TEXT_COLOR_CROSSOVER = Math.sqrt(0.05 * 1.05) - 0.05
