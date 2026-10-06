import { requireStaffPage } from "@/lib/staff-session"
import VisitGate from "@/components/telehealth/VisitGate"

export const dynamic = "force-dynamic"
export const metadata = { title: "Video visit" }

export default async function StaffVisitPage({ params }: { params: Promise<{ room: string }> }) {
  await requireStaffPage("telehealth:join")
  return <VisitGate room={(await params).room} backHref="/admin/schedule" />
}
