import type { IncomingMessage } from "node:http"

/** Read a request's body as text. */
export function readBody(
  /** The request. */
  req: IncomingMessage,
) {
  return new Promise<string>((resolve, reject) => {
    let body = ""
    req.on("data", chunk => (body += chunk))
    req.on("end", () => resolve(body))
    req.on("error", reject)
  })
}
