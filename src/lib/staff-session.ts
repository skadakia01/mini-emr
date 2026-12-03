import { cache } from "react"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import type { StaffRole } from "@prisma/client"
import { prisma } from "@/lib/prisma"

import { STAFF_COOKIE, STAFF_SESSION_TTL, createStaffToken, parseStaffToken } from "@/lib/staff-token"

export { STAFF_COOKIE, STAFF_SESSION_TTL, createStaffToken, parseStaffToken, safeEqual } from "@/lib/staff-token"

/** Issues the staff session cookie on a response (password and SSO logins). */
export function setStaffSessionCookie(res: { cookies: { set: (name: string, value: string, opts: object) => unknown } }, staffId: number) {
  res.cookies.set(STAFF_COOKIE, createStaffToken(staffId), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: STAFF_SESSION_TTL,
    path: "/",
  })
}

/** Password login is off for non-admins when SSO_REQUIRED=true (admins keep it as break-glass access). */
export const passwordLoginAllowed = (role: string) => process.env.SSO_REQUIRED !== "true" || role === "ADMIN"

const ALL = ["ADMIN", "CLINICIAN", "NURSE", "FRONT_DESK", "BILLER", "MANAGER"] as const
// Chart access (notes, vitals, labs, video visits). Nurses chart but don't prescribe.
const CLINICAL = ["ADMIN", "CLINICIAN", "NURSE"] as const
const PRESCRIBERS = ["ADMIN", "CLINICIAN"] as const
// Registration, scheduling and documents: everyone except the biller, who only reads demographics.
const OPERATIONS = ["ADMIN", "CLINICIAN", "NURSE", "FRONT_DESK", "MANAGER"] as const
const BILLING = ["ADMIN", "FRONT_DESK", "BILLER"] as const

// Single source of truth for who may do what. Non-clinical roles never see clinical notes (minimum necessary).
export const PERMISSIONS = {
  "patient:read": ALL,
  "patient:write": OPERATIONS,
  "patient:delete": ["ADMIN"],
  "appointment:write": OPERATIONS,
  "prescription:write": PRESCRIBERS,
  "clinical:read": CLINICAL,
  "clinical:write": CLINICAL,
  "refill:decide": PRESCRIBERS,
  "document:read": ALL,
  "document:write": OPERATIONS,
  "billing:read": [...BILLING, "MANAGER"],
  "billing:write": BILLING,
  "telehealth:join": CLINICAL,
  "location:manage": ["ADMIN", "MANAGER"],
  "reports:read": ["ADMIN", "MANAGER"],
  "message:read": ALL,
  "message:write": ALL,
  "staff:manage": ["ADMIN"],
  "audit:read": ["ADMIN"],
  "waitlist:read": ["ADMIN", "MANAGER"],
  "settings:manage": ["ADMIN"],
  "backup:manage": ["ADMIN"],
  "task:write": ALL,
  "lab:order": PRESCRIBERS,
  "schedule:manage": ["ADMIN", "MANAGER"],
  // Staff shifts, time-off approval, everyone's timesheets.
  "workforce:manage": ["ADMIN", "MANAGER"],
  // Own schedule, time-off requests and clock in/out.
  "workforce:self": ALL,
} as const satisfies Record<string, readonly StaffRole[]>

export type Permission = keyof typeof PERMISSIONS
export const can = (role: StaffRole, p: Permission) => (PERMISSIONS[p] as readonly StaffRole[]).includes(role)

export type CurrentStaff = { id: number; name: string; email: string; role: StaffRole; totpEnabled: boolean; mustEnroll2fa: boolean }

/** Validates cookie + DB state (active, not issued before a password change). Cached per request. */
export const getCurrentStaff = cache(async (): Promise<CurrentStaff | null> => {
  const t = parseStaffToken((await cookies()).get(STAFF_COOKIE)?.value)
  if (!t) return null
  const staff = await prisma.staff.findUnique({ where: { id: t.staffId } })
  if (!staff?.active || staff.passwordChangedAt.getTime() > t.issuedAt) return null
  const settings = await prisma.practiceSettings.findUnique({ where: { id: 1 }, select: { require2fa: true } })
  return {
    id: staff.id, name: staff.name, email: staff.email, role: staff.role,
    totpEnabled: staff.totpEnabled,
    mustEnroll2fa: !!settings?.require2fa && !staff.totpEnabled,
  }
})

/** For server components: login redirect when signed out, dashboard redirect when not permitted. */
export async function requireStaffPage(permission?: Permission, opts: { allowUnenrolled?: boolean } = {}) {
  const staff = await getCurrentStaff()
  if (!staff) redirect("/admin/login")
  // Practice requires 2FA and this person hasn't set it up: the account page is the only way forward.
  if (staff.mustEnroll2fa && !opts.allowUnenrolled) redirect("/admin/account?setup2fa=1")
  if (permission && !can(staff.role, permission)) redirect("/admin")
  return staff
}
