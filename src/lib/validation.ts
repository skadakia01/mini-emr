import { z } from "zod"
import { medications } from "@/config/medications"
import { ROLES } from "@/config/roles"

// "" from empty form inputs means "not set".
const optionalDate = z.preprocess((v) => (v === "" ? null : v), z.coerce.date().nullish())
const optionalText = (max: number) =>
  z.preprocess((v) => (v === "" ? null : v), z.string().trim().max(max).nullish())

const email = z.string().trim().toLowerCase().pipe(z.email())
export const password = z.string().min(8, "Password must be at least 8 characters").max(128)

export const loginSchema = z.object({ email, password: z.string().min(1).max(128), code: z.string().trim().regex(/^\d{6}$/).optional() })

export const patientCreateSchema = z.object({
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  email,
  password,
  dateOfBirth: optionalDate,
  phone: optionalText(30),
  address: optionalText(300),
})
export const patientUpdateSchema = patientCreateSchema.partial()

const medicationNames = medications.map((m) => m.name) as [string, ...string[]]
const allDosages = [...new Set(medications.flatMap((m) => m.dosages))] as [string, ...string[]]

const appointmentFields = {
  providerName: z.string().trim().min(1).max(200),
  dateTime: z.coerce.date(),
  repeatSchedule: z.enum(["NONE", "WEEKLY", "BIWEEKLY", "MONTHLY"]),
  endDate: optionalDate,
  durationMinutes: z.number().int().min(5).max(480),
  visitType: z.enum(["IN_PERSON", "TELEHEALTH"]),
  locationId: z.number().int().positive().nullish(),
}
export const appointmentCreateSchema = z.object({
  patientId: z.number().int().positive(),
  ...appointmentFields,
  repeatSchedule: appointmentFields.repeatSchedule.default("NONE"),
  durationMinutes: appointmentFields.durationMinutes.default(30),
  visitType: appointmentFields.visitType.default("IN_PERSON"),
})
export const appointmentUpdateSchema = z.object(appointmentFields).partial()

const prescriptionFields = {
  medicationName: z.enum(medicationNames),
  dosage: z.enum(allDosages),
  quantity: z.number().int().min(1).max(10_000),
  refillDate: z.coerce.date(),
  refillSchedule: z.enum(["NONE", "MONTHLY", "QUARTERLY"]),
}
export const prescriptionCreateSchema = z.object({
  patientId: z.number().int().positive(),
  ...prescriptionFields,
  refillSchedule: prescriptionFields.refillSchedule.default("NONE"),
  // Set after the prescriber has seen and accepted an allergy warning.
  overrideAllergy: z.boolean().optional(),
})
export const prescriptionUpdateSchema = z.object(prescriptionFields).partial().extend({ overrideAllergy: z.boolean().optional() })

// SCHEDULED clears the outcome row.
export const occurrenceStatusSchema = z.object({
  occurrenceAt: z.coerce.date(),
  status: z.enum(["SCHEDULED", "COMPLETED", "NO_SHOW", "CANCELLED"]),
})

export const allergySchema = z.object({
  substance: z.string().trim().min(1).max(100),
  reaction: optionalText(200),
  severity: z.enum(["MILD", "MODERATE", "SEVERE"]).default("MODERATE"),
})

export const noteSchema = z.object({ body: z.string().trim().min(1).max(10_000) })

export const staffCreateSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email,
  role: z.enum(ROLES),
  password,
})
export const staffUpdateSchema = z.object({
  name: z.string().trim().min(1).max(100),
  role: z.enum(ROLES),
  active: z.boolean(),
  password,
  reset2fa: z.literal(true),
  unlock: z.literal(true),
  selfBookable: z.boolean(),
  slotMinutes: z.number().int().min(10).max(120),
  ptoDaysPerYear: z.number().min(0).max(60),
}).partial()

export const profileSchema = z.object({ phone: optionalText(30), address: optionalText(300) })
export const changePasswordSchema = z.object({ currentPassword: z.string().min(1).max(128), newPassword: password })
export const resetRequestSchema = z.object({ email })
export const resetConfirmSchema = z.object({ token: z.string().min(20).max(200), password })

export const refillRequestSchema = z.object({
  prescriptionId: z.number().int().positive(),
  note: optionalText(500),
})
export const refillDecisionSchema = z.object({ status: z.enum(["APPROVED", "DENIED"]) })

// ICD-10-CM shape, e.g. E11.9, I10, J45.909
const icd10 = z.string().trim().toUpperCase().regex(/^[A-TV-Z][0-9][0-9A-Z](\.[0-9A-Z]{1,4})?$/, "Not a valid ICD-10 code")

