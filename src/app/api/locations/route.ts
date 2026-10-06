import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, requireStaff } from "@/lib/api"
import { locationSchema } from "@/lib/validation"

export async function GET() {
  const { denied } = await requireStaff("patient:read")
  if (denied) return denied
  return Response.json({ data: await prisma.location.findMany({ orderBy: { name: "asc" } }) })
}

export async function POST(request: NextRequest) {
  const { staff, denied } = await requireStaff("location:manage")
  if (denied) return denied
  const { data, error } = await parseBody(request, locationSchema)
  if (error) return error
  const location = await prisma.location.create({ data })
  await audit(actorOf(staff), "CREATE", "Location", location.id)
  return Response.json({ data: location }, { status: 201 })
}
