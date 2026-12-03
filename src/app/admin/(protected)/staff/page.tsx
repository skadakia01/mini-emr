import { prisma } from "@/lib/prisma"
import { requireStaffPage } from "@/lib/staff-session"
import StaffManager from "@/components/admin/StaffManager"

export const dynamic = "force-dynamic"
export const metadata = { title: "Staff" }

export default async function StaffPage() {
  const me = await requireStaffPage("staff:manage")
  const staff = await prisma.staff.findMany({
    select: { id: true, name: true, email: true, role: true, active: true, createdAt: true, totpEnabled: true, lockedUntil: true },
    orderBy: [{ active: "desc" }, { name: "asc" }],
  })
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Staff</h1>
        <p className="text-sm text-muted-foreground mt-1">Everyone gets their own login. Deactivating or resetting a password signs that person out everywhere.</p>
      </div>
      <StaffManager staff={JSON.parse(JSON.stringify(staff))} meId={me.id} />
    </div>
  )
}
