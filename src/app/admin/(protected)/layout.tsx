import AdminShell from "@/components/admin/AdminShell"
import { prisma } from "@/lib/prisma"
import { can, getCurrentStaff } from "@/lib/staff-session"
import { myTasksWhere } from "@/lib/tasks"
import { PROVIDER_ROLES } from "@/lib/availability-access"

// Pages still call requireStaffPage(); layouts don't re-run on client navigation.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const staff = await getCurrentStaff()
  if (!staff) return <main className="min-h-screen bg-background">{children}</main>

  const [unread, pendingRefills, myTasks, toReview, settings, openEntry, pendingLeave] = await Promise.all([
    can(staff.role, "message:read") ? prisma.messageThread.count({ where: { unreadByStaff: true } }) : 0,
    can(staff.role, "refill:decide") ? prisma.refillRequest.count({ where: { status: "PENDING" } }) : 0,
    prisma.task.count({ where: myTasksWhere(staff) }),
    can(staff.role, "document:write") ? prisma.document.count({ where: { uploadedByPatient: true, reviewedAt: null } }) : 0,
    prisma.practiceSettings.findUnique({ where: { id: 1 }, select: { idleTimeoutMinutes: true } }),
    prisma.timeEntry.findFirst({ where: { staffId: staff.id, clockOut: null }, select: { clockIn: true } }),
    can(staff.role, "workforce:manage") ? prisma.leaveRequest.count({ where: { status: "PENDING", staffId: { not: staff.id } } }) : 0,
  ])
  const isProvider = PROVIDER_ROLES.includes(staff.role)
  const nav = [
    { href: "/admin", label: "Dashboard", icon: "dashboard" as const, badge: pendingRefills },
    { href: "/admin/patients", label: "Patients", icon: "patients" as const },
    { href: "/admin/tasks", label: "Tasks", icon: "tasks" as const, badge: myTasks },
    { href: "/admin/schedule", label: "Patient schedule", icon: "schedule" as const },
    { href: "/admin/my-schedule", label: "My schedule", icon: "mySchedule" as const },
    ...(can(staff.role, "workforce:manage") ? [{ href: "/admin/workforce", label: "Workforce", icon: "workforce" as const, badge: pendingLeave }] : []),
    ...(can(staff.role, "schedule:manage") || isProvider ? [{ href: "/admin/availability", label: "Availability", icon: "availability" as const }] : []),
    ...(can(staff.role, "clinical:read") ? [{ href: "/admin/lab-orders", label: "Lab orders", icon: "labs" as const }] : []),
    ...(can(staff.role, "message:read") ? [{ href: "/admin/inbox", label: "Inbox", icon: "inbox" as const, badge: unread }] : []),
    ...(can(staff.role, "document:read") ? [{ href: "/admin/documents", label: "Documents", icon: "documents" as const, badge: toReview }] : []),
    ...(can(staff.role, "billing:read") ? [{ href: "/admin/billing", label: "Billing", icon: "billing" as const }] : []),
    ...(can(staff.role, "reports:read") ? [{ href: "/admin/reports", label: "Reports", icon: "reports" as const }] : []),
    ...(can(staff.role, "location:manage") ? [{ href: "/admin/locations", label: "Locations", icon: "locations" as const }] : []),
    ...(can(staff.role, "staff:manage") ? [{ href: "/admin/staff", label: "Staff", icon: "staff" as const }] : []),
    ...(can(staff.role, "audit:read") ? [{ href: "/admin/audit", label: "Audit log", icon: "audit" as const }] : []),
    ...(can(staff.role, "backup:manage") ? [{ href: "/admin/backups", label: "Backups", icon: "backups" as const }] : []),
    ...(can(staff.role, "settings:manage") ? [{ href: "/admin/settings", label: "Settings", icon: "settings" as const }] : []),
    ...(can(staff.role, "waitlist:read") ? [{ href: "/admin/waitlist", label: "Waitlist", icon: "waitlist" as const }] : []),
  ]

  return <AdminShell name={staff.name} role={staff.role} nav={nav} canAddPatient={can(staff.role, "patient:write")} idleMinutes={settings?.idleTimeoutMinutes ?? 15} clockedInAt={openEntry?.clockIn.toISOString() ?? null}>{children}</AdminShell>
}
