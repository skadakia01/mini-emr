import { can, type CurrentStaff } from "@/lib/staff-session"

/** Managers edit anyone's hours; clinicians and nurses edit their own. Never before required 2FA is set up. */
export const canEditAvailability = (me: CurrentStaff, staffId: number) =>
  !me.mustEnroll2fa && (can(me.role, "schedule:manage") || (me.id === staffId && (me.role === "CLINICIAN" || me.role === "NURSE")))
