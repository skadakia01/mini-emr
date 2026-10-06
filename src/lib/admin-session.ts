import { createHash, createHmac, timingSafeEqual } from "node:crypto"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"

export const ADMIN_COOKIE = "admin_session"
export const ADMIN_SESSION_TTL = 60 * 60 * 8 // 8h, in seconds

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

// Token = "<expiryMs>.<hmac>". Stateless, so logout only clears the cookie.
// ponytail: no server-side revocation; add a sessions table if you need "log out everywhere".
export function createAdminToken(now = Date.now()) {
  const exp = String(now + ADMIN_SESSION_TTL * 1000)
  return `${exp}.${sign(exp)}`
}

export function verifyAdminToken(token: string | undefined, now = Date.now()) {
  if (!token) return false
  const [exp, sig] = token.split(".")
  return !!exp && !!sig && safeEqual(sig, sign(exp)) && Number(exp) > now
}

export async function isAdmin() {
  return verifyAdminToken((await cookies()).get(ADMIN_COOKIE)?.value)
}

/** For server components: bounce to login unless this request carries a valid admin session. */
export async function requireAdminPage() {
  if (!(await isAdmin())) redirect("/admin/login")
}
