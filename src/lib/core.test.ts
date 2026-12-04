// Run: npm test
import { after, test } from "node:test"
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
import { prisma } from "./prisma"
import { agingBucket, invoiceNumber, invoiceTotals } from "./billing"
import { scoreScreening } from "./screenings"
import { safeFilename, sniffMime } from "./documents"
import { canJoinNow, parseRoom, roomId } from "./telehealth"
import { buildFhirBundle } from "./fhir"
import { pushSubscriptionSchema, invoiceCreateSchema } from "./validation"
import { createHmac } from "node:crypto"
import { base32Decode, base32Encode, totpCode, verifyTotp } from "./totp"
import { open as openBox, seal } from "./crypto-box"
import { verifyStripeSignature } from "./stripe"
import { build837P, claimProblems, parseUsAddress } from "./x12"
import { hashEntry } from "./audit-chain"
import { iceServers } from "./telehealth"

process.env.ADMIN_SESSION_SECRET ??= "x".repeat(32) // read lazily at sign time
process.env.DATABASE_URL ??= "postgresql://unused/unused" // Prisma client is constructed but never queried
process.env.ENCRYPTION_KEY ??= "k".repeat(32)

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
  assert.equal(can("NURSE", "clinical:write"), true)
  assert.equal(can("NURSE", "prescription:write"), false)
  assert.equal(can("NURSE", "refill:decide"), false)
  assert.equal(can("BILLER", "billing:write"), true)
  assert.equal(can("BILLER", "patient:write"), false)
  assert.equal(can("BILLER", "clinical:read"), false)
  assert.equal(can("MANAGER", "reports:read"), true)
  assert.equal(can("MANAGER", "billing:write"), false)
  assert.equal(can("MANAGER", "clinical:read"), false)
  assert.equal(can("MANAGER", "staff:manage"), false)
  assert.equal(can("ADMIN", "audit:read"), true)
  assert.equal(can("MEDICAL_ASSISTANT", "clinical:write"), true)
  assert.equal(can("MEDICAL_ASSISTANT", "telehealth:join"), false)
  assert.equal(can("MEDICAL_ASSISTANT", "prescription:write"), false)
  assert.equal(can("LAB_TECH", "lab:result"), true)
  assert.equal(can("LAB_TECH", "clinical:write"), false)
  assert.equal(can("LAB_TECH", "appointment:write"), false)
  assert.equal(can("CARE_COORDINATOR", "appointment:write"), true)
  assert.equal(can("CARE_COORDINATOR", "clinical:read"), true)
  assert.equal(can("CARE_COORDINATOR", "clinical:write"), false)
  assert.equal(can("COMPLIANCE_OFFICER", "audit:read"), true)
  assert.equal(can("COMPLIANCE_OFFICER", "clinical:read"), true)
  // Compliance reads everything it audits and writes nothing clinical, financial or administrative.
  for (const p of ["patient:write", "clinical:write", "billing:write", "document:write", "appointment:write", "staff:manage", "settings:manage"] as const)
    assert.equal(can("COMPLIANCE_OFFICER", p), false, p)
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

