// Common orderable tests (free text is allowed too). LOINC codes for reference / interfaces.
export const COMMON_LAB_TESTS = [
  { name: "CBC with differential", loinc: "57021-8" },
  { name: "Comprehensive metabolic panel (CMP)", loinc: "24323-8" },
  { name: "Basic metabolic panel (BMP)", loinc: "51990-0" },
  { name: "Lipid panel", loinc: "57698-3" },
  { name: "Hemoglobin A1c", loinc: "4548-4" },
  { name: "TSH", loinc: "3016-3" },
  { name: "Urinalysis", loinc: "24356-8" },
  { name: "Vitamin D, 25-hydroxy", loinc: "1989-3" },
  { name: "PT/INR", loinc: "34714-6" },
  { name: "Hepatic function panel", loinc: "24325-3" },
] as const

/** Orders not resulted after this many days show as overdue. */
export const LAB_OVERDUE_DAYS = 7

export const ORDER_STATUS: Record<"ORDERED" | "COLLECTED" | "RESULTED" | "CANCELLED", { label: string; cls: string }> = {
  ORDERED: { label: "Ordered", cls: "bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300" },
  COLLECTED: { label: "Collected", cls: "bg-violet-50 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300" },
  RESULTED: { label: "Resulted", cls: "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
  CANCELLED: { label: "Cancelled", cls: "bg-muted text-muted-foreground" },
}
