import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { getPatientFromSession } from "@/lib/auth-guard"
import { audit, parseBody, rateLimit, tooManyRequests } from "@/lib/api"
import { scoreScreening, SCREENINGS } from "@/lib/screenings"
import { sendPush, staffIdsWith } from "@/lib/push"
import { screeningSchema } from "@/lib/validation"

export async function POST(request: NextRequest) {
  const patient = await getPatientFromSession()
  if (!patient) return Response.json({ error: "Unauthorized" }, { status: 401 })
  if (!rateLimit(`screening:${patient.id}`, 10, 60 * 60_000)) return tooManyRequests()
  const { data, error } = await parseBody(request, screeningSchema)
  if (error) return error
  if (data.answers.length !== SCREENINGS[data.type].questions.length) {
    return Response.json({ error: "Please answer every question" }, { status: 400 })
  }

  const { score, severity, safetyFlag } = scoreScreening(data.type, data.answers)
  const screening = await prisma.screening.create({ data: { patientId: patient.id, type: data.type, answers: data.answers, score } })
  await audit(`patient:${patient.id}`, "CREATE", "Screening", screening.id)

  if (safetyFlag) {
    // Escalate: an unread staff thread (visible in the inbox) + a push to clinicians. Patient sees crisis resources client-side.
    const thread = await prisma.messageThread.create({
      data: {
        patientId: patient.id,
        subject: "⚠️ Safety follow-up: PHQ-9 item 9 positive",
        unreadByStaff: true,
        messages: {
          create: {
            sender: "PATIENT",
            body: `[Automated] ${patient.firstName} ${patient.lastName} answered item 9 (thoughts of self-harm) with a non-zero response on a PHQ-9 (total ${score}, ${severity}). Please follow up today.`,
          },
        },
      },
    })
    await sendPush({ staffIds: await staffIdsWith(["ADMIN", "CLINICIAN", "NURSE"]) }, {
      title: "Urgent: patient safety follow-up",
      body: "A screening needs same-day review.",
      url: `/admin/inbox/${thread.id}`,
      tag: `safety-${thread.id}`,
    })
    await audit("system", "SAFETY_ESCALATION", "Screening", screening.id)
  }
  return Response.json({ data: { score, severity, safetyFlag } }, { status: 201 })
}
