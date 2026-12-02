import type { IncomingMessage, ServerResponse } from "node:http"
import { homedir } from "node:os"
import { join } from "node:path"
import type { Connect, Plugin } from "vite"
import { createGoogleAuthHandler } from "./createGoogleAuthHandler.ts"
import { createTasksHandler } from "./createTasksHandler.ts"
import { runTasksCli } from "./runTasksCli.ts"
import { sendJson } from "./sendJson.ts"

/** Serve the calendar's small local API from the Vite server, so `pnpm dev` runs everything. */
export function apiPlugin(
  /** Environment variables, from Vite's loadEnv. */
  env: Record<string, string>,
): Plugin {
  const tasks = createTasksHandler(runTasksCli)
  const google =
    env.VITE_GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
      ? createGoogleAuthHandler({
          clientId: env.VITE_GOOGLE_CLIENT_ID,
          clientSecret: env.GOOGLE_CLIENT_SECRET,
          tokenFile: join(homedir(), ".local", "state", "calendar", "google-token.json"),
        })
      : undefined

  const middleware: Connect.NextHandleFunction = (req, res, next) => {
    const path = req.url ?? ""
    const handler = path.startsWith("/api/tasks/")
      ? tasks
      : path.startsWith("/api/google/")
        ? (google ?? notConfigured)
        : undefined
    if (!handler) return next()
    handler(req, res).catch(error => sendJson(res, 500, { error: String(error?.message ?? error) }))
  }

  return {
    name: "calendar-api",
    configureServer: server => void server.middlewares.use(middleware),
    configurePreviewServer: server => void server.middlewares.use(middleware),
  }
}

const notConfigured = async (_req: IncomingMessage, res: ServerResponse) =>
  sendJson(res, 503, { error: "Set GOOGLE_CLIENT_SECRET in .env.local to sign in to Google" })
