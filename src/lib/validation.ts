import { z } from "zod"
import { medications } from "@/config/medications"

// "" from empty form inputs means "not set".
const optionalDate = z.preprocess((v) => (v === "" ? null : v), z.coerce.date().nullish())
const optionalText = (max: number) =>
  z.preprocess((v) => (v === "" ? null : v), z.string().trim().max(max).nullish())

const email = z.string().trim().toLowerCase().pipe(z.email())
export const password = z.string().min(8, "Password must be at least 8 characters").max(128)

export const loginSchema = z.object({ email, password: z.string().min(1).max(128) })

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
}
export const appointmentCreateSchema = z.object({
  patientId: z.number().int().positive(),
  ...appointmentFields,
  repeatSchedule: appointmentFields.repeatSchedule.default("NONE"),
  durationMinutes: appointmentFields.durationMinutes.default(30),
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
  role: z.enum(["ADMIN", "CLINICIAN", "FRONT_DESK"]),
  password,
})
export const staffUpdateSchema = z.object({
  name: z.string().trim().min(1).max(100),
  role: z.enum(["ADMIN", "CLINICIAN", "FRONT_DESK"]),
  active: z.boolean(),
  password,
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
