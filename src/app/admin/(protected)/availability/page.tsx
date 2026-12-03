import { prisma } from "@/lib/prisma"
import { can, requireStaffPage } from "@/lib/staff-session"
import { redirect } from "next/navigation"
import { ROLE_LABEL } from "@/config/roles"
import AvailabilityEditor from "@/components/scheduling/AvailabilityEditor"
import { PROVIDER_ROLES } from "@/lib/availability-access"
import { practiceTz } from "@/lib/booking"

export const dynamic = "force-dynamic"
export const metadata = { title: "Availability" }

export default async function AvailabilityPage() {
  const me = await requireStaffPage()
  const manage = can(me.role, "schedule:manage")
  if (!manage && !PROVIDER_ROLES.includes(me.role)) redirect("/admin")

  const [providers, locations] = await Promise.all([
    prisma.staff.findMany({
      // Managers see everyone who can see patients; you always see yourself first.
      where: manage ? { active: true, role: { in: PROVIDER_ROLES } } : { id: me.id },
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
      {providers.length === 0 && <p className="text-sm text-muted-foreground">No providers yet. Add them under Staff.</p>}
      {[...providers].sort((a, b) => Number(b.id === me.id) - Number(a.id === me.id)).map((p) => (
        <AvailabilityEditor key={p.id} locations={locations} provider={{ ...JSON.parse(JSON.stringify(p)), role: p.id === me.id ? `${ROLE_LABEL[p.role]} · you` : ROLE_LABEL[p.role] }} />
      ))}
    </div>
  )
}
