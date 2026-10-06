import { headers } from "next/headers"
import { z } from "zod"
import { isAdmin } from "@/lib/admin-session"
import { prisma } from "@/lib/prisma"

// Never select `password`.
export const patientSelect = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
  dateOfBirth: true,
  phone: true,
  address: true,
  createdAt: true,
  updatedAt: true,
} as const

/** Returns a 401 response when the caller is not an admin, otherwise null. */
export async function requireAdmin() {
  return (await isAdmin()) ? null : Response.json({ error: "Unauthorized" }, { status: 401 })
}

export async function parseBody<T extends z.ZodType>(req: Request, schema: T) {
  const result = schema.safeParse(await req.json().catch(() => null))
  if (result.success) return { data: result.data as z.infer<T>, error: null }
  return { data: null, error: Response.json({ error: z.prettifyError(result.error) }, { status: 400 }) }
}

export function parseId(id: string) {
  const n = Number(id)
  return Number.isInteger(n) && n > 0 ? n : null
}

export async function clientIp() {
  return (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown"
}

// ponytail: in-memory, per server instance. On multi-instance/serverless, swap for Redis/Upstash.
const hits = new Map<string, { count: number; reset: number }>()
export function rateLimit(key: string, limit = 5, windowMs = 15 * 60_000, now = Date.now()) {
  if (hits.size > 10_000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k)
  const h = hits.get(key)
  if (!h || h.reset < now) {
    hits.set(key, { count: 1, reset: now + windowMs })
    return true
  }
  return ++h.count <= limit
}

export function tooManyRequests() {
  return Response.json({ error: "Too many attempts. Try again in 15 minutes." }, { status: 429 })
}

// Audit failures must never break the request they describe.
export async function audit(actor: string, action: string, entity: string, entityId?: number | null) {
  try {
    await prisma.auditLog.create({ data: { actor, action, entity, entityId, ip: await clientIp() } })
  } catch (e) {
    console.error("[audit] failed to write", e)
  }
}
