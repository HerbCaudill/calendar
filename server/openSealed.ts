import { createDecipheriv } from "node:crypto"
import { sessionKey } from "./sessionKey.js"

/** Read a sealed value; undefined if it was sealed with another secret or changed. */
export function openSealed<T = unknown>(
  /** The sealed value from the cookie. */
  sealed: string,
  /** The server's session secret. */
  secret: string,
): T | undefined {
  try {
    const bytes = Buffer.from(sealed, "base64url")
    const decipher = createDecipheriv("aes-256-gcm", sessionKey(secret), bytes.subarray(0, 12))
    decipher.setAuthTag(bytes.subarray(-16))
    const plain = Buffer.concat([decipher.update(bytes.subarray(12, -16)), decipher.final()])
    return JSON.parse(plain.toString("utf8")) as T
  } catch {
    return undefined
  }
}