test("shared rate limiter (Postgres) blocks after limit and resets after window", async () => {
  const key = `test:${Date.now()}:${Math.random()}`
  const t = Date.now()
  for (let i = 0; i < 3; i++) assert.equal(await rateLimit(key, 3, 1000, t), true)
  assert.equal(await rateLimit(key, 3, 1000, t), false)
  assert.equal(await rateLimit(key, 3, 1000, t + 1001), true)
  await prisma.rateLimit.delete({ where: { key } })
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

test("billing: totals, balance, aging, invoice numbers", () => {
  const t = invoiceTotals([{ quantity: 2, unitPriceCents: 11000 }, { quantity: 1, unitPriceCents: 1500 }], [{ amountCents: 5000 }])
  assert.deepEqual(t, { totalCents: 23500, paidCents: 5000, balanceCents: 18500 })
  const now = new Date("2026-06-30T12:00:00Z")
  assert.equal(agingBucket(null, now), "Current")
  assert.equal(agingBucket(new Date("2026-07-15"), now), "Current")
  assert.equal(agingBucket(new Date("2026-06-15"), now), "1–30")
  assert.equal(agingBucket(new Date("2026-04-20"), now), "61–90")
  assert.equal(agingBucket(new Date("2026-01-01"), now), "90+")
  assert.equal(invoiceNumber(2026, 42), "INV-2026-00042")
  assert.equal(invoiceCreateSchema.safeParse({ patientId: 1, lines: [] }).success, false, "empty invoice rejected")
  assert.equal(invoiceCreateSchema.safeParse({ patientId: 1, lines: [{ description: "x", quantity: 1, unitPriceCents: -5 }] }).success, false, "negative price rejected")
})

test("screenings: published scoring bands and the PHQ-9 item 9 safety flag", () => {
  assert.deepEqual(scoreScreening("PHQ9", [0, 0, 0, 0, 0, 0, 0, 0, 0]), { score: 0, severity: "Minimal", safetyFlag: false })
  assert.equal(scoreScreening("PHQ9", [2, 2, 2, 2, 2, 0, 0, 0, 0]).severity, "Moderate")
  assert.equal(scoreScreening("PHQ9", [3, 3, 3, 3, 3, 3, 2, 0, 0]).severity, "Severe")
  // Low total but item 9 positive must still flag.
  assert.deepEqual(scoreScreening("PHQ9", [0, 0, 0, 0, 0, 0, 0, 0, 1]), { score: 1, severity: "Minimal", safetyFlag: true })
  assert.equal(scoreScreening("GAD7", [3, 3, 3, 3, 3, 0, 0]).severity, "Severe")
  assert.equal(scoreScreening("GAD7", [1, 1, 1, 1, 1, 0, 0]).safetyFlag, false)
  assert.throws(() => scoreScreening("GAD7", [1, 1, 1]), /Invalid/)
  assert.throws(() => scoreScreening("PHQ9", [4, 0, 0, 0, 0, 0, 0, 0, 0]), /Invalid/)
})

test("uploads: type comes from the bytes, filenames are sanitized", () => {
  assert.equal(sniffMime(new TextEncoder().encode("%PDF-1.7 ...")), "application/pdf")
  assert.equal(sniffMime(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0])), "image/png")
  assert.equal(sniffMime(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), "image/jpeg")
  assert.equal(sniffMime(new TextEncoder().encode("<html><script>alert(1)</script>")), null, "HTML renamed to .pdf is rejected")
  assert.equal(safeFilename("../../etc/passwd"), "passwd")
  assert.equal(safeFilename('C:\\Users\\x\\card "front".png'), "card front.png")
  assert.equal(safeFilename("   "), "document")
})

test("telehealth: room ids round-trip and the join window is enforced", () => {
  const at = new Date("2026-03-01T15:00:00Z")
  assert.deepEqual(parseRoom(roomId(7, at)), { appointmentId: 7, occurrenceAt: at })
  assert.equal(parseRoom("7-abc"), null)
  assert.equal(parseRoom("../x"), null)
  assert.equal(canJoinNow(at, 30, new Date("2026-03-01T14:44:00Z")), false, "16 min early")
  assert.equal(canJoinNow(at, 30, new Date("2026-03-01T14:46:00Z")), true, "14 min early")
  assert.equal(canJoinNow(at, 30, new Date("2026-03-01T15:59:00Z")), true, "within 30 min after end")
  assert.equal(canJoinNow(at, 30, new Date("2026-03-01T16:01:00Z")), false, "window closed")
})

