import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, parseId, requireStaff } from "@/lib/api"
import { refillDecisionSchema } from "@/lib/validation"
import { notifyPatient } from "@/lib/notify"

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { staff, denied } = await requireStaff("refill:decide")
  if (denied) return denied
  const id = parseId((await params).id)
  const { data, error } = await parseBody(request, refillDecisionSchema)
  if (error) return error

  // Only PENDING requests can be decided; the where clause makes this race-safe.
  const { count } = id
    ? await prisma.refillRequest.updateMany({
        where: { id, status: "PENDING" },
        data: { status: data.status, decidedById: staff.id, decidedAt: new Date() },
      })
    : { count: 0 }
  if (!count) return Response.json({ error: "Request not found or already decided" }, { status: 409 })
  await audit(actorOf(staff), data.status, "RefillRequest", id)
  const req = await prisma.refillRequest.findUnique({ where: { id: id! }, select: { prescription: { select: { patientId: true } } } })
  if (req) await notifyPatient(req.prescription.patientId, { push: { title: "Refill request update", body: "Your care team responded to your refill request.", url: "/prescriptions" }, sms: "Your care team responded to your refill request." })
  return Response.json({ data: { status: data.status } })
}
