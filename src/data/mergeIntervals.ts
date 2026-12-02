import type { Interval } from "./types"

/** Merge overlapping or touching spans into the times when anyone is busy. */
export function mergeIntervals(
  /** Spans in any order. */
  intervals: Interval[],
): Interval[] {
  const sorted = [...intervals].sort((a, b) => a.start.getTime() - b.start.getTime())
  return sorted.reduce<Interval[]>((merged, next) => {
    const last = merged.at(-1)
    if (last && next.start <= last.end) {
      if (next.end > last.end) merged[merged.length - 1] = { start: last.start, end: next.end }
      return merged
    }
    return [...merged, { start: next.start, end: next.end }]
  }, [])
}
