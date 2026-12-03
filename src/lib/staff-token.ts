import { createHash, createHmac, timingSafeEqual } from "node:crypto"

// Dependency-free so proxy.ts can import it without pulling in Prisma.
export const STAFF_COOKIE = "staff_session"
export const STAFF_SESSION_TTL = 60 * 60 * 8 // 8h, in seconds

function secret() {
  const s = process.env.ADMIN_SESSION_SECRET
  if (!s || s.length < 32) throw new Error("ADMIN_SESSION_SECRET must be at least 32 characters")
  return s
}

const sign = (payload: string) => createHmac("sha256", secret()).update(payload).digest("base64url")
const digest = (s: string) => createHash("sha256").update(s).digest()

// Hash first so neither content nor length leaks through timing.
export function safeEqual(a: string, b: string) {
  return timingSafeEqual(digest(a), digest(b))
}

// Token = "<staffId>.<issuedAtMs>.<expiresAtMs>.<hmac>". Role is read from the DB on every
// request, so role changes and deactivation apply immediately.
export function createStaffToken(staffId: number, now = Date.now()) {
  const payload = `${staffId}.${now}.${now + STAFF_SESSION_TTL * 1000}`
  return `${payload}.${sign(payload)}`
}

export function parseStaffToken(token: string | undefined, now = Date.now()) {
  const parts = token?.split(".") ?? []
  if (parts.length !== 4) return null
  const [id, iat, exp, sig] = parts
  if (!safeEqual(sig, sign(`${id}.${iat}.${exp}`)) || Number(exp) <= now) return null
  return { staffId: Number(id), issuedAt: Number(iat) }
}

/** Signs a short-lived JSON value (e.g. OIDC state) for a cookie. */
export function sealValue(value: object, ttlSec: number, now = Date.now()) {
  const payload = Buffer.from(JSON.stringify({ v: value, exp: now + ttlSec * 1000 })).toString("base64url")
  return `${payload}.${sign(payload)}`
}

export function openValue<T>(sealed: string | undefined, now = Date.now()): T | null {
  const [payload, sig] = sealed?.split(".") ?? []
  if (!payload || !sig || !safeEqual(sig, sign(payload))) return null
  const { v, exp } = JSON.parse(Buffer.from(payload, "base64url").toString()) as { v: T; exp: number }
  return exp > now ? v : null
}
