import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseId, requireStaff } from "@/lib/api"

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { staff, denied } = await requireStaff("clinical:write")
  if (denied) return denied
  const id = parseId((await params).id)
  const { count } = id ? await prisma.immunization.deleteMany({ where: { id } }) : { count: 0 }
  if (!count) return Response.json({ error: "Immunization not found" }, { status: 404 })
  await audit(actorOf(staff), "DELETE", "Immunization", id)
  return Response.json({ data: { deleted: true } })
}
