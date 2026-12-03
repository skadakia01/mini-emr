"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { ArrowRight, CornerDownLeft, Plus, Search, User } from "lucide-react"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import type { NavItem } from "./AdminShell"

type Hit = { id: number; firstName: string; lastName: string; email: string; phone: string | null }
type Item = { key: string; label: string; hint?: string; icon: typeof User; run: () => void }

export default function CommandPalette({
  open, onOpenChange, nav, onNewPatient,
}: { open: boolean; onOpenChange: (o: boolean) => void; nav: NavItem[]; onNewPatient?: () => void }) {
  const router = useRouter()
  const [q, setQ] = useState("")
  const [hits, setHits] = useState<Hit[]>([])
  const [active, setActive] = useState(0)
  const listRef = useRef<HTMLUListElement>(null)

  // Debounced server-side patient search; aborts stale requests.
  useEffect(() => {
    if (!open || q.trim().length < 2) return
    const ctrl = new AbortController()
    const t = setTimeout(() => {
      fetch(`/api/patients?q=${encodeURIComponent(q.trim())}`, { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : { data: [] }))
        .then((j) => { setHits(j.data); setActive(0) })
        .catch(() => {})
    }, 150)
    return () => { clearTimeout(t); ctrl.abort() }
  }, [q, open])

  const go = (href: string) => { onOpenChange(false); router.push(href) }
  const term = q.trim().toLowerCase()
  const items: Item[] = [
    ...(term.length >= 2 ? hits : []).map((p) => ({
      key: `p${p.id}`, label: `${p.firstName} ${p.lastName}`, hint: p.email, icon: User, run: () => go(`/admin/patients/${p.id}`),
    })),
    ...nav
      .filter((n) => !term || n.label.toLowerCase().includes(term))
      .map((n) => ({ key: n.href, label: `Go to ${n.label}`, icon: ArrowRight, run: () => go(n.href) })),
    ...(onNewPatient && (!term || "new patient".includes(term)) ? [{ key: "new", label: "New patient", icon: Plus, run: onNewPatient }] : []),
  ]

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, items.length - 1)) }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
    else if (e.key === "Enter") { e.preventDefault(); items[active]?.run() }
  }

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" })
  }, [active])

  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) { setQ(""); setHits([]) } }}>
      <DialogContent className="sm:max-w-xl p-0 gap-0 overflow-hidden top-[20%] translate-y-0" showCloseButton={false}>
        <DialogTitle className="sr-only">Search</DialogTitle>
        <div className="flex items-center gap-2 border-b border-border px-4">
          <Search className="w-4 h-4 text-muted-foreground" />
          <input
            autoFocus
            value={q}
            onChange={(e) => { setQ(e.target.value); setActive(0) }}
            onKeyDown={onKeyDown}
            placeholder="Search patients by name, email or phone…"
            aria-label="Search"
            role="combobox"
            aria-expanded
            aria-controls="palette-list"
            aria-activedescendant={items[active] ? `palette-${items[active].key}` : undefined}
            className="h-12 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </div>
        <ul id="palette-list" ref={listRef} role="listbox" className="max-h-80 overflow-y-auto p-2">
          {items.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted-foreground">No results</li>}
          {items.map((it, i) => (
            <li
              key={it.key}
              id={`palette-${it.key}`}
              data-index={i}
              role="option"
              aria-selected={i === active}
              onMouseMove={() => setActive(i)}
              onClick={it.run}
              className={`flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm ${i === active ? "bg-primary/10 text-foreground" : "text-foreground/80"}`}
            >
              <it.icon className="w-4 h-4 text-muted-foreground" />
              <span className="font-medium">{it.label}</span>
              {it.hint && <span className="truncate text-xs text-muted-foreground">{it.hint}</span>}
              {i === active && <CornerDownLeft className="ml-auto w-3.5 h-3.5 text-muted-foreground" />}
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  )
}