export const problemSchema = z.object({
  code: z.preprocess((v) => (v === "" ? null : v), icd10.nullish()),
  description: z.string().trim().min(1).max(200),
  status: z.enum(["ACTIVE", "RESOLVED"]).default("ACTIVE"),
  onsetDate: optionalDate,
})
export const problemUpdateSchema = z.object({ status: z.enum(["ACTIVE", "RESOLVED"]) })

const optInt = (min: number, max: number) => z.number().int().min(min).max(max).nullish()
const optNum = (min: number, max: number) => z.number().min(min).max(max).nullish()
// Bounds reject typos (e.g. 1200 bpm), not clinically unusual values.
export const vitalSchema = z
  .object({
    recordedAt: z.coerce.date().optional(),
    systolic: optInt(40, 300),
    diastolic: optInt(20, 200),
    heartRate: optInt(20, 250),
    temperatureC: optNum(30, 45),
    weightKg: optNum(0.5, 500),
    heightCm: optNum(20, 260),
    spo2: optInt(50, 100),
  })
  .refine((v) => [v.systolic, v.diastolic, v.heartRate, v.temperatureC, v.weightKg, v.heightCm, v.spo2].some((x) => x != null), "Enter at least one measurement")
  .refine((v) => (v.systolic == null) === (v.diastolic == null), "Blood pressure needs both systolic and diastolic")

export const labSchema = z
  .object({
    testName: z.string().trim().min(1).max(100),
    value: z.number().finite(),
    unit: z.string().trim().min(1).max(30),
    refLow: z.number().finite().nullish(),
    refHigh: z.number().finite().nullish(),
    collectedAt: z.coerce.date(),
    note: optionalText(500),
    labOrderId: z.number().int().positive().nullish(),
  })
  .refine((l) => l.refLow == null || l.refHigh == null || l.refLow <= l.refHigh, "Reference low must be ≤ high")

const messageBody = z.string().trim().min(1).max(5000)
export const messageSchema = z.object({ body: messageBody })
export const patientThreadSchema = z.object({ subject: z.string().trim().min(1).max(150), body: messageBody })
export const staffThreadSchema = patientThreadSchema.extend({ patientId: z.number().int().positive() })

export const waitlistSchema = z.object({
  email,
  name: optionalText(100),
  organization: optionalText(150),
  role: optionalText(80),
})

// ── v3 ─────────────────────────────────────────────────────────────────────
const isTimeZone = (tz: string) => {
  try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); return true } catch { return false }
}
export const locationSchema = z.object({
  name: z.string().trim().min(1).max(100),
  address: z.string().trim().min(1).max(300),
  phone: optionalText(30),
  timezone: z.string().trim().refine(isTimeZone, "Unknown time zone (use an IANA name like America/Chicago)"),
  active: z.boolean().default(true),
})
export const locationUpdateSchema = locationSchema.partial()

export const insuranceSchema = z.object({
  payerName: z.string().trim().min(1).max(120),
  planName: optionalText(120),
  memberId: z.string().trim().min(1).max(60),
  groupNumber: optionalText(60),
  subscriberName: optionalText(120),
  relationship: z.enum(["SELF", "SPOUSE", "CHILD", "OTHER"]).default("SELF"),
  isPrimary: z.boolean().default(true),
  effectiveDate: optionalDate,
})
export const insuranceUpdateSchema = insuranceSchema.partial().extend({ active: z.boolean().optional() })

const cents = z.number().int().min(0).max(100_000_00)
export const invoiceCreateSchema = z.object({
  patientId: z.number().int().positive(),
  lines: z
    .array(z.object({
      code: optionalText(10),
      description: z.string().trim().min(1).max(200),
      quantity: z.number().int().min(1).max(100),
      unitPriceCents: cents,
    }))
    .min(1, "Add at least one line")
    .max(50),
  dueAt: optionalDate,
  notes: optionalText(1000),
  issue: z.boolean().default(false),
})
export const invoiceActionSchema = z.object({ action: z.enum(["issue", "void"]) })
export const paymentSchema = z.object({
  amountCents: z.number().int().min(1).max(100_000_00),
  method: z.enum(["CARD", "CASH", "CHECK", "INSURANCE", "OTHER"]),
  reference: optionalText(100),
  receivedAt: z.coerce.date().optional(),
})

export const screeningSchema = z.object({
  type: z.enum(["PHQ9", "GAD7"]),
  answers: z.array(z.number().int().min(0).max(3)).min(7).max(9),
})

