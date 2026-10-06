import AdminNav from "@/components/admin/AdminNav"
import { can, getCurrentStaff } from "@/lib/staff-session"

// Pages still call requireStaffPage(); layouts don't re-run on client navigation.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const staff = await getCurrentStaff()
  return (
    <div className="min-h-screen bg-background">
      {staff && (
        <AdminNav
          name={staff.name}
          role={staff.role}
          links={[
            { href: "/admin", label: "Dashboard" },
            ...(can(staff.role, "staff:manage") ? [{ href: "/admin/staff", label: "Staff" }] : []),
            ...(can(staff.role, "audit:read") ? [{ href: "/admin/audit", label: "Audit log" }] : []),
          ]}
        />
      )}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">{children}</main>
    </div>
  )
}
