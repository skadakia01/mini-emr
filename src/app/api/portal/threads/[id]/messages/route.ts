import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { getPatientFromSession } from "@/lib/auth-guard"
import { audit, parseBody, parseId } from "@/lib/api"
import { postMessage } from "@/lib/messaging"
import { messageSchema } from "@/lib/validation"

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const patient = await getPatientFromSession()
  if (!patient) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const id = parseId((await params).id)
  // Ownership: the thread must belong to this patient.
  const owned = id ? await prisma.messageThread.count({ where: { id, patientId: patient.id } }) : 0
  if (!owned) return Response.json({ error: "Conversation not found" }, { status: 404 })
  const { data, error } = await parseBody(request, messageSchema)
  if (error) return error

  const message = await postMessage(id!, "PATIENT", data.body)
  await audit(patient.actor, "CREATE", "Message", message.id, patient.viaProxy ? { forPatientId: patient.id } : undefined)
  return Response.json({ data: message }, { status: 201 })
}
