import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { getPatientFromSession } from "@/lib/auth-guard"
import { audit, parseBody, rateLimit, tooManyRequests } from "@/lib/api"
import { postMessage } from "@/lib/messaging"
import { patientThreadSchema } from "@/lib/validation"

export async function POST(request: NextRequest) {
  const patient = await getPatientFromSession()
  if (!patient) return Response.json({ error: "Unauthorized" }, { status: 401 })
  if (!(await rateLimit(`new-thread:${patient.id}`, 10, 60 * 60_000))) return tooManyRequests()
  const { data, error } = await parseBody(request, patientThreadSchema)
  if (error) return error

  const thread = await prisma.messageThread.create({ data: { patientId: patient.id, subject: data.subject } })
  await postMessage(thread.id, "PATIENT", data.body)
  await audit(patient.actor, "CREATE", "MessageThread", thread.id, patient.viaProxy ? { forPatientId: patient.id } : undefined)
  return Response.json({ data: thread }, { status: 201 })
}
