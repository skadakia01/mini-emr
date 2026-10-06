import { PrismaClient } from "@prisma/client"
import bcrypt from "bcryptjs"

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
  await prisma.patient.deleteMany() // cascades appointments, prescriptions, allergies, tokens, requests
  await prisma.staff.deleteMany()
  await prisma.waitlistSignup.deleteMany()

  const staffPassword = await bcrypt.hash("Staff123!", 12)
  const [, clinician] = await Promise.all([
    prisma.staff.create({ data: { name: "Alex Admin", email: "admin@mini-emr.dev", role: "ADMIN", password: staffPassword } }),
    prisma.staff.create({ data: { name: "Dr. Casey Clinician", email: "clinician@mini-emr.dev", role: "CLINICIAN", password: staffPassword } }),
    prisma.staff.create({ data: { name: "Frankie FrontDesk", email: "frontdesk@mini-emr.dev", role: "FRONT_DESK", password: staffPassword } }),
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
    data: { patientId: first.id, authorId: clinician.id, body: "Initial intake. BP 128/82. Continue current medications; follow up in 4 weeks." },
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

  console.log(`Seeded ${data.users.length} patients and 3 staff (password Staff123!).`)
}

main()
  .catch((e) => { console.error(e); process.exit(1) })
  .finally(() => prisma.$disconnect())
