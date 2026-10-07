import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"
import { actorOf, audit, parseId, requireStaff } from "@/lib/api"

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { staff, denied } = await requireStaff("billing:read")
  if (denied) return denied
  const id = parseId((await params).id)
  const claim = id ? await prisma.claim.findUnique({ where: { id }, select: { id: true, x12: true, controlNumber: true } }) : null
  if (!claim?.x12) return Response.json({ error: "Claim not found" }, { status: 404 })
  await audit(actorOf(staff), "DOWNLOAD_837", "Claim", claim.id)
  return new Response(claim.x12, {
    headers: { "Content-Type": "application/edi-x12", "Content-Disposition": `attachment; filename="${claim.controlNumber}.837p.x12"` },
  })
}
