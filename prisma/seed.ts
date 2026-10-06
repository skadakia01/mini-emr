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

  console.log(`Seeded ${data.users.length} patients and 3 staff (password Staff123!).`)
}

main()
  .catch((e) => { console.error(e); process.exit(1) })
  .finally(() => prisma.$disconnect())
