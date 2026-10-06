import { cache } from "react"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import type { StaffRole } from "@prisma/client"
import { prisma } from "@/lib/prisma"

import { STAFF_COOKIE, parseStaffToken } from "@/lib/staff-token"

export { STAFF_COOKIE, STAFF_SESSION_TTL, createStaffToken, parseStaffToken, safeEqual } from "@/lib/staff-token"

const ALL = ["ADMIN", "CLINICIAN", "FRONT_DESK"] as const
const CLINICAL = ["ADMIN", "CLINICIAN"] as const

// Single source of truth for who may do what. Front desk never sees clinical notes (minimum necessary).
export const PERMISSIONS = {
  "patient:read": ALL,
  "patient:write": ALL,
  "patient:delete": ["ADMIN"],
  "appointment:write": ALL,
  "prescription:write": CLINICAL,
  "clinical:read": CLINICAL,
  "clinical:write": CLINICAL,
  "refill:decide": CLINICAL,
  "document:read": ALL,
  "document:write": ALL,
  "billing:read": ["ADMIN", "FRONT_DESK"],
  "billing:write": ["ADMIN", "FRONT_DESK"],
  "telehealth:join": CLINICAL,
  "location:manage": ["ADMIN"],
  "reports:read": ["ADMIN"],
  "message:read": ALL,
  "message:write": ALL,
  "staff:manage": ["ADMIN"],
  "audit:read": ["ADMIN"],
  "waitlist:read": ["ADMIN"],
} as const satisfies Record<string, readonly StaffRole[]>

export type Permission = keyof typeof PERMISSIONS
export const can = (role: StaffRole, p: Permission) => (PERMISSIONS[p] as readonly StaffRole[]).includes(role)

export type CurrentStaff = { id: number; name: string; email: string; role: StaffRole }

/** Validates cookie + DB state (active, not issued before a password change). Cached per request. */
export const getCurrentStaff = cache(async (): Promise<CurrentStaff | null> => {
  const t = parseStaffToken((await cookies()).get(STAFF_COOKIE)?.value)
  if (!t) return null
  const staff = await prisma.staff.findUnique({ where: { id: t.staffId } })
  if (!staff?.active || staff.passwordChangedAt.getTime() > t.issuedAt) return null
  return { id: staff.id, name: staff.name, email: staff.email, role: staff.role }
})

/** For server components: login redirect when signed out, dashboard redirect when not permitted. */
export async function requireStaffPage(permission?: Permission) {
  const staff = await getCurrentStaff()
  if (!staff) redirect("/admin/login")
  if (permission && !can(staff.role, permission)) redirect("/admin")
  return staff
}
