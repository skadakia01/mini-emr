import { prisma } from "@/lib/prisma"
import { can, requireStaffPage } from "@/lib/staff-session"
import { PAGE_SIZE, patientSearchWhere } from "@/lib/search"
import PatientTable from "@/components/admin/PatientTable"
import Pagination, { pageParam } from "@/components/shared/Pagination"

export const dynamic = "force-dynamic"
export const metadata = { title: "Patients" }

export default async function PatientsPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const staff = await requireStaffPage("patient:read")
  const { q, page: raw } = await searchParams
  const page = pageParam(raw)
  const where = patientSearchWhere(q)
  const [patients, total] = await Promise.all([
    prisma.patient.findMany({
      where,
      select: {
        id: true, firstName: true, lastName: true, email: true, dateOfBirth: true, phone: true, createdAt: true,
        _count: { select: { appointments: true, prescriptions: true } },
      },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.patient.count({ where }),
  ])
  return (
    <div className="space-y-2">
      <PatientTable patients={JSON.parse(JSON.stringify(patients))} q={q ?? ""} canAdd={can(staff.role, "patient:write")} />
      <Pagination page={page} pageSize={PAGE_SIZE} total={total} basePath="/admin/patients" params={{ q }} />
    </div>
  )
}
