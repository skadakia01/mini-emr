import { prisma } from "@/lib/prisma"
import { can, requireStaffPage } from "@/lib/staff-session"
import { redirect } from "next/navigation"
import { ROLE_LABEL } from "@/config/roles"
import AvailabilityEditor from "@/components/scheduling/AvailabilityEditor"
import { practiceTz } from "@/lib/booking"

export const dynamic = "force-dynamic"
export const metadata = { title: "Availability" }

export default async function AvailabilityPage() {
  const me = await requireStaffPage()
  const manage = can(me.role, "schedule:manage")
  if (!manage && me.role !== "CLINICIAN" && me.role !== "NURSE") redirect("/admin")

  const [providers, locations] = await Promise.all([
    prisma.staff.findMany({
      where: manage ? { active: true, role: { in: ["CLINICIAN", "NURSE"] } } : { id: me.id },
      select: {
        id: true, name: true, role: true, selfBookable: true, slotMinutes: true,
        schedules: { select: { weekday: true, startMinute: true, endMinute: true, locationId: true, visitType: true } },
        timeOff: { where: { endsAt: { gte: new Date() } }, orderBy: { startsAt: "asc" }, select: { id: true, startsAt: true, endsAt: true, reason: true } },
      },
      orderBy: { name: "asc" },
    }),
    prisma.location.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Availability</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Working hours and time off for each provider. Patients can book open slots online (at least 2 hours ahead, up to 4 weeks out) for providers marked bookable.
          Times are in each location&apos;s time zone (no location: {practiceTz()}). Existing visits and time off are never offered.
        </p>
      </div>
      {providers.length === 0 && <p className="text-sm text-muted-foreground">No clinicians or nurses yet. Add them under Staff.</p>}
      {providers.map((p) => (
        <AvailabilityEditor key={p.id} locations={locations} provider={{ ...JSON.parse(JSON.stringify(p)), role: ROLE_LABEL[p.role] }} />
      ))}
    </div>
  )
}
