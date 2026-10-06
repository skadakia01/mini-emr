import { prisma } from "@/lib/prisma"

export const dynamic = "force-dynamic"

// For uptime monitors / load balancers.
export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`
    return Response.json({ status: "ok" })
  } catch {
    return Response.json({ status: "error", db: "unreachable" }, { status: 503 })
  }
}
