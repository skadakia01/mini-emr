import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { actorOf, audit, requireStaff } from "@/lib/api"
import { practiceTz } from "@/lib/booking"
import { dayOf, decimalHours, entryMinutes, isDay, mondayOf, weekRange } from "@/lib/workforce"
import { ROLE_LABEL } from "@/config/roles"

const csv = (v: unknown) => {
  const s = String(v ?? "")
  // Quote, and neutralise spreadsheet formulas (CSV injection).
  return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`
}

// Payroll export: one row per time entry for the week, in the practice time zone.
export async function GET(request: NextRequest) {
  const { staff, denied } = await requireStaff("workforce:manage")
  if (denied) return denied
  const week = request.nextUrl.searchParams.get("week")
  const tz = practiceTz()
  const monday = mondayOf(isDay(week) ? week : dayOf(new Date(), tz))
  const { from, to } = weekRange(monday, tz)
  const [entries, approvals] = await Promise.all([
    prisma.timeEntry.findMany({ where: { clockIn: { gte: from, lt: to } }, include: { staff: { select: { name: true, email: true, role: true } } }, orderBy: [{ staffId: "asc" }, { clockIn: "asc" }] }),
    prisma.timesheetApproval.findMany({ where: { weekStart: new Date(`${monday}T00:00:00Z`) } }),
  ])
  const approved = new Set(approvals.map((a) => a.staffId))
  const time = (d: Date | null) => (d ? new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d) : "")
  const rows = [
    ["Staff", "Email", "Role", "Date", "Clock in", "Clock out", "Break (min)", "Hours", "Week approved", "Note"],
    ...entries.map((e) => [e.staff.name, e.staff.email, ROLE_LABEL[e.staff.role], dayOf(e.clockIn, tz), time(e.clockIn), time(e.clockOut), e.breakMinutes, e.clockOut ? decimalHours(entryMinutes(e)) : "open", approved.has(e.staffId) ? "yes" : "no", e.note]),
  ]
  await audit(actorOf(staff), "EXPORT", "Timesheet", null, { week: monday, rows: entries.length })
  return new Response(rows.map((r) => r.map(csv).join(",")).join("\r\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="timesheets-${monday}.csv"` },
  })
}
