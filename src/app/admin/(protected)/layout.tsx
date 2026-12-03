import AdminShell from "@/components/admin/AdminShell"
import { prisma } from "@/lib/prisma"
import { can, getCurrentStaff } from "@/lib/staff-session"

// Pages still call requireStaffPage(); layouts don't re-run on client navigation.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const staff = await getCurrentStaff()
  if (!staff) return <main className="min-h-screen bg-background">{children}</main>

  const [unread, pendingRefills] = await Promise.all([
    can(staff.role, "message:read") ? prisma.messageThread.count({ where: { unreadByStaff: true } }) : 0,
    can(staff.role, "refill:decide") ? prisma.refillRequest.count({ where: { status: "PENDING" } }) : 0,
  ])
  const nav = [
    { href: "/admin", label: "Dashboard", icon: "dashboard" as const, badge: pendingRefills },
    { href: "/admin/patients", label: "Patients", icon: "patients" as const },
    { href: "/admin/schedule", label: "Schedule", icon: "schedule" as const },
    ...(can(staff.role, "message:read") ? [{ href: "/admin/inbox", label: "Inbox", icon: "inbox" as const, badge: unread }] : []),
    ...(can(staff.role, "billing:read") ? [{ href: "/admin/billing", label: "Billing", icon: "billing" as const }] : []),
    ...(can(staff.role, "reports:read") ? [{ href: "/admin/reports", label: "Reports", icon: "reports" as const }] : []),
    ...(can(staff.role, "location:manage") ? [{ href: "/admin/locations", label: "Locations", icon: "locations" as const }] : []),
    ...(can(staff.role, "staff:manage") ? [{ href: "/admin/staff", label: "Staff", icon: "staff" as const }] : []),
    ...(can(staff.role, "audit:read") ? [{ href: "/admin/audit", label: "Audit log", icon: "audit" as const }] : []),
    ...(can(staff.role, "backup:manage") ? [{ href: "/admin/backups", label: "Backups", icon: "backups" as const }] : []),
    ...(can(staff.role, "settings:manage") ? [{ href: "/admin/settings", label: "Settings", icon: "settings" as const }] : []),
    ...(can(staff.role, "waitlist:read") ? [{ href: "/admin/waitlist", label: "Waitlist", icon: "waitlist" as const }] : []),
  ]

  return <AdminShell name={staff.name} role={staff.role} nav={nav} canAddPatient={can(staff.role, "patient:write")}>{children}</AdminShell>
}
