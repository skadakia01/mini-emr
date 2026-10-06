import { z } from "zod"
import { medications } from "@/config/medications"

// "" from empty form inputs means "not set".
const optionalDate = z.preprocess((v) => (v === "" ? null : v), z.coerce.date().nullish())
const optionalText = (max: number) =>
  z.preprocess((v) => (v === "" ? null : v), z.string().trim().max(max).nullish())

export const patientCreateSchema = z.object({
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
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
}
export const appointmentCreateSchema = z.object({
  patientId: z.number().int().positive(),
  ...appointmentFields,
  repeatSchedule: appointmentFields.repeatSchedule.default("NONE"),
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
})
export const prescriptionUpdateSchema = z.object(prescriptionFields).partial()
