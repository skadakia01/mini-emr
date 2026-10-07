import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { actorOf, audit, requireStaff } from "@/lib/api"

// CSV of the audit log (optionally ?since=YYYY-MM-DD). Cells neutralized against formula injection.
export async function GET(request: NextRequest) {
  const { staff, denied } = await requireStaff("audit:read")
  if (denied) return denied
  const since = new Date(request.nextUrl.searchParams.get("since") ?? "1970-01-01")
  const rows = await prisma.auditLog.findMany({ where: { createdAt: { gte: Number.isNaN(+since) ? new Date(0) : since } }, orderBy: { id: "asc" }, take: 100_000 })
  const cell = (v: unknown) => `"${String(v ?? "").replace(/^[=+\-@\t\r]/, "'$&").replaceAll('"', '""')}"`
  const csv = [
    "id,created_at,actor,action,entity,entity_id,ip,user_agent,details,hash",
    ...rows.map((r) => [r.id, r.createdAt.toISOString(), r.actor, r.action, r.entity, r.entityId, r.ip, r.userAgent, r.details ? JSON.stringify(r.details) : "", r.hash].map(cell).join(",")),
  ].join("\r\n")
  await audit(actorOf(staff), "EXPORT", "AuditLog", null, { rows: rows.length })
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="audit-log.csv"' } })
}
