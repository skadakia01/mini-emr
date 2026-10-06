import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseBody, parseId, requireStaff } from "@/lib/api"
import { postMessage } from "@/lib/messaging"
import { messageSchema } from "@/lib/validation"

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { staff, denied } = await requireStaff("message:write")
  if (denied) return denied
  const id = parseId((await params).id)
  const exists = id ? await prisma.messageThread.count({ where: { id } }) : 0
  if (!exists) return Response.json({ error: "Conversation not found" }, { status: 404 })
  const { data, error } = await parseBody(request, messageSchema)
  if (error) return error

  const message = await postMessage(id!, { staffId: staff.id }, data.body)
  await audit(actorOf(staff), "CREATE", "Message", message.id)
  return Response.json({ data: message }, { status: 201 })
}
