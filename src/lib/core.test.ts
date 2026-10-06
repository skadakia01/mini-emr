// Run: npm test
import { test } from "node:test"
import assert from "node:assert/strict"

import { expandAppointments, expandRefills } from "./schedule-utils"
import { createStaffToken, parseStaffToken } from "./staff-token"
import { can } from "./staff-session"
import { matchingAllergies, labFlag, bmi } from "./clinical-rules"
import { patientSearchWhere } from "./search"
import { hashResetToken, newResetToken } from "./passwords"
import { isOccurrence } from "./schedule-utils"
import { appointmentUpdateSchema, labSchema, patientCreateSchema, prescriptionCreateSchema, problemSchema, vitalSchema } from "./validation"
import { rateLimit } from "./api"

process.env.ADMIN_SESSION_SECRET ??= "x".repeat(32) // read lazily at sign time
process.env.DATABASE_URL ??= "postgresql://unused/unused" // Prisma client is constructed but never queried

const day = (s: string) => new Date(`${s}T10:00:00Z`)

test("weekly appointments expand within window and stop at endDate", () => {
  const appt = { id: 1, patientId: 1, providerName: "Dr A", dateTime: day("2026-01-01"), repeatSchedule: "WEEKLY" as const, endDate: day("2026-01-20") }
  const out = expandAppointments([appt], day("2026-01-05"), day("2026-03-01"))
  assert.deepEqual(out.map((o) => o.occurrenceDate.toISOString().slice(0, 10)), ["2026-01-08", "2026-01-15"])
})

test("one-time appointment outside window is excluded", () => {
  const appt = { id: 1, patientId: 1, providerName: "Dr A", dateTime: day("2025-12-01"), repeatSchedule: "NONE" as const, endDate: null }
  assert.equal(expandAppointments([appt], day("2026-01-01"), day("2026-04-01")).length, 0)
})

test("quarterly refills skip ahead correctly", () => {
  const rx = { id: 1, patientId: 1, medicationName: "Diovan", dosage: "10mg", quantity: 30, refillDate: day("2025-11-15"), refillSchedule: "QUARTERLY" as const }
  const out = expandRefills([rx], day("2026-01-01"), day("2026-06-01"))
  assert.deepEqual(out.map((o) => o.refillDate.toISOString().slice(0, 10)), ["2026-02-15", "2026-05-15"])
})

test("staff token: valid, expired, tampered, malformed", () => {
  const now = Date.now()
  const token = createStaffToken(7, now)
  assert.deepEqual(parseStaffToken(token, now), { staffId: 7, issuedAt: now })
  assert.equal(parseStaffToken(token, now + 9 * 3600_000), null)
  const [, iat, exp, sig] = token.split(".")
  assert.equal(parseStaffToken(`1.${iat}.${exp}.${sig}`, now), null, "can't swap in another staff id")
  assert.equal(parseStaffToken(`7.${iat}.${Number(exp) + 1}.${sig}`, now), null, "can't extend expiry")
  assert.equal(parseStaffToken("garbage", now), null)
  assert.equal(parseStaffToken(undefined, now), null)
})

test("permission matrix: least privilege per role", () => {
  assert.equal(can("FRONT_DESK", "appointment:write"), true)
  assert.equal(can("FRONT_DESK", "prescription:write"), false)
  assert.equal(can("FRONT_DESK", "clinical:read"), false)
  assert.equal(can("CLINICIAN", "prescription:write"), true)
  assert.equal(can("CLINICIAN", "staff:manage"), false)
  assert.equal(can("CLINICIAN", "patient:delete"), false)
  assert.equal(can("ADMIN", "audit:read"), true)
})

test("allergy matching is case-insensitive and two-way", () => {
  const allergies = [{ substance: "lexapro", severity: "SEVERE" }, { substance: "Penicillin", severity: "MILD" }]
  assert.deepEqual(matchingAllergies(allergies, "Lexapro").map((a) => a.substance), ["lexapro"])
  assert.equal(matchingAllergies(allergies, "Metformin").length, 0)
  assert.equal(matchingAllergies([{ substance: " ", severity: "MILD" }], "Diovan").length, 0, "blank substance never matches")
})

