import { createHash, randomBytes } from "node:crypto"
import bcrypt from "bcryptjs"

export const BCRYPT_COST = 12
export const hashPassword = (pw: string) => bcrypt.hash(pw, BCRYPT_COST)

// Compared against when an account doesn't exist, so login timing is uniform.
export const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", BCRYPT_COST)

export const RESET_TOKEN_TTL_MS = 60 * 60 * 1000 // 1h

/** Returns the raw token (emailed) and its sha256 (stored). */
export function newResetToken() {
  const token = randomBytes(32).toString("base64url")
  return { token, tokenHash: hashResetToken(token) }
}
export const hashResetToken = (token: string) => createHash("sha256").update(token).digest("hex")
