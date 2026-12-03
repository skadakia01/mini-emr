import { headers } from "next/headers"
import { z } from "zod"
import { can, getCurrentStaff, type CurrentStaff, type Permission } from "@/lib/staff-session"
import { appendAudit } from "@/lib/audit-chain"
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

type StaffCheck = { staff: CurrentStaff; denied: null } | { staff: null; denied: Response }

/** 401 when signed out, 403 when the role lacks the permission. */
export async function requireStaff(permission: Permission): Promise<StaffCheck> {
  const staff = await getCurrentStaff()
  if (!staff) return { staff: null, denied: Response.json({ error: "Unauthorized" }, { status: 401 }) }
  if (staff.mustEnroll2fa) return { staff: null, denied: Response.json({ error: "Set up two-factor authentication first", code: "2FA_REQUIRED" }, { status: 403 }) }
  if (!can(staff.role, permission)) return { staff: null, denied: Response.json({ error: "Forbidden" }, { status: 403 }) }
  return { staff, denied: null }
}

export const actorOf = (staff: { id: number }) => `staff:${staff.id}`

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

/**
 * Fixed-window rate limit shared by every server instance: Upstash Redis when configured
 * (UPSTASH_REDIS_REST_URL/TOKEN), otherwise a Postgres table. One atomic statement per call.
 * Fails open if the store is unreachable: logins then fall back to account lockout (lib/lockout.ts).
 */
export async function rateLimit(key: string, limit = 5, windowMs = 15 * 60_000, now = Date.now()): Promise<boolean> {
  try {
    const url = process.env.UPSTASH_REDIS_REST_URL
    if (url) {
      const res = await fetch(`${url}/pipeline`, {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.UPSTASH_REDIS_REST_TOKEN}` },
        body: JSON.stringify([["INCR", `rl:${key}`], ["PEXPIRE", `rl:${key}`, String(windowMs), "NX"]]),
      })
      const [incr] = (await res.json()) as [{ result: number }]
      return incr.result <= limit
    }
    const reset = new Date(now + windowMs)
    const rows = await prisma.$queryRaw<{ count: number }[]>`
      INSERT INTO "RateLimit" ("key", "count", "resetAt") VALUES (${key}, 1, ${reset})
      ON CONFLICT ("key") DO UPDATE SET
        "count"   = CASE WHEN "RateLimit"."resetAt" < ${new Date(now)} THEN 1 ELSE "RateLimit"."count" + 1 END,
        "resetAt" = CASE WHEN "RateLimit"."resetAt" < ${new Date(now)} THEN ${reset} ELSE "RateLimit"."resetAt" END
      RETURNING "count"`
    return rows[0].count <= limit
  } catch (e) {
    console.error("[rate-limit] store unavailable, allowing request", (e as Error).message)
    return true
  }
}

export function tooManyRequests() {
  return Response.json({ error: "Too many attempts. Try again in 15 minutes." }, { status: 429 })
}

// Audit failures must never break the request they describe.
export async function audit(actor: string, action: string, entity: string, entityId?: number | null, details?: Record<string, unknown>) {
  try {
    const h = await headers()
    await appendAudit({
      actor, action, entity, entityId: entityId ?? null,
      ip: h.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown",
      userAgent: h.get("user-agent")?.slice(0, 300) ?? null,
      details: details ?? null,
    })
  } catch (e) {
    console.error("[audit] failed to write", e)
  }
}

/** POST handler body for records that belong to a patient (allergies, notes, problems, vitals, labs). */
export async function createForPatient<S extends z.ZodType>(
  request: Request,
  params: Promise<{ id: string }>,
  permission: Permission,
  schema: S,
  entity: string,
  create: (data: z.infer<S>, patientId: number, staff: CurrentStaff) => Promise<{ id: number }>,
) {
  const { staff, denied } = await requireStaff(permission)
  if (denied) return denied
  const patientId = parseId((await params).id)
  if (!patientId) return Response.json({ error: "Patient not found" }, { status: 404 })
  const { data, error } = await parseBody(request, schema)
  if (error) return error

  try {
    const row = await create(data, patientId, staff)
    await audit(actorOf(staff), "CREATE", entity, row.id)
    return Response.json({ data: row }, { status: 201 })
  } catch (e) {
    if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status })
    if ((e as { code?: string })?.code === "P2003") return Response.json({ error: "Patient not found" }, { status: 404 })
    throw e
  }
}

/** Throw from a createForPatient callback to answer with a specific status and message. */
export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}
