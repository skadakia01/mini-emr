// Run: npm test
import { test } from "node:test"
import assert from "node:assert/strict"

import { expandAppointments, expandRefills } from "./schedule-utils"
import { createAdminToken, verifyAdminToken } from "./admin-session"
import { appointmentUpdateSchema, prescriptionCreateSchema, patientCreateSchema } from "./validation"
import { rateLimit } from "./api"

process.env.ADMIN_SESSION_SECRET ??= "x".repeat(32) // read lazily at sign time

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

test("admin token: valid, expired, tampered", () => {
  const now = Date.now()
  const token = createAdminToken(now)
  assert.equal(verifyAdminToken(token, now), true)
  assert.equal(verifyAdminToken(token, now + 9 * 3600_000), false)
  const [, sig] = token.split(".")
  assert.equal(verifyAdminToken(`${now + 999_999_999}.${sig}`, now), false)
  assert.equal(verifyAdminToken("garbage", now), false)
  assert.equal(verifyAdminToken(undefined, now), false)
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
