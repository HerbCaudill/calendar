import type { ServerResponse } from "node:http"

/** Send a JSON response. */
export function sendJson(
  /** The response. */
  res: ServerResponse,
  /** HTTP status. */
  status: number,
  /** Body to serialize. */
  body: unknown,
) {
  res.statusCode = status
  res.setHeader("Content-Type", "application/json")
  res.end(JSON.stringify(body))
}
