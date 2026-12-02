/** Turn the tasks CLI's `snoozed` response into the calendar's snoozed tasks. */
export function toSnoozedTasks(
  /** The parsed CLI response. */
  response: CliResponse,
): SnoozedTaskJson[] {
  return response.result.items.flatMap(item => {
    if (item.kind !== "task") return []
    // Tasks in a project come back when their project does, and only move with it.
    const day = item.project?.hiddenUntil ?? item.hiddenUntil
    if (!day) return []
    return [
      {
        id: item.id,
        title: item.title,
        day,
        url: `https://tasks.herbcaudill.com/task/${item.id}`,
        movable: !item.project && !item.recurrence,
      },
    ]
  })
}

/** The parts of a `tasks snoozed` response the calendar reads. */
export type CliResponse = {
  /** The view's result. */
  result: {
    /** Tasks and projects, in snooze order. */
    items: {
      /** Task or project. */
      kind: string
      /** ID. */
      id: string
      /** Title. */
      title: string
      /** The day it comes back, as `YYYY-MM-DD`. */
      hiddenUntil?: string | null
      /** The task's project, if any. */
      project?: { id?: string; title?: string; hiddenUntil?: string | null } | null
      /** The repeat rule, if any. */
      recurrence?: unknown
    }[]
    /** Token for the next page, if any. */
    continuation?: string | null
  }
}

/** A snoozed task as the calendar's API returns it. */
export type SnoozedTaskJson = {
  /** Task ID. */
  id: string
  /** Title. */
  title: string
  /** The day it comes back. */
  day: string
  /** Where to open it. */
  url: string
  /** Whether it can be re-snoozed on its own. */
  movable: boolean
}
