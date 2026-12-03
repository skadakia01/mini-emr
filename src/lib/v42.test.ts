// v4.2 logic checks. Run: npm test
import { test } from "node:test"
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { localDate, openSlots, tzOffsetMinutes, zonedTime } from "./availability"
import { sigV4 } from "./storage"
import { renderPdf } from "./pdf"
import { sniffMime } from "./documents"
import { afterFailedLogin, isLocked, MAX_FAILED } from "./lockout"
import { toE164 } from "./notify"
import { checkClaims } from "./oidc"
import { parseDsn, scrub } from "./observability"

test("time zones: DST-aware wall clock → instant", () => {
  assert.equal(tzOffsetMinutes(new Date("2026-01-15T12:00:00Z"), "America/New_York"), -300)
  assert.equal(tzOffsetMinutes(new Date("2026-07-15T12:00:00Z"), "America/New_York"), -240)
  // 9:00 in New York on both sides of the March 8, 2026 DST change.
  assert.equal(zonedTime(2026, 2, 6, 9 * 60, "America/New_York").toISOString(), "2026-03-06T14:00:00.000Z")
  assert.equal(zonedTime(2026, 2, 9, 9 * 60, "America/New_York").toISOString(), "2026-03-09T13:00:00.000Z")
  assert.deepEqual(localDate(new Date("2026-03-07T03:00:00Z"), "America/Los_Angeles"), { y: 2026, m0: 2, d: 6, weekday: 5 })
})

test("open slots honour hours, visit type, time off, busy visits and notice", () => {
  const tz = "America/New_York"
  // Monday 2026-12-07, 9:00–11:00 in person only.
  const blocks = [{ weekday: 1, startMinute: 540, endMinute: 660, locationId: 7, visitType: "IN_PERSON" as const }]
  const base = { blocks, from: new Date("2026-12-07T05:00:00Z"), days: 1, slotMinutes: 30, practiceTz: tz, tzFor: () => tz, now: new Date("2026-12-01T00:00:00Z") }
  const all = openSlots({ ...base, timeOff: [], busy: [], visitType: "IN_PERSON" })
  assert.deepEqual(all.map((s) => s.start.toISOString()), ["2026-12-07T14:00:00.000Z", "2026-12-07T14:30:00.000Z", "2026-12-07T15:00:00.000Z", "2026-12-07T15:30:00.000Z"])
  assert.equal(all[0].locationId, 7)
  assert.equal(openSlots({ ...base, timeOff: [], busy: [], visitType: "TELEHEALTH" }).length, 0)
  const busy = [{ start: new Date("2026-12-07T14:15:00Z"), end: new Date("2026-12-07T14:45:00Z") }]
  assert.equal(openSlots({ ...base, timeOff: [], busy, visitType: "IN_PERSON" }).length, 2)
  const off = [{ start: new Date("2026-12-07T00:00:00Z"), end: new Date("2026-12-08T00:00:00Z") }]
  assert.equal(openSlots({ ...base, timeOff: off, busy: [], visitType: "IN_PERSON" }).length, 0)
  const lateNow = openSlots({ ...base, timeOff: [], busy: [], visitType: "IN_PERSON", now: new Date("2026-12-07T13:00:00Z") })
  assert.equal(lateNow[0].start.toISOString(), "2026-12-07T15:00:00.000Z") // 2h minimum notice
})

test("S3 SigV4 matches AWS's published GET Object example", () => {
  const empty = createHash("sha256").update("").digest("hex")
  const auth = sigV4({
    method: "GET", url: new URL("https://examplebucket.s3.amazonaws.com/test.txt"), payloadHash: empty, amzDate: "20130524T000000Z",
    headers: { host: "examplebucket.s3.amazonaws.com", range: "bytes=0-9", "x-amz-content-sha256": empty, "x-amz-date": "20130524T000000Z" },
    region: "us-east-1", accessKeyId: "AKIAIOSFODNN7EXAMPLE", secretAccessKey: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
  })
  assert.equal(auth, "AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20130524/us-east-1/s3/aws4_request, SignedHeaders=host;range;x-amz-content-sha256;x-amz-date, Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41")
})

test("PDF writer: valid structure, xref offsets point at objects, multi-page", () => {
  const pdf = Buffer.from(renderPdf([{ text: "Consent (v1) — signed", size: 16, bold: true }, ...Array.from({ length: 80 }, (_, i) => ({ text: `Line ${i} with \\ and (parens)` }))]))
  assert.equal(sniffMime(pdf), "application/pdf")
  const text = pdf.toString("latin1")
  assert.match(text, /%%EOF\n$/)
  assert.match(text, /\/Count 2 /)
  const xref = Number(/startxref\n(\d+)/.exec(text)![1])
  assert.equal(text.slice(xref, xref + 4), "xref")
  const firstObj = Number(/\n(\d{10}) 00000 n /.exec(text)![1])
  assert.equal(text.slice(firstObj, firstObj + 7), "1 0 obj")
  assert.match(text, /\\\(parens\\\)/)
})

