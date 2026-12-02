import { createCipheriv, randomBytes } from "node:crypto"
import { sessionKey } from "./sessionKey.js"

/** Encrypt and sign a value for a cookie with AES-256-GCM, so the browser can hold it but not read or change it. */
export function seal(
  /** Any JSON value. */
  value: unknown,
  /** The server's session secret. */
  secret: string,
) {
  const iv = randomBytes(12)
  const cipher = createCipheriv("aes-256-gcm", sessionKey(secret), iv)
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()])
  return Buffer.concat([iv, encrypted, cipher.getAuthTag()]).toString("base64url")
}
