"use client"

import { Printer } from "lucide-react"

export default function PrintButton() {
  return (
    <button onClick={() => window.print()} className="print:hidden inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium hover:bg-muted">
      <Printer className="w-4 h-4" /> Print / save as PDF
    </button>
  )
}
