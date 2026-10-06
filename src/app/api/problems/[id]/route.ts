import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, parseId, requireStaff } from "@/lib/api"
import { problemUpdateSchema } from "@/lib/validation"

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { staff, denied } = await requireStaff("clinical:write")
  if (denied) return denied
  const id = parseId((await params).id)
  const { data, error } = await parseBody(request, problemUpdateSchema)
  if (error) return error

  const { count } = id
    ? await prisma.problem.updateMany({
        where: { id },
        data: { status: data.status, resolvedAt: data.status === "RESOLVED" ? new Date() : null },
      })
    : { count: 0 }
  if (!count) return Response.json({ error: "Problem not found" }, { status: 404 })
  await audit(actorOf(staff), data.status === "RESOLVED" ? "RESOLVE" : "REACTIVATE", "Problem", id)
  return Response.json({ data: { status: data.status } })
}
