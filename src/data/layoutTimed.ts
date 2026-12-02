/** Place timed items side by side where they overlap, as in a day column. */
export function layoutTimed<T extends Timed>(
  /** Items in any order. */
  items: T[],
): Placed<T>[] {
  const sorted = [...items].sort(
    (a, b) => a.start.getTime() - b.start.getTime() || b.end.getTime() - a.end.getTime(),
  )
  const placed: Placed<T>[] = []
  let cluster: Placed<T>[] = []
  let columnEnds: Date[] = []
  let clusterEnd = 0

  const closeCluster = () => {
    for (const p of cluster) p.columns = columnEnds.length
    cluster = []
    columnEnds = []
  }

  for (const item of sorted) {
    if (cluster.length && item.start.getTime() >= clusterEnd) closeCluster()
    const free = columnEnds.findIndex(end => end <= item.start)
    const column = free === -1 ? columnEnds.length : free
    columnEnds[column] = item.end
    const p = { item, column, columns: 1 }
    cluster.push(p)
    placed.push(p)
    clusterEnd = Math.max(clusterEnd, item.end.getTime())
  }
  closeCluster()
  return placed
}

/** Something with a start and end. */
type Timed = {
  /** Start. */
  start: Date
  /** Exclusive end. */
  end: Date
}

/** An item with its column in its overlapping cluster. */
export type Placed<T> = {
  /** The item. */
  item: T
  /** Zero-based column. */
  column: number
  /** Number of columns in the item's cluster. */
  columns: number
}
