import { requirePatient } from "@/lib/auth-guard"
import VisitGate from "@/components/telehealth/VisitGate"

export const dynamic = "force-dynamic"
export const metadata = { title: "Video visit" }

export default async function PatientVisitPage({ params }: { params: Promise<{ room: string }> }) {
  await requirePatient()
  return <VisitGate room={(await params).room} backHref="/appointments" />
}