test("FHIR export: resources, LOINC vitals, BP as a panel", () => {
  const d = new Date("2026-01-01T10:00:00Z")
  const bundle = buildFhirBundle({
    patient: { id: 1, firstName: "Ann", lastName: "Lee", email: "a@b.c", phone: null, address: null, dateOfBirth: new Date("1980-05-02") },
    problems: [{ id: 1, code: "I10", description: "Hypertension", status: "ACTIVE", onsetDate: null, resolvedAt: null }],
    allergies: [{ id: 1, substance: "Penicillin", reaction: "Hives", severity: "SEVERE" }],
    prescriptions: [],
    vitals: [{ id: 1, recordedAt: d, systolic: 120, diastolic: 80, heartRate: 70, temperatureC: null, weightKg: null, heightCm: null, spo2: null }],
    labs: [{ id: 1, testName: "HbA1c", value: 6.1, unit: "%", refLow: 4, refHigh: 5.6, collectedAt: d }],
    immunizations: [{ id: 1, vaccine: "Tdap", cvxCode: "115", administeredAt: d, lotNumber: null, doseNumber: null }],
  })
  const types = bundle.entry.map((e) => (e.resource as { resourceType: string }).resourceType)
  assert.deepEqual([...new Set(types)].sort(), ["AllergyIntolerance", "Condition", "Immunization", "Observation", "Patient"])
  const bp = bundle.entry.find((e) => (e.resource as { id: string }).id === "vital-1-bp")!.resource as { component: { code: { coding: { code: string }[] } }[] }
  assert.deepEqual(bp.component.map((c) => c.code.coding[0].code), ["8480-6", "8462-4"])
  assert.ok(bundle.entry.some((e) => (e.resource as { id: string }).id === "vital-1-8867-4"), "heart rate uses LOINC 8867-4")
  const patient = bundle.entry[0].resource as { birthDate: string }
  assert.equal(patient.birthDate, "1980-05-02")
})

test("push subscriptions must be HTTPS endpoints", () => {
  const keys = { p256dh: "x", auth: "y" }
  assert.equal(pushSubscriptionSchema.safeParse({ endpoint: "https://fcm.googleapis.com/fcm/send/abc", keys }).success, true)
  assert.equal(pushSubscriptionSchema.safeParse({ endpoint: "http://evil.local/x", keys }).success, false)
})

test("TOTP matches the RFC 6238 SHA-1 test vector and rejects drift beyond ±1 step", () => {
  const secret = base32Encode(Buffer.from("12345678901234567890"))
  assert.equal(totpCode(secret, Math.floor(59 / 30)), "287082") // RFC 6238 Appendix B: 94287082 → last 6 digits
  assert.equal(totpCode(secret, Math.floor(1111111109 / 30)), "081804")
  assert.equal(base32Decode(secret).toString(), "12345678901234567890")
  const now = 1_700_000_000_000
  const code = totpCode(secret, Math.floor(now / 30_000))
  assert.equal(verifyTotp(secret, code, now), Math.floor(now / 30_000))
  assert.notEqual(verifyTotp(secret, code, now + 30_000), null, "one step of drift allowed")
  assert.equal(verifyTotp(secret, code, now + 90_000), null, "three steps later rejected")
  assert.equal(verifyTotp(secret, "12345", now), null)
})

test("AES-GCM sealing round-trips and detects tampering", () => {
  const sealed = seal(Buffer.from("patient data"))
  assert.equal(openBox(sealed).toString(), "patient data")
  sealed[sealed.length - 1] ^= 1
  assert.throws(() => openBox(sealed))
})

test("Stripe webhook signatures: valid, wrong secret, stale, tampered body", () => {
  const body = '{"type":"checkout.session.completed"}'
  const t = 1_700_000_000
  const sig = createHmac("sha256", "whsec_test").update(`${t}.${body}`).digest("hex")
  const header = `t=${t},v1=${sig}`
  assert.equal(verifyStripeSignature(body, header, "whsec_test", 300, t * 1000), true)
  assert.equal(verifyStripeSignature(body, header, "whsec_other", 300, t * 1000), false)
  assert.equal(verifyStripeSignature(body, header, "whsec_test", 300, (t + 301) * 1000), false, "replay outside tolerance")
  assert.equal(verifyStripeSignature(body + " ", header, "whsec_test", 300, t * 1000), false)
  assert.equal(verifyStripeSignature(body, null, "whsec_test"), false)
})

