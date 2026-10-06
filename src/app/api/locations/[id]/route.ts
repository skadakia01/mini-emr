import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, parseId, requireStaff } from "@/lib/api"
import { locationUpdateSchema } from "@/lib/validation"

// No DELETE: past appointments reference locations. Deactivate instead.
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { staff, denied } = await requireStaff("location:manage")
  if (denied) return denied
  const id = parseId((await params).id)
  const { data, error } = await parseBody(request, locationUpdateSchema)
  if (error) return error
  const { count } = id ? await prisma.location.updateMany({ where: { id }, data }) : { count: 0 }
  if (!count) return Response.json({ error: "Location not found" }, { status: 404 })
  await audit(actorOf(staff), "UPDATE", "Location", id)
  return Response.json({ ok: true })
}
