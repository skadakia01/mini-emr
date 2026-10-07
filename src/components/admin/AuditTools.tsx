"use client"

import { useState } from "react"
import { ShieldAlert, ShieldCheck } from "lucide-react"
import { apiFetch } from "@/lib/client-fetch"

type Result = { ok: true; checked: number } | { ok: false; checked: number; brokenAtId: number }

export default function AuditTools() {
  const [result, setResult] = useState<Result | null>(null)
  const [busy, setBusy] = useState(false)
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        onClick={async () => { setBusy(true); try { setResult((await apiFetch<{ data: Result }>("/api/audit/verify")).data) } finally { setBusy(false) } }}
        disabled={busy}
        className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium hover:bg-muted disabled:opacity-60"
      >
        <ShieldCheck className="w-4 h-4" /> {busy ? "Verifying…" : "Verify integrity"}
      </button>
      <a href="/api/audit/export" className="rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium hover:bg-muted">Export CSV</a>
      {result && (result.ok ? (
        <span role="status" className="inline-flex items-center gap-1.5 text-sm font-medium text-green-700 dark:text-green-300"><ShieldCheck className="w-4 h-4" /> Chain intact: {result.checked.toLocaleString()} entries verified</span>
      ) : (
        <span role="alert" className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-700 dark:text-red-300"><ShieldAlert className="w-4 h-4" /> Tampering detected at entry #{result.brokenAtId} (after {result.checked} good entries)</span>
      ))}
    </div>
  )
}