export const immunizationSchema = z.object({
  vaccine: z.string().trim().min(1).max(120),
  cvxCode: z.preprocess((v) => (v === "" ? null : v), z.string().trim().regex(/^\d{1,3}$/, "CVX codes are 1–3 digits").nullish()),
  administeredAt: z.coerce.date(),
  doseNumber: z.number().int().min(1).max(10).nullish(),
  lotNumber: optionalText(40),
  site: optionalText(60),
})

export const pushSubscriptionSchema = z.object({
  endpoint: z.url().max(1000).refine((u) => u.startsWith("https://"), "Push endpoints must be HTTPS"),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
})

export const signalSchema = z.object({
  type: z.enum(["hello", "offer", "answer", "ice", "bye"]),
  payload: z.unknown().optional(),
}).refine((s) => JSON.stringify(s.payload ?? null).length <= 20_000, "Signal too large")

// ── v4 ─────────────────────────────────────────────────────────────────────
export const settingsSchema = z.object({
  name: z.string().trim().min(1).max(120),
  addressLine: z.string().trim().max(120),
  city: z.string().trim().max(60),
  state: z.string().trim().toUpperCase().regex(/^([A-Z]{2})?$/, "Use the 2-letter state code"),
  zip: z.string().trim().regex(/^(\d{5}(-\d{4})?)?$/, "ZIP must be 5 or 9 digits"),
  phone: optionalText(30),
  email: z.preprocess((v) => (v === "" ? null : v), z.email().nullish()),
  website: z.preprocess((v) => (v === "" ? null : v), z.url().nullish()),
  npi: z.preprocess((v) => (v === "" ? null : v), z.string().regex(/^\d{10}$/, "NPI is 10 digits").nullish()),
  taxId: z.preprocess((v) => (v === "" ? null : v), z.string().regex(/^\d{2}-?\d{7}$/, "EIN is 9 digits (12-3456789)").nullish()),
  invoiceFooter: optionalText(500),
  paymentTermsDays: z.number().int().min(0).max(120),
  require2fa: z.boolean(),
  copayCents: z.number().int().min(0).max(1_000_00),
  idleTimeoutMinutes: z.number().int().min(5).max(120),
}).partial()

export const totpCodeSchema = z.object({ code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code") })

const icdCode = z.string().trim().toUpperCase().regex(/^[A-TV-Z][0-9][0-9A-Z](\.[0-9A-Z]{1,4})?$/, "Not a valid ICD-10 code")
export const claimCreateSchema = z.object({
  invoiceId: z.number().int().positive(),
  policyId: z.number().int().positive(),
  diagnosisCodes: z.array(icdCode).min(1).max(12),
  placeOfService: z.enum(["11", "10", "02"]).default("11"),
})
export const claimUpdateSchema = z.object({
  action: z.enum(["submit", "mark"]),
  status: z.enum(["SUBMITTED", "ACCEPTED", "REJECTED", "PAID", "DENIED"]).optional(),
  responseMessage: optionalText(1000),
  paidCents: z.number().int().min(0).max(100_000_00).nullish(),
})

// ── v4.2 ───────────────────────────────────────────────────────────────────
export const documentReviewSchema = z.object({ reviewed: z.boolean() })

const noteText = (max: number) => z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(max).nullish())
const noteContent = {
  template: z.enum(["SOAP", "PROGRESS", "PHONE", "PROCEDURE", "QUICK"]).nullish(),
  body: noteText(10_000),
  subjective: noteText(10_000),
  objective: noteText(10_000),
  assessment: noteText(10_000),
  plan: noteText(10_000),
  patientSummary: noteText(5_000),
}
const hasContent = (n: { body?: string | null; subjective?: string | null; objective?: string | null; assessment?: string | null; plan?: string | null }) =>
  [n.body, n.subjective, n.objective, n.assessment, n.plan].some((x) => x && x.length > 0)
export const noteCreateSchema = z
  .object({ ...noteContent, sign: z.boolean().default(false), amendsNoteId: z.number().int().positive().nullish() })
  .refine(hasContent, "Write something in at least one section")
export const noteUpdateSchema = z.object({ ...noteContent, sign: z.boolean().optional() }).partial()

export const taskCreateSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    details: optionalText(2000),
    patientId: z.number().int().positive().nullish(),
    assigneeId: z.number().int().positive().nullish(),
    assigneeRole: z.enum(ROLES).nullish(),
    dueAt: optionalDate,
    urgent: z.boolean().default(false),
  })
  .refine((t) => t.assigneeId || t.assigneeRole, "Assign the task to a person or a role")
