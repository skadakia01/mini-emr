import { getPatientFromSession } from "@/lib/auth-guard"

export async function GET() {
  const patient = await getPatientFromSession()
  if (!patient) return Response.json({ error: "Unauthorized" }, { status: 401 })
  return Response.json({ data: patient })
}
