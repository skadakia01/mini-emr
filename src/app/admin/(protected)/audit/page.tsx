import Link from "next/link"
import { format } from "date-fns"
import type { Prisma } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { requireStaffPage } from "@/lib/staff-session"
import Pagination, { pageParam } from "@/components/shared/Pagination"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import AuditTools from "@/components/admin/AuditTools"

export const dynamic = "force-dynamic"
export const metadata = { title: "Audit log" }

const PAGE_SIZE = 50
type SP = Promise<{ actor?: string; action?: string; entity?: string; page?: string }>

export default async function AuditPage({ searchParams }: { searchParams: SP }) {
  await requireStaffPage("audit:read")
  const { actor, action, entity, page: raw } = await searchParams
  const page = pageParam(raw)
  const where: Prisma.AuditLogWhereInput = {
    ...(actor && { actor: { contains: actor, mode: "insensitive" } }),
    ...(action && { action }),
    ...(entity && { entity }),
  }

  const [rows, total, actions, entities, staff] = await Promise.all([
    prisma.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({ distinct: ["action"], select: { action: true }, orderBy: { action: "asc" } }),
    prisma.auditLog.findMany({ distinct: ["entity"], select: { entity: true }, orderBy: { entity: "asc" } }),
    prisma.staff.findMany({ select: { id: true, name: true } }),
  ])
  const staffName = new Map(staff.map((s) => [`staff:${s.id}`, s.name]))
  const select = "rounded-lg border border-border bg-card px-3 py-2 text-sm"

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Audit log</h1>
        <p className="text-sm text-muted-foreground mt-1">Every sign-in, chart view and change to patient data. Entries are hash-chained: any edit or deletion is detectable.</p>
      </div>
      <AuditTools />

      <form method="get" className="flex flex-wrap gap-2 items-center">
        <Input name="actor" placeholder="Actor (e.g. staff:2, patient:5)" defaultValue={actor} className="w-56" aria-label="Actor" />
        <select name="action" defaultValue={action ?? ""} className={select} aria-label="Action">
          <option value="">All actions</option>
          {actions.map((a) => <option key={a.action}>{a.action}</option>)}
        </select>
        <select name="entity" defaultValue={entity ?? ""} className={select} aria-label="Entity">
          <option value="">All records</option>
          {entities.map((e) => <option key={e.entity}>{e.entity}</option>)}
        </select>
        <Button type="submit" variant="outline">Filter</Button>
        {(actor || action || entity) && <Link href="/admin/audit"><Button type="button" variant="ghost">Clear</Button></Link>}
      </form>

      <div className="bg-card border border-border rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted text-left text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-semibold">When</th>
              <th className="px-4 py-3 font-semibold">Actor</th>
              <th className="px-4 py-3 font-semibold">Action</th>
              <th className="px-4 py-3 font-semibold">Record</th>
              <th className="px-4 py-3 font-semibold">Details</th>
              <th className="px-4 py-3 font-semibold">IP</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">No matching entries.</td></tr>
            )}
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-2.5 text-foreground/80 whitespace-nowrap tabular-nums">{format(r.createdAt, "MMM d, yyyy HH:mm:ss")}</td>
                <td className="px-4 py-2.5">
                  <span className="text-foreground">{staffName.get(r.actor) ?? r.actor}</span>
                  {staffName.has(r.actor) && <span className="ml-1.5 text-xs text-muted-foreground">{r.actor}</span>}
                </td>
                <td className="px-4 py-2.5">
                  <span className={`font-mono text-xs px-1.5 py-0.5 rounded ${r.action.includes("FAILED") || r.action.includes("OVERRIDE") ? "bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300" : "bg-muted text-foreground/80"}`}>{r.action}</span>
                </td>
                <td className="px-4 py-2.5 text-foreground/80">
                  {r.entity === "Patient" && r.entityId
                    ? <Link href={`/admin/patients/${r.entityId}`} className="hover:underline">Patient #{r.entityId}</Link>
                    : `${r.entity}${r.entityId ? ` #${r.entityId}` : ""}`}
                </td>
                <td className="px-4 py-2.5 text-xs text-muted-foreground max-w-56 truncate" title={r.details ? JSON.stringify(r.details) : ""}>{r.details ? JSON.stringify(r.details) : "—"}</td>
                <td className="px-4 py-2.5 text-muted-foreground font-mono text-xs" title={r.userAgent ?? ""}>{r.ip ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination page={page} pageSize={PAGE_SIZE} total={total} basePath="/admin/audit" params={{ actor, action, entity }} />
    </div>
  )
}
