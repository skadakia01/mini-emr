export const ROLE_LABEL = {
  ADMIN: "Admin",
  CLINICIAN: "Clinician",
  NURSE: "Nurse",
  FRONT_DESK: "Front desk",
  BILLER: "Biller",
  MANAGER: "Practice manager",
  MEDICAL_ASSISTANT: "Medical assistant",
  LAB_TECH: "Lab technician",
  CARE_COORDINATOR: "Care coordinator",
  COMPLIANCE_OFFICER: "Compliance officer",
} as const
export type Role = keyof typeof ROLE_LABEL
export const ROLES = Object.keys(ROLE_LABEL) as [Role, ...Role[]]
