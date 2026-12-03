import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, parseId, requireStaff } from "@/lib/api"
import { insuranceUpdateSchema } from "@/lib/validation"

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { staff, denied } = await requireStaff("billing:write")
  if (denied) return denied
  const id = parseId((await params).id)
  const { data, error } = await parseBody(request, insuranceUpdateSchema)
  if (error) return error
  const { count } = id ? await prisma.insurancePolicy.updateMany({ where: { id }, data }) : { count: 0 }
  if (!count) return Response.json({ error: "Policy not found" }, { status: 404 })
  await audit(actorOf(staff), "UPDATE", "InsurancePolicy", id)
  return Response.json({ ok: true })
}
