import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, requireStaff } from "@/lib/api"
import { hashPassword } from "@/lib/passwords"
import { staffCreateSchema } from "@/lib/validation"

const select = { id: true, name: true, email: true, role: true, active: true, createdAt: true } as const

export async function GET() {
  const { denied } = await requireStaff("staff:manage")
  if (denied) return denied
  return Response.json({ data: await prisma.staff.findMany({ select, orderBy: { name: "asc" } }) })
}

export async function POST(request: NextRequest) {
  const { staff, denied } = await requireStaff("staff:manage")
  if (denied) return denied
  const { data, error } = await parseBody(request, staffCreateSchema)
  if (error) return error

  try {
    const created = await prisma.staff.create({ data: { ...data, password: await hashPassword(data.password) }, select })
    await audit(actorOf(staff), "CREATE", "Staff", created.id)
    return Response.json({ data: created }, { status: 201 })
  } catch (e) {
    if ((e as { code?: string })?.code === "P2002") return Response.json({ error: "Email already exists" }, { status: 409 })
    throw e
  }
}
