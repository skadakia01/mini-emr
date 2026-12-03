import { PrismaClient } from "@prisma/client"
import bcrypt from "bcryptjs"
import { addDays as addDay, dayOf, dayStart, mondayOf, workingDays } from "../src/lib/workforce"

const prisma = new PrismaClient()

type RepeatValue = "weekly" | "biweekly" | "monthly" | string
type RefillValue = "monthly" | "quarterly" | string

function toRepeatSchedule(repeat: RepeatValue) {
  switch (repeat?.toLowerCase()) {
    case "weekly": return "WEEKLY" as const
    case "biweekly": return "BIWEEKLY" as const
    case "monthly": return "MONTHLY" as const
    default: return "NONE" as const
  }
}

function toRefillSchedule(schedule: RefillValue) {
  switch (schedule?.toLowerCase()) {
    case "monthly": return "MONTHLY" as const
    case "quarterly": return "QUARTERLY" as const
    default: return "NONE" as const
  }
}

async function main() {
  // The seed wipes every table. Never let it run against real patient data by accident.
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_DESTRUCTIVE_SEED !== "yes") {
    throw new Error("Refusing to seed: NODE_ENV=production. Set ALLOW_DESTRUCTIVE_SEED=yes for a demo database.")
  }
  const rawUrl =
    "https://gist.githubusercontent.com/sbraford/73f63d75bb995b6597754c1707e40cc2/raw/"
  const res = await fetch(rawUrl)
  if (!res.ok) throw new Error(`Failed to fetch seed data: ${res.statusText}`)
  const data = await res.json()

  // Dev/demo only — wipes everything.
  await prisma.auditLog.deleteMany()
  await prisma.clinicalNote.deleteMany()
  await prisma.task.deleteMany()
  await prisma.patient.deleteMany() // cascades appointments, prescriptions, allergies, tokens, requests, lab orders, forms, proxies, plans
  await prisma.rateLimit.deleteMany()
  await prisma.timesheetApproval.deleteMany()
  await prisma.staff.deleteMany()
  await prisma.waitlistSignup.deleteMany()
  await prisma.telehealthSignal.deleteMany()
  await prisma.location.deleteMany()
  await prisma.backupRecord.deleteMany()
  await prisma.practiceSettings.upsert({
    where: { id: 1 },
    create: { id: 1 },
    update: { logo: null, logoMime: null, require2fa: false },
  })
  await prisma.practiceSettings.update({
    where: { id: 1 },
    data: {
      name: "Mini EMR Family Medicine", addressLine: "120 Market St, Suite 400", city: "San Francisco", state: "CA", zip: "94105",
      phone: "(415) 555-0100", email: "billing@mini-emr.dev", website: "https://mini-emr.dev",
      npi: "1234567893", taxId: "12-3456789", paymentTermsDays: 30,
      invoiceFooter: "Questions about your statement? Call (415) 555-0100, Mon–Fri 9am–5pm, or message us in the patient portal.",
    },
  })

  const [downtown, northside] = await Promise.all([
    prisma.location.create({ data: { name: "Downtown Clinic", address: "120 Market St, San Francisco, CA 94105", phone: "(415) 555-0100", timezone: "America/Los_Angeles" } }),
    prisma.location.create({ data: { name: "Northside Family Practice", address: "88 Lakeview Ave, Chicago, IL 60614", phone: "(312) 555-0144", timezone: "America/Chicago" } }),
  ])

  const staffPassword = await bcrypt.hash("Staff123!", 12)
  const [admin, clinician, frontDesk, nurse, biller, manager] = await Promise.all([
    prisma.staff.create({ data: { name: "Alex Admin", email: "admin@mini-emr.dev", role: "ADMIN", password: staffPassword } }),
    prisma.staff.create({ data: { name: "Dr. Casey Clinician", email: "clinician@mini-emr.dev", role: "CLINICIAN", password: staffPassword } }),
    prisma.staff.create({ data: { name: "Frankie FrontDesk", email: "frontdesk@mini-emr.dev", role: "FRONT_DESK", password: staffPassword } }),
    prisma.staff.create({ data: { name: "Nico Nurse, RN", email: "nurse@mini-emr.dev", role: "NURSE", password: staffPassword } }),
    prisma.staff.create({ data: { name: "Billie Biller", email: "billing@mini-emr.dev", role: "BILLER", password: staffPassword } }),
    prisma.staff.create({ data: { name: "Morgan Manager", email: "manager@mini-emr.dev", role: "MANAGER", password: staffPassword } }),
  ])

  for (const user of data.users) {
    const [firstName, ...rest] = (user.name as string).split(" ")
    const lastName = rest.join(" ")
    const hashedPassword = await bcrypt.hash(user.password, 12)

    const patient = await prisma.patient.create({
      data: {
        firstName,
        lastName,
        email: user.email.toLowerCase(),
        password: hashedPassword,
      },
    })

    for (const appt of user.appointments ?? []) {
      await prisma.appointment.create({
        data: {
          patientId: patient.id,
          providerName: appt.provider,
          dateTime: new Date(appt.datetime),
          repeatSchedule: toRepeatSchedule(appt.repeat),
        },
      })
    }

    for (const rx of user.prescriptions ?? []) {
      await prisma.prescription.create({
        data: {
          patientId: patient.id,
          medicationName: rx.medication,
          dosage: rx.dosage,
          quantity: rx.quantity,
          refillDate: new Date(rx.refill_on),
          refillSchedule: toRefillSchedule(rx.refill_schedule),
        },
      })
    }
  }

  // Demo clinical data on the first patient.
  const first = await prisma.patient.findFirstOrThrow({ orderBy: { id: "asc" } })
  await prisma.allergy.createMany({
    data: [
      { patientId: first.id, substance: "Penicillin", reaction: "Hives", severity: "SEVERE" },
      { patientId: first.id, substance: "Lexapro", reaction: "Nausea", severity: "MILD" },
    ],
  })
  await prisma.clinicalNote.create({
    data: { patientId: first.id, authorId: clinician.id, body: "Initial intake. BP 128/82. Continue current medications; follow up in 4 weeks.", status: "SIGNED", signedAt: new Date(Date.now() - 90 * 864e5), signedById: clinician.id, createdAt: new Date(Date.now() - 90 * 864e5) },
  })

  // Six months of vitals, trending the way a real chart would (BP coming down on treatment).
  const day = 24 * 60 * 60 * 1000
  const readings = [
    [148, 94, 82, 92.4], [144, 92, 80, 91.8], [141, 90, 78, 91.0], [138, 88, 77, 90.1],
    [135, 86, 76, 89.6], [131, 84, 74, 88.8], [128, 82, 72, 88.2],
  ]
  await prisma.vital.createMany({
    data: readings.map(([systolic, diastolic, heartRate, weightKg], i) => ({
      patientId: first.id,
      recordedAt: new Date(Date.now() - (readings.length - 1 - i) * 28 * day),
      systolic, diastolic, heartRate, weightKg, heightCm: 178, spo2: 97 + (i % 2), temperatureC: 36.6 + (i % 3) / 10,
      recordedById: clinician.id,
    })),
  })
  await prisma.problem.createMany({
    data: [
      { patientId: first.id, code: "I10", description: "Essential (primary) hypertension", onsetDate: new Date("2024-03-01") },
      { patientId: first.id, code: "E11.9", description: "Type 2 diabetes mellitus without complications", onsetDate: new Date("2025-01-15") },
      { patientId: first.id, code: "J06.9", description: "Acute upper respiratory infection", status: "RESOLVED", resolvedAt: new Date(Date.now() - 60 * day) },
    ],
  })
  const labs: [string, number, string, number | null, number | null, number][] = [
    ["HbA1c", 7.4, "%", 4.0, 5.6, 90], ["HbA1c", 6.9, "%", 4.0, 5.6, 5],
    ["Fasting glucose", 132, "mg/dL", 70, 99, 5], ["LDL cholesterol", 118, "mg/dL", null, 99, 5],
    ["Creatinine", 0.98, "mg/dL", 0.74, 1.35, 5], ["Potassium", 4.2, "mmol/L", 3.5, 5.1, 5],
  ]
  await prisma.labResult.createMany({
    data: labs.map(([testName, value, unit, refLow, refHigh, daysAgo]) => ({
      patientId: first.id, testName, value, unit, refLow, refHigh, collectedAt: new Date(Date.now() - daysAgo * day), enteredById: clinician.id,
    })),
  })
  const thread = await prisma.messageThread.create({
    data: { patientId: first.id, subject: "Question about my blood pressure readings", unreadByStaff: true },
  })
  await prisma.message.createMany({
    data: [
      { threadId: thread.id, sender: "STAFF", staffId: clinician.id, body: "Hi Mark, your home readings look much better this month. Keep logging them and bring the cuff to your next visit." },
      { threadId: thread.id, sender: "PATIENT", body: "Thanks! Should I keep taking the evening dose too, or just the morning one?" },
    ],
  })

  // ── v3 demo data ──────────────────────────────────────────────────────────
  await prisma.appointment.updateMany({ data: { locationId: downtown.id } })
  await prisma.patient.update({ where: { id: first.id }, data: { dateOfBirth: new Date("1972-08-14"), phone: "(415) 555-0177", address: "48 Oak St, San Francisco, CA 94102" } })
  const lisa = await prisma.patient.findFirstOrThrow({ where: { NOT: { id: first.id } } })
  await prisma.appointment.updateMany({ where: { patientId: lisa.id }, data: { locationId: northside.id } })
  // A video visit starting 10 minutes from now, so "Join" is live right after seeding.
  await prisma.appointment.create({
    data: { patientId: first.id, providerName: "Dr. Casey Clinician", dateTime: new Date(Date.now() + 10 * 60_000), durationMinutes: 20, visitType: "TELEHEALTH" },
  })
  // Completed visits over the last 12 weeks (drives Reports and no-show rate).
  const weekly = await prisma.appointment.create({
    data: { patientId: lisa.id, providerName: "Dr Lin James", dateTime: new Date(Date.now() - 84 * day), repeatSchedule: "WEEKLY", durationMinutes: 30, locationId: northside.id, endDate: new Date(Date.now() - day) },
  })
  await prisma.appointmentOutcome.createMany({
    data: Array.from({ length: 12 }, (_, i) => ({
      appointmentId: weekly.id,
      occurrenceAt: new Date(+weekly.dateTime + i * 7 * day),
      status: i === 4 || i === 9 ? ("NO_SHOW" as const) : ("COMPLETED" as const),
    })),
  })
  await prisma.insurancePolicy.createMany({
    data: [
      { patientId: first.id, payerName: "Blue Shield of California", planName: "PPO Gold", memberId: "XEH123456789", groupNumber: "G-55120", isPrimary: true, payerId: "94036" },
      { patientId: lisa.id, payerName: "Aetna", planName: "Choice POS II", memberId: "W987654321", groupNumber: "0884421", payerId: "60054" },
    ],
  })
  const invoices: [number, number, string, number, boolean][] = [
    // patient, monthsAgo, code, cents, paid?
    [first.id, 5, "99214", 16000, true], [first.id, 3, "99213", 11000, true], [first.id, 2, "83036", 3500, false],
    [lisa.id, 4, "99396", 19000, true], [lisa.id, 1, "99213", 11000, true], [lisa.id, 0, "93000", 4500, false],
  ]
  for (const [i, [patientId, monthsAgo, code, cents, paid]] of invoices.entries()) {
    const issued = new Date(Date.now() - monthsAgo * 30 * day)
    const desc = { "99214": "Established patient visit, moderate complexity", "99213": "Established patient visit, low complexity", "83036": "Hemoglobin A1c", "99396": "Preventive visit, established, 40–64", "93000": "Electrocardiogram with interpretation" }[code]!
    await prisma.invoice.create({
      data: {
        number: `INV-${issued.getFullYear()}-${String(i + 1).padStart(5, "0")}`,
        patientId, status: paid ? "PAID" : "OPEN", issuedAt: issued, dueAt: new Date(+issued + 30 * day), createdById: clinician.id,
        lines: { create: [{ code, description: desc, quantity: 1, unitPriceCents: cents }] },
        payments: paid ? { create: [{ amountCents: cents, method: i % 2 ? "INSURANCE" : "CARD", receivedAt: new Date(+issued + 12 * day), recordedById: clinician.id }] } : undefined,
      },
    })
  }
  await prisma.immunization.createMany({
    data: [
      { patientId: first.id, vaccine: "Influenza, seasonal (injectable)", cvxCode: "141", administeredAt: new Date(Date.now() - 20 * day), lotNumber: "FL2026A", site: "Left deltoid", recordedById: clinician.id },
      { patientId: first.id, vaccine: "Tdap", cvxCode: "115", administeredAt: new Date("2023-04-12"), recordedById: clinician.id },
    ],
  })
  await prisma.screening.createMany({
    data: [
      { patientId: first.id, type: "PHQ9", answers: [1, 1, 2, 1, 0, 1, 0, 0, 0], score: 6, completedAt: new Date(Date.now() - 60 * day) },
      { patientId: first.id, type: "GAD7", answers: [1, 1, 1, 0, 0, 1, 0], score: 4, completedAt: new Date(Date.now() - 60 * day) },
    ],
  })
  // Minimal valid one-page PDF as a sample referral letter.
  const pdf = Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/MediaBox[0 0 612 792]/Parent 2 0 R/Resources<<>>>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF")
  await prisma.document.create({
    data: { patientId: first.id, filename: "Cardiology referral.pdf", mimeType: "application/pdf", size: pdf.length, category: "REFERRAL", data: pdf, uploadedByStaffId: clinician.id },
  })
  await prisma.staff.updateMany({ data: { primaryLocationId: downtown.id } })

  // ── v4.2 demo data ─────────────────────────────────────────────────────────
  // Online booking: the clinician sees patients Mon–Fri (mornings in person, afternoons either); the
  // nurse does video visits Tue/Thu mornings.
  await prisma.staff.update({ where: { id: clinician.id }, data: { selfBookable: true, slotMinutes: 30 } })
  await prisma.staff.update({ where: { id: nurse.id }, data: { selfBookable: true, slotMinutes: 20 } })
  await prisma.providerSchedule.createMany({
    data: [
      ...[1, 2, 3, 4, 5].flatMap((weekday) => [
        { staffId: clinician.id, weekday, startMinute: 9 * 60, endMinute: 12 * 60, locationId: downtown.id, visitType: "IN_PERSON" as const },
        { staffId: clinician.id, weekday, startMinute: 13 * 60, endMinute: 16 * 60, locationId: downtown.id, visitType: null },
      ]),
      ...[2, 4].map((weekday) => ({ staffId: nurse.id, weekday, startMinute: 9 * 60, endMinute: 12 * 60, locationId: null, visitType: "TELEHEALTH" as const })),
    ],
  })
  await prisma.practiceSettings.upsert({ where: { id: 1 }, create: { id: 1, copayCents: 2500 }, update: { copayCents: 2500 } })

  // A visit tomorrow morning so online check-in is open.
  const tomorrow = new Date(Date.now() + day)
  tomorrow.setHours(10, 0, 0, 0)
  await prisma.appointment.create({
    data: { patientId: first.id, providerId: clinician.id, providerName: clinician.name, dateTime: tomorrow, durationMinutes: 30, locationId: downtown.id, reason: "Blood pressure follow-up" },
  })

  // Signed SOAP note with a patient summary, plus an unsigned draft.
  await prisma.clinicalNote.create({
    data: {
      patientId: first.id, authorId: clinician.id, template: "SOAP", status: "SIGNED", signedAt: new Date(Date.now() - 14 * day), signedById: clinician.id, createdAt: new Date(Date.now() - 14 * day),
      subjective: "Follow-up for hypertension. Home readings 125–135/80–85. No headaches or chest pain. Taking lisinopril daily.",
      objective: "BP 132/84, HR 72, BMI 27.1. Heart regular, lungs clear.",
      assessment: "Essential hypertension, improving. Prediabetes (A1c 6.1).",
      plan: "Continue lisinopril 10 mg. Lipid panel and TSH ordered. Diet and walking 30 min/day. Follow up in 4 weeks.",
      patientSummary: "Your blood pressure is getting better. Keep taking lisinopril every day and keep logging your home readings. We ordered two blood tests: please don't eat for 12 hours before the lipid test. Aim for a 30-minute walk most days. See you in about 4 weeks.",
    },
  })
  await prisma.clinicalNote.create({
    data: { patientId: first.id, authorId: clinician.id, template: "PHONE", subjective: "Patient called asking whether to fast before the blood draw.", plan: "Advised 12-hour fast for the lipid panel; water is fine." },
  })

  await prisma.labOrder.create({
    data: { patientId: first.id, orderedById: clinician.id, tests: ["Lipid panel"], diagnosisCodes: ["I10"], instructions: "Fast for 12 hours before the draw (water is fine).", createdAt: new Date(Date.now() - 3 * day) },
  })
  await prisma.labOrder.create({
    data: { patientId: first.id, orderedById: clinician.id, tests: ["TSH"], diagnosisCodes: ["R53.83"], status: "COLLECTED", collectedAt: new Date(Date.now() - 9 * day), createdAt: new Date(Date.now() - 10 * day) },
  })

  await prisma.task.createMany({
    data: [
      { title: "Call Mark about his A1c trend", details: "A1c 6.1 → discuss diet and recheck in 3 months.", patientId: first.id, assigneeId: clinician.id, dueAt: new Date(Date.now() + day), createdById: clinician.id },
      { title: "Verify Lisa's new insurance card", patientId: lisa.id, assigneeRole: "FRONT_DESK", dueAt: new Date(Date.now() + 2 * day), createdById: clinician.id },
      { title: "TSH result overdue from lab", patientId: first.id, assigneeRole: "NURSE", urgent: true, status: "IN_PROGRESS", position: 1000, createdById: clinician.id },
      { title: "Prior authorization for cardiology referral", patientId: first.id, assigneeId: biller.id, status: "BLOCKED", details: "Waiting on Blue Shield to respond.", position: 1000, createdById: clinician.id },
      { title: "Restock flu vaccine fridge", assigneeRole: "NURSE", position: 2000, createdById: manager.id },
      { title: "Send November no-show report", assigneeId: manager.id, status: "DONE", completedAt: new Date(Date.now() - 2 * day), completedById: manager.id, createdById: admin.id },
    ],
  })

  // ── v4.3 workforce demo ────────────────────────────────────────────────────
  // Weekday shifts this week and next (practice time zone), last week's clocked hours (approved for
  // the front desk), and time-off requests in each state.
  const tz = process.env.PRACTICE_TIMEZONE ?? "America/New_York"
  const todayDay = dayOf(new Date(), tz)
  const thisMonday = mondayOf(todayDay)
  const at = (d: string, hour: number, minute = 0) => new Date(+dayStart(d, tz) + (hour * 60 + minute) * 60_000)
  const pattern: [number, number, number][] = [[clinician.id, 8, 17], [nurse.id, 7, 15], [frontDesk.id, 8, 16], [biller.id, 9, 17], [manager.id, 9, 17]]
  for (let w = -1; w <= 1; w++) {
    for (let i = 0; i < 5; i++) {
      const d = addDay(thisMonday, w * 7 + i)
      await prisma.shift.createMany({
        data: pattern.map(([staffId, start, end]) => ({ staffId, startsAt: at(d, start), endsAt: at(d, end), locationId: downtown.id, createdById: manager.id })),
      })
      // Clocked time for past days: a few minutes either side of the shift, 30 min lunch.
      if (d < todayDay) {
        await prisma.timeEntry.createMany({
          data: pattern.map(([staffId, start, end], k) => ({ staffId, clockIn: at(d, start, -3 + k), clockOut: at(d, end + (staffId === clinician.id && i === 2 ? 2 : 0), 4 - k), breakMinutes: 30 })),
        })
      }
    }
  }
  await prisma.timesheetApproval.create({ data: { staffId: frontDesk.id, weekStart: new Date(`${addDay(thisMonday, -7)}T00:00:00Z`), approvedById: manager.id } })
  const leave = (staffId: number, type: "PTO" | "SICK", start: string, end: string, status: "PENDING" | "APPROVED", reason?: string) =>
    prisma.leaveRequest.create({
      data: {
        staffId, type, startDate: new Date(`${start}T00:00:00Z`), endDate: new Date(`${end}T00:00:00Z`), days: workingDays(start, end), reason, status,
        ...(status === "APPROVED" && { decidedById: manager.id, decidedAt: new Date() }),
      },
    })
  await leave(frontDesk.id, "PTO", addDay(thisMonday, 21), addDay(thisMonday, 25), "PENDING", "Family trip")
  await leave(clinician.id, "PTO", addDay(thisMonday, 28), addDay(thisMonday, 29), "PENDING", "Conference")
  const approvedLeave = await leave(nurse.id, "PTO", addDay(thisMonday, 35), addDay(thisMonday, 36), "APPROVED")
  const off = await prisma.timeOff.create({ data: { staffId: nurse.id, startsAt: dayStart(addDay(thisMonday, 35), tz), endsAt: dayStart(addDay(thisMonday, 37), tz), reason: "PTO (approved)" } })
  await prisma.leaveRequest.update({ where: { id: approvedLeave.id }, data: { timeOffId: off.id } })

  // A patient upload waiting in the review queue (1×1 PNG).
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64")
  await prisma.document.create({ data: { patientId: lisa.id, filename: "insurance-card-front.png", mimeType: "image/png", size: png.length, category: "INSURANCE_CARD", data: png, uploadedByPatient: true } })

  // Lisa is Mark's caregiver (spouse): signed in as Lisa, she can switch to Mark's record.
  await prisma.patientProxy.create({ data: { patientId: first.id, proxyId: lisa.id, relationship: "Spouse", grantedById: clinician.id } })

  console.log(`Seeded ${data.users.length} patients and 6 staff (password Staff123!).`)
}

main()
  .catch((e) => { console.error(e); process.exit(1) })
  .finally(() => prisma.$disconnect())
