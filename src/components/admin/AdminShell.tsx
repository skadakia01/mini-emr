"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  BarChart3, BriefcaseBusiness, CalendarClock, CalendarDays, CalendarRange, DatabaseBackup, FlaskConical, ListTodo, FolderOpen, Settings, ClipboardList, Inbox, MapPin, Receipt, LayoutDashboard, LogOut, Menu, Plus, Rocket, Search, ShieldCheck, Stethoscope, UserCog, Users, X,
} from "lucide-react"
import ThemeToggle from "@/components/shared/ThemeToggle"
import CommandPalette from "./CommandPalette"
import IdleGuard from "@/components/shared/IdleGuard"
import ClockButton from "@/components/workforce/ClockButton"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import NewPatientForm from "./NewPatientForm"
import { ROLE_LABEL, type Role } from "@/config/roles"
import { BRAND } from "@/config/brand"

const ICONS = {
  dashboard: LayoutDashboard, patients: Users, schedule: CalendarDays, inbox: Inbox,
  documents: FolderOpen, tasks: ListTodo, availability: CalendarClock, labs: FlaskConical, mySchedule: CalendarRange, workforce: BriefcaseBusiness,
  staff: ShieldCheck, audit: ClipboardList, waitlist: Rocket, billing: Receipt, reports: BarChart3, locations: MapPin, backups: DatabaseBackup, settings: Settings,
}
export type NavItem = { href: string; label: string; icon: keyof typeof ICONS; badge?: number }

export default function AdminShell({ name, role, nav, canAddPatient, idleMinutes, clockedInAt, children }: { name: string; role: Role; nav: NavItem[]; canAddPatient: boolean; idleMinutes: number; clockedInAt: string | null; children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const [drawer, setDrawer] = useState(false)
  const [palette, setPalette] = useState(false)
  const [newPatient, setNewPatient] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setPalette((o) => !o)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const isActive = (href: string) =>
    href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(href + "/")

  async function logout() {
    await fetch("/api/admin/auth", { method: "DELETE" })
    router.push("/admin/login")
    router.refresh()
  }

  const sidebar = (
    <div className="flex h-full flex-col">
      <Link href="/admin" className="flex items-center gap-2.5 px-5 h-16 flex-shrink-0" onClick={() => setDrawer(false)}>
        <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
          <Stethoscope className="w-4 h-4 text-primary-foreground" />
        </div>
        <span className="font-bold text-foreground">{BRAND.name}</span>
      </Link>
      <div className="px-3">
        <button
          onClick={() => { setDrawer(false); setPalette(true) }}
          className="w-full flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <Search className="w-4 h-4" /> Search…
          <kbd className="ml-auto rounded border border-border px-1.5 text-[10px] font-medium">⌘K</kbd>
        </button>
      </div>
      <nav className="mt-4 flex-1 space-y-0.5 px-3 overflow-y-auto" aria-label="Main">
        {nav.map(({ href, label, icon, badge }) => {
          const Icon = ICONS[icon]
          const active = isActive(href)
          return (
            <Link
              key={href}
              href={href}
              onClick={() => setDrawer(false)}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                active ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
              {!!badge && (
                <span className="ml-auto rounded-full bg-primary px-1.5 min-w-5 text-center text-[11px] font-bold text-primary-foreground">{badge}</span>
              )}
            </Link>
          )
        })}
      </nav>
      <div className="border-t border-border p-3 space-y-1">
        <Link
          href="/admin/account"
          onClick={() => setDrawer(false)}
          className={`flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-muted transition-colors ${isActive("/admin/account") ? "bg-muted" : ""}`}
        >
          <UserCog className="w-4 h-4 text-muted-foreground" />
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground truncate">{name}</p>
            <p className="text-xs text-muted-foreground">{ROLE_LABEL[role]}</p>
          </div>
        </Link>
        <div className="flex items-center gap-1 px-1">
          <ThemeToggle />
          <button onClick={logout} className="ml-auto inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/15 transition-colors">
            <LogOut className="w-4 h-4" /> Sign out
          </button>
        </div>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-background lg:pl-64 print:pl-0 print:bg-white print:min-h-0">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground">Skip to main content</a>
      {/* Desktop sidebar */}
      <aside className="hidden lg:block print:hidden fixed inset-y-0 left-0 w-64 border-r border-border bg-card">{sidebar}</aside>

      {/* Mobile drawer */}
      {drawer && (
        <div className="lg:hidden fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDrawer(false)} aria-hidden />
          <aside className="absolute inset-y-0 left-0 w-72 bg-card shadow-xl" aria-label="Navigation">
            <button onClick={() => setDrawer(false)} aria-label="Close menu" className="absolute right-3 top-4 p-2 rounded-lg hover:bg-muted">
              <X className="w-4 h-4" />
            </button>
            {sidebar}
          </aside>
        </div>
      )}

      {/* Top bar */}
      <header className="print:hidden sticky top-0 z-40 flex h-16 items-center gap-3 border-b border-border bg-background/80 backdrop-blur px-4 sm:px-6">
        <button onClick={() => setDrawer(true)} aria-label="Open menu" className="lg:hidden p-2 -ml-2 rounded-lg hover:bg-muted">
          <Menu className="w-5 h-5" />
        </button>
        <button
          onClick={() => setPalette(true)}
          className="flex-1 max-w-md flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <Search className="w-4 h-4" /> <span className="truncate">Search patients or jump to…</span>
          <kbd className="ml-auto hidden sm:inline rounded border border-border px-1.5 text-[10px] font-medium">⌘K</kbd>
        </button>
        <span className="ml-auto"><ClockButton clockedInAt={clockedInAt} /></span>
        {canAddPatient && (
          <button
            onClick={() => setNewPatient(true)}
            className="inline-flex items-center gap-2 bg-primary hover:opacity-90 text-primary-foreground text-sm font-semibold px-3 sm:px-4 py-2 rounded-lg transition-opacity"
          >
            <Plus className="w-4 h-4" /> <span className="hidden sm:inline">New patient</span>
          </button>
        )}
      </header>

      <main id="main" tabIndex={-1} className="mx-auto max-w-7xl px-4 sm:px-6 py-8 print:p-0 print:max-w-none focus:outline-none">{children}</main>
      <IdleGuard minutes={idleMinutes} kind="staff" />

      <CommandPalette open={palette} onOpenChange={setPalette} nav={nav} onNewPatient={canAddPatient ? () => { setPalette(false); setNewPatient(true) } : undefined} />
      <Dialog open={newPatient} onOpenChange={(o) => setNewPatient(o)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader><DialogTitle>Add New Patient</DialogTitle></DialogHeader>
          <NewPatientForm onSuccess={() => setNewPatient(false)} />
        </DialogContent>
      </Dialog>
    </div>
  )
}
