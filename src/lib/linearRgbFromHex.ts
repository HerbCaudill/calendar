/** Decode an opaque sRGB hex color into three linear RGB channels. */
export function linearRgbFromHex(
  /** Color in three- or six-digit hex notation. */
  color: string,
) {
  const hex = color.length === 4 ? color.replace(/[\da-f]/gi, "$&$&") : color
  return [1, 3, 5].map(offset => {
    const channel = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
}
