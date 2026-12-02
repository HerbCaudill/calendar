import { createHash } from "node:crypto"

/** Derive the 256-bit cookie encryption key from the session secret. */
export function sessionKey(
  /** The server's session secret. */
  secret: string,
) {
  return createHash("sha256").update(secret).digest()
}
