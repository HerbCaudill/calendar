/** Tailwind swatches with hues across and shades from light to dark down the grid. */
export const calendarPalette = makePalette()

/** Arrange the Tailwind colors as rows of equal shade. */
function makePalette() {
  // The Tailwind theme colors converted from OKLCH to sRGB hex for Google Calendar.
  const hues = {
    Red: ["#ff6467", "#fb2c36", "#e7000b", "#c10007", "#9f0712", "#82181a"],
    Orange: ["#ff8904", "#ff6900", "#f54a00", "#ca3500", "#9f2d00", "#7e2a0c"],
    Amber: ["#ffb900", "#fe9a00", "#e17100", "#bb4d00", "#973c00", "#7b3306"],
    Yellow: ["#fdc700", "#f0b100", "#d08700", "#a65f00", "#894b00", "#733e0a"],
    Lime: ["#9ae600", "#7ccf00", "#5ea500", "#497d00", "#3c6300", "#35530e"],
    Green: ["#05df72", "#00c950", "#00a63e", "#008236", "#016630", "#0d542b"],
    Emerald: ["#00d492", "#00bc7d", "#009966", "#007a55", "#006045", "#004f3b"],
    Teal: ["#00d5be", "#00bba7", "#009689", "#00786f", "#005f5a", "#0b4f4a"],
    Cyan: ["#00d3f3", "#00b8db", "#0092b8", "#007595", "#005f78", "#104e64"],
    Sky: ["#00bcff", "#00a6f4", "#0084d1", "#0069a8", "#00598a", "#024a70"],
    Blue: ["#50a2ff", "#2b7fff", "#155dfc", "#1447e6", "#193cb8", "#1c398e"],
    Indigo: ["#7c86ff", "#615fff", "#4f39f6", "#432dd7", "#372aac", "#312c85"],
    Violet: ["#a684ff", "#8e51ff", "#7f22fe", "#7008e7", "#5d0ec0", "#4d179a"],
    Purple: ["#c27aff", "#ad46ff", "#9810fa", "#8200db", "#6e11b0", "#59168b"],
    Fuchsia: ["#ed6aff", "#e12afb", "#c800de", "#a800b7", "#8a0194", "#721378"],
    Pink: ["#fb64b6", "#f6339a", "#e60076", "#c6005c", "#a3004c", "#861043"],
    Rose: ["#ff637e", "#ff2056", "#ec003f", "#c70036", "#a50036", "#8b0836"],
    Slate: ["#90a1b9", "#62748e", "#45556c", "#314158", "#1d293d", "#0f172b"],
  }

  const shades = [400, 500, 600, 700, 800, 900]

  return shades.map((shade, row) =>
    Object.entries(hues).map(([hue, colors]) => ({
      color: colors[row],
      label: `${hue} ${shade}`,
    })),
  )
}
