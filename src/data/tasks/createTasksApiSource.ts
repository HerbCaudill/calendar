import type { DayKey } from "@/lib/dates"
import type { SnoozedTask, TaskSource } from "../types"

/** Read and re-snooze tasks through the local API, which talks to the tasks app's CLI. */
export function createTasksApiSource(): TaskSource {
  let cached: { at: number; tasks: Promise<SnoozedTask[]> } | null = null

  // One request serves every week the views ask for, refreshed after half a minute.
  const all = () => {
    if (!cached || Date.now() - cached.at > 30_000)
      cached = {
        at: Date.now(),
        tasks: fetch("/api/tasks/snoozed").then(async response => {
          if (!response.ok) throw new Error(`Tasks: ${(await response.json()).error}`)
          return (await response.json()) as SnoozedTask[]
        }),
      }
    return cached.tasks
  }

  return {
    async listSnoozedTasks(start: DayKey, end: DayKey) {
      try {
        return (await all()).filter(task => task.day >= start && task.day <= end)
      } catch (error) {
        // Tasks are a layer on the calendar; when they can't load, the calendar still should.
        console.warn(error)
        cached = null
        return []
      }
    },

    async snoozeTask(task, day) {
      const response = await fetch("/api/tasks/snooze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestId: crypto.randomUUID(),
          taskId: task.id,
          day,
          previousDay: task.day,
        }),
      })
      cached = null
      if (response.status === 409)
        throw new Error(`“${task.title}” changed in the tasks app; reload to see it`)
      if (!response.ok) throw new Error(`Couldn't snooze “${task.title}”`)
    },
  }
}
