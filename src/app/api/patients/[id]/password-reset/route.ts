import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseId, requireStaff } from "@/lib/api"
import { issuePasswordReset } from "@/lib/password-reset"

// Staff can send a reset link but never see or set the patient's new password.
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { staff, denied } = await requireStaff("patient:write")
  if (denied) return denied
  const id = parseId((await params).id)
  const patient = id ? await prisma.patient.findUnique({ where: { id }, select: { id: true, email: true, firstName: true } }) : null
  if (!patient) return Response.json({ error: "Patient not found" }, { status: 404 })

  await issuePasswordReset(patient)
  await audit(actorOf(staff), "SEND_PASSWORD_RESET", "Patient", patient.id)
  return Response.json({ data: { sent: true } })
}
