import { NextRequest } from "next/server"
import { subHours } from "date-fns"
import { Prisma } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { parseBody, rateLimit, tooManyRequests } from "@/lib/api"
import { telehealthAccess } from "@/lib/telehealth-access"
import { signalSchema } from "@/lib/validation"

type Ctx = { params: Promise<{ room: string }> }

// Long-poll-free mailbox: clients poll ?after=<lastId> about once a second during a call.
// ponytail: polling Postgres is fine for a handful of concurrent visits; switch to WebSockets/SSE at scale.
export async function GET(request: NextRequest, { params }: Ctx) {
  const room = (await params).room
  const access = await telehealthAccess(room)
  if ("error" in access) return Response.json({ error: access.error }, { status: access.status })
  const after = Number(request.nextUrl.searchParams.get("after") ?? 0) || 0
  const signals = await prisma.telehealthSignal.findMany({
    where: { room, id: { gt: after }, sender: { not: access.role }, createdAt: { gt: subHours(new Date(), 4) } },
    orderBy: { id: "asc" },
    take: 200,
  })
  const cursor = after ? null : await prisma.telehealthSignal.findFirst({ where: { room }, orderBy: { id: "desc" }, select: { id: true } })
  return Response.json({ data: signals, role: access.role, cursor: cursor?.id ?? null })
}

export async function POST(request: NextRequest, { params }: Ctx) {
  const room = (await params).room
  const access = await telehealthAccess(room)
  if ("error" in access) return Response.json({ error: access.error }, { status: access.status })
  if (!(await rateLimit(`signal:${room}:${access.role}`, 600, 60_000))) return tooManyRequests()
  const { data, error } = await parseBody(request, signalSchema)
  if (error) return error

  const signal = await prisma.telehealthSignal.create({
    data: { room, sender: access.role, type: data.type, payload: (data.payload ?? Prisma.JsonNull) as Prisma.InputJsonValue },
  })
  // Opportunistic cleanup of stale signaling rows (any room).
  if (signal.id % 50 === 0) await prisma.telehealthSignal.deleteMany({ where: { createdAt: { lt: subHours(new Date(), 6) } } })
  return Response.json({ data: { id: signal.id } }, { status: 201 })
}
