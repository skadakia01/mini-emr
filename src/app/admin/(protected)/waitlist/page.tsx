import { format } from "date-fns"
import { prisma } from "@/lib/prisma"
import { requireStaffPage } from "@/lib/staff-session"

export const dynamic = "force-dynamic"
export const metadata = { title: "Waitlist" }

export default async function WaitlistPage() {
  await requireStaffPage("waitlist:read")
  const rows = await prisma.waitlistSignup.findMany({ orderBy: { createdAt: "desc" } })
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <div className="mr-auto">
          <h1 className="text-2xl font-bold text-foreground">Waitlist</h1>
          <p className="text-sm text-muted-foreground mt-1">{rows.length} sign-up{rows.length === 1 ? "" : "s"} from the landing page.</p>
        </div>
        <a href="/api/waitlist" download className="rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium hover:bg-muted">Export CSV</a>
      </div>
      <div className="bg-card border border-border rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted text-left text-xs uppercase tracking-wide text-muted-foreground">
            <tr><th className="px-4 py-3">Email</th><th className="px-4 py-3">Organization</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Joined</th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.length === 0 && <tr><td colSpan={4} className="px-4 py-10 text-center text-muted-foreground">No sign-ups yet.</td></tr>}
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-2.5 font-medium text-foreground">{r.email}</td>
                <td className="px-4 py-2.5 text-foreground/80">{r.organization ?? "—"}</td>
                <td className="px-4 py-2.5 text-foreground/80">{r.role ?? "—"}</td>
                <td className="px-4 py-2.5 text-muted-foreground tabular-nums">{format(r.createdAt, "MMM d, yyyy")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
