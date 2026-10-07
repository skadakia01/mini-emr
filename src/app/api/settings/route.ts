import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, requireStaff } from "@/lib/api"
import { settingsSchema } from "@/lib/validation"

export async function PATCH(request: NextRequest) {
  const { staff, denied } = await requireStaff("settings:manage")
  if (denied) return denied
  const { data, error } = await parseBody(request, settingsSchema)
  if (error) return error
  await prisma.practiceSettings.upsert({ where: { id: 1 }, create: { id: 1, ...data }, update: data })
  await audit(actorOf(staff), "UPDATE", "PracticeSettings", 1, { fields: Object.keys(data) })
  return Response.json({ ok: true })
}