test("837P: envelope, segment count, claim total, diagnosis codes; missing data is reported", () => {
  const input = {
    provider: { name: "Downtown Clinic", npi: "1234567893", taxId: "12-3456789", phone: "(415) 555-0100", address: { line: "120 Market St", city: "San Francisco", state: "CA", zip: "94105" } },
    patient: { firstName: "Mark", lastName: "Johnson", dateOfBirth: new Date("1980-05-02"), address: parseUsAddress("1 Main St, Oakland, CA 94607")! },
    policy: { payerName: "Blue Shield*CA", payerId: "94036", memberId: "XEH123", groupNumber: "G1" },
    diagnosisCodes: ["I10", "E11.9"],
    placeOfService: "11",
    lines: [{ code: "99213", quantity: 1, unitPriceCents: 11000, serviceDate: new Date("2026-01-05") }, { code: "83036", quantity: 2, unitPriceCents: 1750, serviceDate: new Date("2026-01-05") }],
  }
  assert.deepEqual(claimProblems(input), [])
  const x12 = build837P({ ...input, controlNumber: "C1ABC", interchangeNumber: 42, senderId: "SENDER", receiverId: "RECV", receiverName: "CH", createdAt: new Date("2026-01-06T10:00:00Z") })
  const segs = x12.trim().split("~\n").map((s) => s.replace(/~$/, ""))
  assert.equal(segs[0].length, 105, "ISA is fixed width (106 incl. terminator)")
  const st = segs.findIndex((s) => s.startsWith("ST*")), se = segs.findIndex((s) => s.startsWith("SE*"))
  assert.equal(Number(segs[se].split("*")[1]), se - st + 1, "SE01 counts ST..SE")
  assert.ok(segs.includes("CLM*C1ABC*145***11:B:1*Y*A*Y*Y"), "claim total = 110 + 2×17.50")
  assert.ok(segs.includes("HI*ABK:I10*ABF:E119"), "ICD-10 without dots, first is principal")
  assert.ok(segs.some((s) => s.startsWith("NM1*PR*2*BLUE SHIELD CA")), "delimiters stripped from free text")
  assert.equal(segs.at(-1), "IEA*1*000000042")
  const bad = claimProblems({ ...input, provider: { ...input.provider, npi: "" }, policy: { ...input.policy, payerId: "" }, diagnosisCodes: [] })
  assert.equal(bad.length, 3)
  assert.equal(parseUsAddress("somewhere"), null)
  assert.deepEqual(parseUsAddress("9 Elm Rd, Austin, tx 78701-1234"), { line: "9 Elm Rd", city: "Austin", state: "TX", zip: "787011234" })
})

test("audit hash chain: deterministic, key-order independent, sensitive to any change", () => {
  const e = { actor: "staff:1", action: "VIEW", entity: "Patient", entityId: 3, ip: "1.2.3.4", userAgent: "x", details: { b: 1, a: 2 }, createdAt: new Date("2026-01-01T00:00:00Z") }
  const h = hashEntry("0".repeat(64), e)
  assert.equal(h, hashEntry("0".repeat(64), { ...e, details: { a: 2, b: 1 } }))
  assert.notEqual(h, hashEntry("0".repeat(64), { ...e, entityId: 4 }))
  assert.notEqual(h, hashEntry("1".repeat(64), e), "depends on the previous hash")
})

test("TURN REST credentials expire and verify against the shared secret", () => {
  process.env.TURN_URLS = "turn:example.com:3478"
  process.env.TURN_SECRET = "s3cret"
  const now = 1_700_000_000_000
  const turn = iceServers("42-1700", now).find((s) => String(s.urls).includes("turn:"))!
  const [expiry] = String(turn.username).split(":")
  assert.equal(Number(expiry), now / 1000 + 4 * 3600)
  assert.equal(turn.credential, createHmac("sha1", "s3cret").update(String(turn.username)).digest("base64"))
  delete process.env.TURN_URLS
  delete process.env.TURN_SECRET
})

after(() => prisma.$disconnect())
