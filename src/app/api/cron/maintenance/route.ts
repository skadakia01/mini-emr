import { subDays, subHours } from "date-fns"
import { prisma } from "@/lib/prisma"
import { safeEqual } from "@/lib/staff-token"
import { appendAudit } from "@/lib/audit-chain"
import { RETENTION } from "@/lib/retention"
import { log } from "@/lib/observability"

export const dynamic = "force-dynamic"

// Daily housekeeping under the retention policy in lib/retention.ts. Clinical and billing records and
// the audit log are never touched.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || !safeEqual(request.headers.get("authorization") ?? "", `Bearer ${secret}`)) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const now = new Date()
  const [rateLimits, signals, resetTokens, proxies, tasks] = await Promise.all([
    prisma.rateLimit.deleteMany({ where: { resetAt: { lt: now } } }),
    prisma.telehealthSignal.deleteMany({ where: { createdAt: { lt: subHours(now, RETENTION.telehealthSignalsHours) } } }),
    prisma.passwordResetToken.deleteMany({ where: { createdAt: { lt: subDays(now, RETENTION.passwordResetTokensDays) } } }),
    prisma.patientProxy.deleteMany({ where: { revokedAt: { lt: subDays(now, RETENTION.revokedProxyLinksDays) } } }),
    prisma.task.deleteMany({ where: { status: "DONE", completedAt: { lt: subDays(now, RETENTION.completedTasksDays) } } }),
  ])
  const counts = { rateLimits: rateLimits.count, telehealthSignals: signals.count, passwordResetTokens: resetTokens.count, revokedProxyLinks: proxies.count, completedTasks: tasks.count }
  await appendAudit({ actor: "system", action: "RETENTION_SWEEP", entity: "System", entityId: null, ip: null, userAgent: "cron", details: counts })
  log("info", "retention_sweep", counts)
  return Response.json({ deleted: counts })
}