test("lockout after MAX_FAILED failures, then expires", () => {
  let failed = 0
  let res = afterFailedLogin(failed)
  for (let i = 1; i < MAX_FAILED; i++) {
    assert.equal(res.locked, false)
    failed = res.data.failedLogins!
    res = afterFailedLogin(failed)
  }
  assert.equal(res.locked, true)
  const until = (res.data as { lockedUntil: Date }).lockedUntil
  assert.equal(isLocked({ lockedUntil: until }), true)
  assert.equal(isLocked({ lockedUntil: until }, new Date(+until + 1)), false)
})

test("phone numbers normalise to E.164 or are rejected", () => {
  assert.equal(toE164("(415) 555-0100"), "+14155550100")
  assert.equal(toE164("1-415-555-0100"), "+14155550100")
  assert.equal(toE164("+44 20 7946 0958"), "+442079460958")
  assert.equal(toE164("555-0100"), null)
})

test("OIDC ID token claims: issuer, audience, expiry and nonce are enforced", () => {
  const now = Date.now()
  const good = { iss: "https://idp.example.com/", aud: ["emr"], exp: now / 1000 + 60, nonce: "n1" }
  const expect = { issuer: "https://idp.example.com", clientId: "emr", nonce: "n1" }
  assert.equal(checkClaims(good, expect, now), null)
  assert.equal(checkClaims({ ...good, nonce: "x" }, expect, now), "nonce mismatch")
  assert.equal(checkClaims({ ...good, aud: "other" }, expect, now), "audience mismatch")
  assert.equal(checkClaims({ ...good, exp: now / 1000 - 1 }, expect, now), "token expired")
  assert.equal(checkClaims({ ...good, iss: "https://evil.example.com" }, expect, now), "issuer mismatch")
})

test("error reports: Sentry DSN parsing and PII scrubbing", () => {
  assert.deepEqual(parseDsn("https://abc123@o1.ingest.sentry.io/42"), { url: "https://o1.ingest.sentry.io/api/42/envelope/", key: "abc123" })
  assert.equal(parseDsn("not a dsn"), null)
  assert.equal(scrub("Failed for mark@example.com phone 4155550100"), "Failed for [email] phone [number]")
})

// ── v4.3 workforce ───────────────────────────────────────────────────────────
import { addDays as addDay, dayStart, leaveNoticeError, mondayOf, summarizeWeek, weekRange, workingDays } from "./workforce"

test("workforce: weeks start Monday in the practice zone", () => {
  assert.equal(mondayOf("2026-12-03"), "2026-11-30") // Thursday
  assert.equal(mondayOf("2026-12-06"), "2026-11-30") // Sunday
  assert.equal(mondayOf("2026-11-30"), "2026-11-30")
  assert.equal(addDay("2026-12-31", 1), "2027-01-01")
  const w = weekRange("2026-11-30", "America/Chicago")
  assert.equal(w.from.toISOString(), "2026-11-30T06:00:00.000Z")
  assert.equal(w.to.toISOString(), "2026-12-07T06:00:00.000Z")
  assert.equal(dayStart("2026-03-09", "America/New_York").toISOString(), "2026-03-09T04:00:00.000Z") // after DST
})

test("workforce: leave needs 14 days notice except sick leave; working days skip weekends", () => {
  assert.match(leaveNoticeError("PTO", "2026-12-10", "2026-12-11", "2026-12-03")!, /at least 14 days/)
  assert.equal(leaveNoticeError("PTO", "2026-12-17", "2026-12-18", "2026-12-03"), null)
  assert.equal(leaveNoticeError("SICK", "2026-12-03", "2026-12-03", "2026-12-03"), null)
  assert.match(leaveNoticeError("PTO", "2026-12-20", "2026-12-18", "2026-12-03")!, /before the start/)
  assert.equal(workingDays("2026-12-04", "2026-12-08"), 3) // Fri, Mon, Tue
})

test("workforce: hours per day, breaks, open entries and overtime", () => {
  const tz = "UTC"
  const days = weekRange("2026-11-30", tz).days
  const h = (day: string, start: number, end: number | null, br = 0) => ({ clockIn: new Date(`${day}T${String(start).padStart(2, "0")}:00:00Z`), clockOut: end === null ? null : new Date(`${day}T${String(end).padStart(2, "0")}:00:00Z`), breakMinutes: br })
  const s = summarizeWeek([h("2026-11-30", 8, 18, 30), h("2026-12-01", 8, 18, 30), h("2026-12-02", 8, 18, 30), h("2026-12-03", 8, 18, 30), h("2026-12-04", 8, 13)], days, tz)
  assert.equal(s.byDay["2026-11-30"], 570)
  assert.equal(s.total, 570 * 4 + 300)
  assert.equal(s.overtime, s.total - 2400)
  const open = summarizeWeek([h("2026-12-01", 9, null)], days, tz, new Date("2026-12-01T11:30:00Z"))
  assert.equal(open.total, 150)
})
