import type { IncomingMessage, ServerResponse } from "node:http"
import { readBody } from "./readBody.ts"
import { sendJson } from "./sendJson.ts"
import { toSnoozedTasks, type CliResponse, type SnoozedTaskJson } from "./toSnoozedTasks.ts"

/**
 * Serve snoozed tasks to the browser through the `tasks` CLI, which only talks over a local
 * socket. GET /api/tasks/snoozed lists them; POST /api/tasks/snooze re-snoozes one.
 */
export function createTasksHandler(
  /** Runs the CLI; replaceable in tests. */
  run: (args: string[], input?: unknown) => Promise<{ exitCode: number; output: unknown }>,
) {
  return async (req: IncomingMessage, res: ServerResponse) => {
    const url = new URL(req.url ?? "/", "http://localhost")
    if (req.method === "GET" && url.pathname === "/api/tasks/snoozed") {
      const tasks: SnoozedTaskJson[] = []
      let continuation: string | null | undefined
      do {
        const { output } = await run(
          continuation ? ["snoozed", "--input", "-"] : ["snoozed"],
          continuation ? { continuation } : undefined,
        )
        const response = output as CliResponse
        tasks.push(...toSnoozedTasks(response))
        continuation = response.result.continuation
      } while (continuation)
      return sendJson(res, 200, tasks)
    }
    if (req.method === "POST" && url.pathname === "/api/tasks/snooze") {
      const { requestId, taskId, day, previousDay } = JSON.parse(await readBody(req))
      const { exitCode, output } = await run(
        ["hide-until", "--request-id", requestId, "--input", "-"],
        {
          taskId,
          date: day,
          // A conflict, rather than an overwrite, if the task moved since the calendar loaded it.
          expected: [{ kind: "task", id: taskId, values: { hiddenUntil: previousDay } }],
        },
      )
      return sendJson(res, exitCode === 0 ? 200 : exitCode === 3 ? 409 : 502, output)
    }
    return sendJson(res, 404, { error: "Not found" })
  }
}
