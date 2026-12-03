import Link from "next/link"
import { format, subDays } from "date-fns"
import { FileImage, FileText } from "lucide-react"
import type { Prisma } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { can, requireStaffPage } from "@/lib/staff-session"
import { patientSearchWhere } from "@/lib/search"
import { CATEGORIES, CATEGORY_LABEL, type Category } from "@/lib/documents"
import Pagination, { pageParam } from "@/components/shared/Pagination"
import DeleteDocumentButton from "@/components/documents/DeleteDocumentButton"
import ReviewDocumentButton from "@/components/documents/ReviewDocumentButton"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export const dynamic = "force-dynamic"
export const metadata = { title: "Documents" }

const PAGE_SIZE = 25
type SP = Promise<{ q?: string; category?: string; source?: string; status?: string; page?: string }>
const kb = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)

export default async function DocumentsPage({ searchParams }: { searchParams: SP }) {
  const staff = await requireStaffPage("document:read")
  const { q, category: rawCategory, source, status, page: raw } = await searchParams
  const page = pageParam(raw)
  const category = CATEGORIES.includes(rawCategory as Category) ? (rawCategory as Category) : undefined
  const term = q?.trim()

  const where: Prisma.DocumentWhereInput = {
    ...(category && { category }),
    ...(source === "patient" && { uploadedByPatient: true }),
    ...(source === "staff" && { uploadedByPatient: false }),
    ...(status === "review" && { uploadedByPatient: true, reviewedAt: null }),
    // Matches the patient (name / email / phone) or the filename.
    ...(term && { OR: [{ patient: patientSearchWhere(term) }, { filename: { contains: term, mode: "insensitive" } }] }),
  }
  const weekAgo = subDays(new Date(), 7)

  const [docs, total, byCategory, newFromPatients, needsReview] = await Promise.all([
    prisma.document.findMany({
      where,
      // Never pull the file bytes into a list.
      select: {
        id: true, filename: true, mimeType: true, size: true, category: true, createdAt: true, uploadedByPatient: true, uploadedByStaffId: true, reviewedAt: true, reviewedById: true,
        patient: { select: { id: true, firstName: true, lastName: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.document.count({ where }),
    prisma.document.groupBy({ by: ["category"], _count: true }),
    prisma.document.count({ where: { uploadedByPatient: true, createdAt: { gte: weekAgo } } }),
    prisma.document.count({ where: { uploadedByPatient: true, reviewedAt: null } }),
  ])
  const uploaderIds = [...new Set(docs.flatMap((d) => [d.uploadedByStaffId, d.reviewedById]).filter((id): id is number => id !== null))]
  const uploaders = new Map((await prisma.staff.findMany({ where: { id: { in: uploaderIds } }, select: { id: true, name: true } })).map((s) => [s.id, s.name]))
  const countOf = new Map(byCategory.map((c) => [c.category, c._count]))
  const all = byCategory.reduce((n, c) => n + c._count, 0)
  const canDelete = can(staff.role, "document:write")
  const select = "rounded-lg border border-border bg-card px-3 py-2 text-sm"
  const filtered = !!(term || category || source || status)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Documents</h1>
        <p className="text-sm text-muted-foreground mt-1">Every patient&apos;s documents in one place. Files patients upload (and forms they sign) wait under <strong>Needs review</strong> until someone marks them reviewed. Opening or downloading a file is recorded in the audit log.</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {([
          ["Needs review", needsReview, "/admin/documents?status=review"],
          ["All documents", all, null],
          ["Uploaded by patients this week", newFromPatients, null],
          ["Lab reports", countOf.get("LAB_REPORT") ?? 0, "/admin/documents?category=LAB_REPORT"],
        ] as const).map(([label, value, href]) => {
          const inner = (
            <>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{label}</p>
              <p className={`text-2xl font-bold mt-2 ${label === "Needs review" && value > 0 ? "text-amber-600 dark:text-amber-400" : "text-foreground"}`}>{value}</p>
            </>
          )
          return href
            ? <Link key={label} href={href} className="bg-card rounded-xl border border-border shadow-sm p-5 hover:bg-muted/50 transition-colors">{inner}</Link>
            : <div key={label} className="bg-card rounded-xl border border-border shadow-sm p-5">{inner}</div>
        })}
      </div>

      <form method="get" className="flex flex-wrap gap-2 items-center">
        <Input name="q" placeholder="Patient or file name" defaultValue={q} className="w-64" aria-label="Search" />
        <select name="category" defaultValue={category ?? ""} className={select} aria-label="Category">
          <option value="">All types</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]} ({countOf.get(c) ?? 0})</option>)}
        </select>
        <select name="status" defaultValue={status ?? ""} className={select} aria-label="Review status">
          <option value="">Any status</option>
          <option value="review">Needs review</option>
        </select>
        <select name="source" defaultValue={source ?? ""} className={select} aria-label="Uploaded by">
          <option value="">Anyone</option>
          <option value="patient">Patients</option>
          <option value="staff">Staff</option>
        </select>
        <Button type="submit" variant="outline">Filter</Button>
        {filtered && <Link href="/admin/documents"><Button type="button" variant="ghost">Clear</Button></Link>}
      </form>

      {docs.length === 0 ? (
        <p className="bg-card border border-border rounded-xl p-10 text-center text-sm text-muted-foreground">
          {filtered ? "No documents match these filters." : "No documents yet. They appear here when staff or patients upload them."}
        </p>
      ) : (
        <div className="bg-card border border-border rounded-xl shadow-sm overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-semibold">Document</th>
                <th className="px-4 py-3 font-semibold">Patient</th>
                <th className="px-4 py-3 font-semibold">Type</th>
                <th className="px-4 py-3 font-semibold">Uploaded</th>
                <th className="px-4 py-3 font-semibold">By</th>
                <th className="px-4 py-3 font-semibold">Review</th>
                <th className="px-4 py-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {docs.map((d) => {
                const Icon = d.mimeType.startsWith("image/") ? FileImage : FileText
                return (
                  <tr key={d.id} className="hover:bg-muted/50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <Icon className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                        <a href={`/api/documents/${d.id}?inline=1`} target="_blank" rel="noopener" className="font-medium text-foreground hover:underline truncate max-w-xs">{d.filename}</a>
                        <span className="text-xs text-muted-foreground flex-shrink-0">{kb(d.size)}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <Link href={`/admin/patients/${d.patient.id}`} className="text-primary hover:underline">{d.patient.firstName} {d.patient.lastName}</Link>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">{CATEGORY_LABEL[d.category]}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">{format(d.createdAt, "MMM d, yyyy h:mm a")}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {d.uploadedByPatient
                        ? <span className="rounded-full bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 px-2 py-0.5 text-xs font-medium">Patient</span>
                        : <span className="text-muted-foreground">{(d.uploadedByStaffId && uploaders.get(d.uploadedByStaffId)) ?? "Staff"}</span>}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-xs">
                      {!d.uploadedByPatient ? <span className="text-muted-foreground">—</span>
                        : d.reviewedAt ? <span className="text-muted-foreground">{(d.reviewedById && uploaders.get(d.reviewedById)) ?? "Staff"}, {format(d.reviewedAt, "MMM d")}</span>
                        : <span className="rounded-full bg-amber-50 dark:bg-amber-500/15 px-2 py-0.5 font-medium text-amber-700 dark:text-amber-300">Needs review</span>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        {canDelete && d.uploadedByPatient && !d.reviewedAt && <ReviewDocumentButton id={d.id} name={d.filename} />}
                        <a href={`/api/documents/${d.id}`} className="text-xs font-medium px-2.5 py-1.5 rounded-lg border border-border hover:bg-muted">Download</a>
                        {canDelete && <DeleteDocumentButton id={d.id} name={d.filename} />}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={page} pageSize={PAGE_SIZE} total={total} basePath="/admin/documents" params={{ q, category, source, status }} />
    </div>
  )
}