export const TASK_STATUSES = ["OPEN", "IN_PROGRESS", "BLOCKED", "DONE"] as const
export const taskUpdateSchema = z.object({
  status: z.enum(TASK_STATUSES),
  position: z.number().finite(),
  assigneeId: z.number().int().positive().nullable(),
  assigneeRole: z.enum(ROLES).nullable(),
  dueAt: optionalDate,
  urgent: z.boolean(),
}).partial()

export const labOrderSchema = z.object({
  tests: z.array(z.string().trim().min(1).max(100)).min(1, "Pick at least one test").max(20),
  diagnosisCodes: z.array(icd10).max(12).default([]),
  stat: z.boolean().default(false),
  instructions: optionalText(500),
})
export const labOrderUpdateSchema = z.object({ action: z.enum(["collected", "cancel"]) })

export const scheduleBlockSchema = z
  .object({
    weekday: z.number().int().min(0).max(6),
    startMinute: z.number().int().min(0).max(1439),
    endMinute: z.number().int().min(1).max(1440),
    locationId: z.number().int().positive().nullish(),
    visitType: z.enum(["IN_PERSON", "TELEHEALTH"]).nullish(),
  })
  .refine((b) => b.startMinute < b.endMinute, "Start must be before end")
export const availabilitySchema = z.object({
  selfBookable: z.boolean(),
  slotMinutes: z.number().int().min(10).max(120),
  blocks: z.array(scheduleBlockSchema).max(50),
})
export const timeOffSchema = z
  .object({ startsAt: z.coerce.date(), endsAt: z.coerce.date(), reason: optionalText(200) })
  .refine((t) => t.startsAt < t.endsAt, "Start must be before end")

export const bookingSchema = z.object({
  providerId: z.number().int().positive(),
  start: z.coerce.date(),
  visitType: z.enum(["IN_PERSON", "TELEHEALTH"]),
  reason: optionalText(300),
})

export const formSubmitSchema = z.object({
  answers: z.record(z.string().max(60), z.union([z.string().max(2000), z.boolean()])),
  signatureName: z.string().trim().min(2).max(120),
})

export const checkInSchema = z.object({
  appointmentId: z.number().int().positive(),
  occurrenceAt: z.coerce.date(),
  detailsConfirmed: z.literal(true, "Please confirm your details"),
  insuranceConfirmed: z.boolean(),
})

export const proxyGrantSchema = z.object({ email, relationship: z.string().trim().min(1).max(50) })
export const actingAsSchema = z.object({ patientId: z.number().int().positive().nullable() })

export const notificationPrefsSchema = z.object({
  notifyEmail: z.boolean(),
  notifySms: z.boolean(),
  notifyPush: z.boolean(),
  locale: z.enum(["en", "es"]),
}).partial()

export const paymentPlanSchema = z.object({ installments: z.number().int().min(2).max(12), paymentMethodId: z.string().regex(/^pm_[A-Za-z0-9]+$/) })
export const savedCardPaySchema = z.object({ paymentMethodId: z.string().regex(/^pm_[A-Za-z0-9]+$/) })

// ── v4.3 workforce ─────────────────────────────────────────────────────────
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
export const shiftSchema = z
  .object({
    staffId: z.number().int().positive(),
    startsAt: z.coerce.date(),
    endsAt: z.coerce.date(),
    locationId: z.number().int().positive().nullish(),
    note: optionalText(200),
  })
  .refine((s) => s.startsAt < s.endsAt, "The shift must end after it starts")
  .refine((s) => +s.endsAt - +s.startsAt <= 16 * 3600_000, "Shifts can be at most 16 hours")
export const copyWeekSchema = z.object({ from: day, to: day })
export const leaveRequestSchema = z.object({
  type: z.enum(["PTO", "SICK", "UNPAID", "OTHER"]),
  startDate: day,
  endDate: day,
  reason: optionalText(500),
})
export const leaveActionSchema = z.object({ action: z.enum(["approve", "deny", "cancel"]), note: optionalText(500) })
export const clockSchema = z.object({ action: z.enum(["in", "out"]), breakMinutes: z.number().int().min(0).max(240).default(0), note: optionalText(200) })
export const timeEntrySchema = z
  .object({
    staffId: z.number().int().positive(),
    clockIn: z.coerce.date(),
    clockOut: z.coerce.date().nullable(),
    breakMinutes: z.number().int().min(0).max(240).default(0),
    note: optionalText(200),
  })
  .refine((e) => !e.clockOut || e.clockOut > e.clockIn, "Clock-out must be after clock-in")
  .refine((e) => !e.clockOut || +e.clockOut - +e.clockIn <= 24 * 3600_000, "An entry can be at most 24 hours")
export const timesheetApprovalSchema = z.object({ staffId: z.number().int().positive(), weekStart: day })
