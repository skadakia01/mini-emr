import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseId, requireStaff } from "@/lib/api"

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { staff, denied } = await requireStaff("patient:write")
  if (denied) return denied
  const id = parseId((await params).id) ?? 0
  const { count } = await prisma.patientProxy.updateMany({ where: { id, revokedAt: null }, data: { revokedAt: new Date() } })
  if (!count) return Response.json({ error: "Not found" }, { status: 404 })
  await audit(actorOf(staff), "REVOKE_PROXY", "PatientProxy", id)
  return Response.json({ data: { revoked: true } })
}
