import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, requireStaff } from "@/lib/api"
import { postMessage } from "@/lib/messaging"
import { staffThreadSchema } from "@/lib/validation"

// Staff starts a conversation with a patient.
export async function POST(request: NextRequest) {
  const { staff, denied } = await requireStaff("message:write")
  if (denied) return denied
  const { data, error } = await parseBody(request, staffThreadSchema)
  if (error) return error

  const patient = await prisma.patient.findUnique({ where: { id: data.patientId }, select: { id: true } })
  if (!patient) return Response.json({ error: "Patient not found" }, { status: 404 })
  const thread = await prisma.messageThread.create({ data: { patientId: patient.id, subject: data.subject } })
  await postMessage(thread.id, { staffId: staff.id }, data.body)
  await audit(actorOf(staff), "CREATE", "MessageThread", thread.id)
  return Response.json({ data: thread }, { status: 201 })
}