test("occurrence status comes from outcomes; unrecorded is SCHEDULED", () => {
  const appt = {
    id: 1, patientId: 1, providerName: "Dr A", dateTime: day("2026-01-01"), repeatSchedule: "WEEKLY" as const, endDate: null,
    outcomes: [{ occurrenceAt: day("2026-01-08"), status: "NO_SHOW" as const }],
  }
  const out = expandAppointments([appt], day("2026-01-01"), day("2026-01-15"))
  assert.deepEqual(out.map((o) => o.status), ["SCHEDULED", "NO_SHOW", "SCHEDULED"])
  assert.equal(isOccurrence(appt, day("2026-01-15")), true)
  assert.equal(isOccurrence(appt, day("2026-01-16")), false)
})

test("search: every word must match some field", () => {
  const w = patientSearchWhere("  mark   john ")
  assert.equal((w.AND as unknown[]).length, 2)
  assert.deepEqual(patientSearchWhere("").AND, [])
})

test("reset tokens: only the hash is stored, and it matches", () => {
  const { token, tokenHash } = newResetToken()
  assert.notEqual(token, tokenHash)
  assert.equal(hashResetToken(token), tokenHash)
  assert.ok(token.length >= 40)
})

test("update schemas strip fields that must not be mass-assigned", () => {
  const parsed = appointmentUpdateSchema.parse({ providerName: "Dr B", patientId: 999, id: 5 })
  assert.deepEqual(parsed, { providerName: "Dr B" })
})

test("prescription validation rejects unknown meds and bad quantity", () => {
  const bad = prescriptionCreateSchema.safeParse({ patientId: 1, medicationName: "Nope", dosage: "1mg", quantity: 0, refillDate: "2026-01-01" })
  assert.equal(bad.success, false)
  const good = prescriptionCreateSchema.parse({ patientId: 1, medicationName: "Diovan", dosage: "10mg", quantity: 30, refillDate: "2026-01-01" })
  assert.equal(good.refillSchedule, "NONE")
})

test("patient email is normalized and empty optionals become null", () => {
  const p = patientCreateSchema.parse({ firstName: "A", lastName: "B", email: " A@B.COM ", password: "longenough", dateOfBirth: "", phone: "" })
  assert.equal(p.email, "a@b.com")
  assert.equal(p.dateOfBirth, null)
  assert.equal(p.phone, null)
})

test("rate limiter blocks after limit and resets after window", () => {
  const t = 1_000_000
  for (let i = 0; i < 3; i++) assert.equal(rateLimit("k", 3, 1000, t), true)
  assert.equal(rateLimit("k", 3, 1000, t), false)
  assert.equal(rateLimit("k", 3, 1000, t + 1001), true)
})

test("lab flags: normal, low/high, critical beyond half the range width", () => {
  assert.equal(labFlag(5, 4, 6), "NORMAL")
  assert.equal(labFlag(3.5, 4, 6), "LOW")
  assert.equal(labFlag(2.9, 4, 6), "CRITICAL_LOW")
  assert.equal(labFlag(6.5, 4, 6), "HIGH")
  assert.equal(labFlag(7.1, 4, 6), "CRITICAL_HIGH")
  assert.equal(labFlag(200, null, 199), "HIGH", "one-sided range can't be critical")
  assert.equal(labFlag(1, null, null), "NORMAL")
})

test("BMI rounds to one decimal and needs both inputs", () => {
  assert.equal(bmi(70, 175), 22.9)
  assert.equal(bmi(70, null), null)
})

test("vital and lab validation", () => {
  assert.equal(vitalSchema.safeParse({}).success, false, "empty set rejected")
  assert.equal(vitalSchema.safeParse({ systolic: 120 }).success, false, "half a BP rejected")
  assert.equal(vitalSchema.safeParse({ systolic: 120, diastolic: 80, heartRate: 1200 }).success, false, "typo bounds")
  assert.equal(vitalSchema.safeParse({ heartRate: 72 }).success, true)
  assert.equal(labSchema.safeParse({ testName: "A1c", value: 6, unit: "%", refLow: 7, refHigh: 4, collectedAt: "2026-01-01" }).success, false)
  assert.equal(problemSchema.parse({ code: "e11.9", description: "Type 2 diabetes" }).code, "E11.9")
  assert.equal(problemSchema.safeParse({ code: "not-icd", description: "x" }).success, false)
})
