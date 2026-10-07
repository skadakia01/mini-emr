import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { actorOf, audit, requireStaff } from "@/lib/api"
import { sniffMime } from "@/lib/documents"

// Public: the logo appears on statements and isn't sensitive.
export async function GET() {
  const s = await prisma.practiceSettings.findUnique({ where: { id: 1 }, select: { logo: true, logoMime: true, updatedAt: true } })
  if (!s?.logo || !s.logoMime) return new Response(null, { status: 404 })
  return new Response(new Uint8Array(s.logo), {
    headers: { "Content-Type": s.logoMime, "Cache-Control": "public, max-age=300", "X-Content-Type-Options": "nosniff" },
  })
}

export async function POST(request: NextRequest) {
  const { staff, denied } = await requireStaff("settings:manage")
  if (denied) return denied
  const file = (await request.formData()).get("file")
  if (!(file instanceof File) || file.size === 0) return Response.json({ error: "No file uploaded" }, { status: 400 })
  if (file.size > 512 * 1024) return Response.json({ error: "Logos must be 512 KB or smaller" }, { status: 400 })
  const bytes = new Uint8Array(await file.arrayBuffer())
  const mime = sniffMime(bytes)
  if (!mime?.startsWith("image/")) return Response.json({ error: "Use a PNG, JPEG or WebP image" }, { status: 400 })
  await prisma.practiceSettings.upsert({ where: { id: 1 }, create: { id: 1, logo: bytes, logoMime: mime }, update: { logo: bytes, logoMime: mime } })
  await audit(actorOf(staff), "UPLOAD_LOGO", "PracticeSettings", 1)
  return Response.json({ ok: true })
}

export async function DELETE() {
  const { staff, denied } = await requireStaff("settings:manage")
  if (denied) return denied
  await prisma.practiceSettings.updateMany({ where: { id: 1 }, data: { logo: null, logoMime: null } })
  await audit(actorOf(staff), "DELETE_LOGO", "PracticeSettings", 1)
  return Response.json({ ok: true })
}
