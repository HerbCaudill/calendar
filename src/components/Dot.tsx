/** A calendar's color dot. */
export function Dot(
  /** Component props. */
  { color, size = 6 }: Props,
) {
  return (
    <span
      className="inline-block flex-none rounded-full"
      style={{ background: color, width: size, height: size }}
    />
  )
}

type Props = {
  /** Calendar or group color. */
  color: string
  /** Diameter in pixels. */
  size?: number
}
