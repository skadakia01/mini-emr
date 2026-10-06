export const ROLE_LABEL = { ADMIN: "Admin", CLINICIAN: "Clinician", FRONT_DESK: "Front desk" } as const
export type Role = keyof typeof ROLE_LABEL
