/** A calendar's color dot. */
export function Dot(
  /** Component props. */
  { color, size = 6, outlined }: Props,
) {
  return (
    <span
      className="inline-block flex-none rounded-full"
      style={{
        background: outlined ? "white" : color,
        border: outlined ? `1px solid ${color}` : undefined,
        width: size,
        height: size,
      }}
    />
  )
}

type Props = {
  /** Calendar or group color. */
  color: string
  /** Draw an open circle for an unconfirmed event. */
  outlined?: boolean
  /** Diameter in pixels. */
  size?: number
}
