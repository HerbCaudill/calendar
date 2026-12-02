import { spawn } from "node:child_process"

/** Run the managed `tasks` CLI with optional JSON on stdin, and parse its one-line JSON reply. */
export function runTasksCli(
  /** Arguments, such as `["snoozed"]`. */
  args: string[],
  /** A request body for `--input -`. */
  input?: unknown,
): Promise<{ exitCode: number; output: unknown }> {
  return new Promise((resolve, reject) => {
    const windows = process.platform === "win32"
    // On Windows the CLI is a .cmd shim, which only a shell can start.
    const child = spawn(windows ? "tasks.cmd" : "tasks", args, { shell: windows })
    let stdout = ""
    let stderr = ""
    const timer = setTimeout(() => child.kill(), 90_000)
    child.stdout.on("data", chunk => (stdout += chunk))
    child.stderr.on("data", chunk => (stderr += chunk))
    child.on("error", reject)
    child.on("close", exitCode => {
      clearTimeout(timer)
      try {
        resolve({ exitCode: exitCode ?? 1, output: JSON.parse(stdout) })
      } catch {
        reject(new Error(`tasks ${args[0]} failed: ${stderr.trim() || stdout.trim() || exitCode}`))
      }
    })
    if (input !== undefined) child.stdin.end(JSON.stringify(input))
    else child.stdin.end()
  })
}
