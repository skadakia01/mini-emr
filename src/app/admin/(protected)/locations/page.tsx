import { prisma } from "@/lib/prisma"
import { requireStaffPage } from "@/lib/staff-session"
import LocationManager from "@/components/admin/LocationManager"

export const dynamic = "force-dynamic"
export const metadata = { title: "Locations" }

export default async function LocationsPage() {
  await requireStaffPage("location:manage")
  const locations = await prisma.location.findMany({
    orderBy: [{ active: "desc" }, { name: "asc" }],
    include: { _count: { select: { appointments: true } } },
  })
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Locations</h1>
        <p className="text-sm text-muted-foreground mt-1">Each clinic has its own time zone; reminders and the schedule use it.</p>
      </div>
      <LocationManager locations={locations.map(({ _count, ...l }) => ({ ...l, appointments: _count.appointments }))} />
    </div>
  )
}
