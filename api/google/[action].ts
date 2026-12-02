import type { IncomingMessage, ServerResponse } from "node:http"
import { createGoogleAuthHandler } from "../../server/createGoogleAuthHandler.js"

/** Serve /api/google/* on Vercel with the same handler pnpm dev uses. */
export default function handler(
  /** The request. */
  req: IncomingMessage,
  /** The response. */
  res: ServerResponse,
) {
  return handle(req, res)
}

const handle = createGoogleAuthHandler({
  clientId: process.env.VITE_GOOGLE_CLIENT_ID!,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
  sessionSecret: process.env.SESSION_SECRET!,
})
