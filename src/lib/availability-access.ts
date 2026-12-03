import { can, type CurrentStaff } from "@/lib/staff-session"
import type { StaffRole } from "@prisma/client"

/** Roles that see patients and so can have bookable hours. */
export const PROVIDER_ROLES: StaffRole[] = ["ADMIN", "MANAGER", "CLINICIAN", "NURSE"]

/** Managers edit anyone's hours; admins, managers, clinicians and nurses edit their own. Never before required 2FA is set up. */
export const canEditAvailability = (me: CurrentStaff, staffId: number) =>
  !me.mustEnroll2fa && (can(me.role, "schedule:manage") || (me.id === staffId && PROVIDER_ROLES.includes(me.role)))
