import { format } from "date-fns"
import { Download, HardDrive, ShieldCheck } from "lucide-react"
import { prisma } from "@/lib/prisma"
import { requireStaffPage } from "@/lib/staff-session"
import RestoreForm from "@/components/admin/RestoreForm"

export const dynamic = "force-dynamic"
export const metadata = { title: "Backups" }

const mb = (n: number) => `${(n / 1024 / 1024).toFixed(2)} MB`

export default async function BackupsPage() {
  await requireStaffPage("backup:manage")
  const [history, staff] = await Promise.all([
    prisma.backupRecord.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
    prisma.staff.findMany({ select: { id: true, name: true } }),
  ])
  const who = new Map(staff.map((s) => [s.id, s.name]))
  const keyOk = (process.env.ENCRYPTION_KEY?.length ?? 0) >= 32
  const card = "bg-card border border-border rounded-xl shadow-sm p-5"

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Backups</h1>
        <p className="text-sm text-muted-foreground mt-1">Full, encrypted copies of every patient record, appointment, bill and audit entry.</p>
      </div>
      {!keyOk && <p role="alert" className="rounded-xl border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 p-4 text-sm text-red-800 dark:text-red-200">Set <code>ENCRYPTION_KEY</code> (32+ characters) before creating backups.</p>}

      <div className="grid gap-4 md:grid-cols-2">
        <section className={card}>
          <h2 className="flex items-center gap-2 text-sm font-semibold"><Download className="w-4 h-4" /> Download a backup now</h2>
          <p className="mt-2 text-sm text-muted-foreground">Encrypted with AES-256 using this deployment&apos;s <code>ENCRYPTION_KEY</code>. Keep that key in your password manager: without it the file can&apos;t be opened, by you or anyone else.</p>
          <a href="/api/backups" className={`mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground ${keyOk ? "" : "pointer-events-none opacity-50"}`}>
            <Download className="w-4 h-4" /> Download encrypted backup
          </a>
        </section>
        <section className={card}>
          <h2 className="flex items-center gap-2 text-sm font-semibold"><HardDrive className="w-4 h-4" /> Automatic nightly backups</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            With the Docker deployment, the <code>backup</code> service runs <code>pg_dump</code> every night and keeps 14 days (configurable).
            Copy that volume off-site, e.g. to S3 with versioning, for disaster recovery.
          </p>
          <p className="mt-2 text-xs text-muted-foreground">On managed Postgres (Neon, RDS, Supabase), turn on the provider&apos;s point-in-time recovery as well.</p>
        </section>
      </div>

      <section className={card}>
        <h2 className="text-sm font-semibold text-red-700 dark:text-red-300">Restore from a backup</h2>
        <p className="mt-1 mb-4 text-sm text-muted-foreground">Replaces <strong>all</strong> current data with the backup&apos;s. It must come from a deployment at the same version and encrypted with the same key. Download a fresh backup first.</p>
        <RestoreForm />
      </section>

      <section className="bg-card border border-border rounded-xl shadow-sm overflow-x-auto">
        <h2 className="px-5 py-4 border-b border-border text-sm font-semibold flex items-center gap-2"><ShieldCheck className="w-4 h-4" /> History</h2>
        <table className="w-full text-sm">
          <thead className="bg-muted text-left text-xs uppercase tracking-wide text-muted-foreground">
            <tr><th className="px-4 py-2.5">When</th><th className="px-4 py-2.5">Type</th><th className="px-4 py-2.5">By</th><th className="px-4 py-2.5">Size</th><th className="px-4 py-2.5">Records</th><th className="px-4 py-2.5">SHA-256</th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {history.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">No backups yet.</td></tr>}
            {history.map((h) => (
              <tr key={h.id}>
                <td className="px-4 py-2.5 whitespace-nowrap">{format(h.createdAt, "MMM d, yyyy HH:mm")}</td>
                <td className="px-4 py-2.5"><span className={`text-xs font-semibold rounded-full px-2 py-0.5 ${h.kind === "RESTORE" ? "bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300" : "bg-muted"}`}>{h.kind === "RESTORE" ? "Restore" : "Export"}</span></td>
                <td className="px-4 py-2.5">{who.get(h.staffId) ?? `staff:${h.staffId}`}</td>
                <td className="px-4 py-2.5 tabular-nums">{mb(h.sizeBytes)}</td>
                <td className="px-4 py-2.5 tabular-nums">{Object.values(h.counts as Record<string, number>).reduce((a, b) => a + b, 0).toLocaleString()}</td>
                <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground" title={h.sha256}>{h.sha256.slice(0, 12)}…</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  )
}
