import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto"

// AES-256-GCM with a key derived from ENCRYPTION_KEY. Used for TOTP secrets and backups.
// Rotating ENCRYPTION_KEY makes existing 2FA enrollments and backups unreadable: keep it in a password manager.
function key() {
  const k = process.env.ENCRYPTION_KEY
  if (!k || k.length < 32) throw new Error("ENCRYPTION_KEY must be set (32+ characters)")
  return createHash("sha256").update(k).digest()
}

/** iv(12) | tag(16) | ciphertext */
export function seal(plain: Buffer): Buffer {
  const iv = randomBytes(12)
  const c = createCipheriv("aes-256-gcm", key(), iv)
  const body = Buffer.concat([c.update(plain), c.final()])
  return Buffer.concat([iv, c.getAuthTag(), body])
}

export function open(sealed: Buffer): Buffer {
  if (sealed.length < 29) throw new Error("Ciphertext too short")
  const d = createDecipheriv("aes-256-gcm", key(), sealed.subarray(0, 12))
  d.setAuthTag(sealed.subarray(12, 28))
  return Buffer.concat([d.update(sealed.subarray(28)), d.final()]) // throws if tampered or wrong key
}

export const sealString = (s: string) => seal(Buffer.from(s, "utf8")).toString("base64")
export const openString = (s: string) => open(Buffer.from(s, "base64")).toString("utf8")
