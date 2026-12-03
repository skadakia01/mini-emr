"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { signOut } from "next-auth/react"
import { toast } from "sonner"
import {
  Brain, Calendar, ClipboardSignature, FileHeart, FolderOpen, HeartPulse, House, LogOut, Menu, MessageSquarePlus, MessagesSquare, Pill, Receipt, UsersRound, X,
} from "lucide-react"
import ThemeToggle from "@/components/shared/ThemeToggle"
import IdleGuard from "@/components/shared/IdleGuard"
import { apiFetch } from "@/lib/client-fetch"
import { BRAND } from "@/config/brand"

const NAV = [
  { href: "/dashboard", key: "home", icon: House },
  { href: "/appointments", key: "visits", icon: Calendar },
  { href: "/prescriptions", key: "meds", icon: Pill },
  { href: "/health", key: "health", icon: FileHeart },
  { href: "/messages", key: "messages", icon: MessagesSquare },
  { href: "/forms", key: "forms", icon: ClipboardSignature },
  { href: "/screenings", key: "checkins", icon: Brain },
  { href: "/documents", key: "documents", icon: FolderOpen },
  { href: "/billing", key: "billing", icon: Receipt },
] as const

export type ShellLabels = Record<(typeof NAV)[number]["key"] | "profile" | "signOut" | "messageTeam" | "openMenu" | "closeMenu" | "skip" | "viewing" | "myRecord" | "switchBack", string>

type Props = {
  firstName: string; lastName: string; unread: number; formsDue: number; locale: string; labels: ShellLabels
  /** The signed-in person (differs from firstName/lastName while acting as a caregiver). */
  account: { id: number; name: string }
  /** The record being viewed (the account's own id unless acting as a caregiver). */
  recordId: number
  records: { id: number; name: string; relationship: string }[]
  proxyBanner: string | null
  children: React.ReactNode
}

export default function PortalShell({ firstName, lastName, unread, formsDue, locale, labels, account, recordId, records, proxyBanner, children }: Props) {
  const pathname = usePathname()
  const router = useRouter()
  const [drawer, setDrawer] = useState(false)
  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/")
  const initials = `${firstName[0]}${lastName[0]}`.toUpperCase()

  useEffect(() => {
    if (!drawer) return
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false)
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [drawer])

  async function switchTo(patientId: number | null) {
    try {
      await apiFetch("/api/portal/acting-as", "POST", { patientId })
      setDrawer(false)
      router.push("/dashboard")
      router.refresh()
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  const sidebar = (
    <div className="flex h-full flex-col">
      <Link href="/dashboard" className="flex items-center gap-2.5 px-5 h-16 flex-shrink-0" onClick={() => setDrawer(false)}>
        <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
          <HeartPulse className="w-4 h-4 text-primary-foreground" />
        </div>
        <span className="font-bold text-foreground">{BRAND.name}</span>
      </Link>

      {records.length > 0 && (
        <div className="px-3 pb-2">
          <label htmlFor="record-switch" className="flex items-center gap-1.5 px-1 pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"><UsersRound className="w-3.5 h-3.5" /> {labels.viewing}</label>
          <select
            id="record-switch"
            value={recordId === account.id ? "self" : String(recordId)}
            onChange={(e) => switchTo(e.target.value === "self" ? null : Number(e.target.value))}
            className="w-full rounded-lg border border-border bg-background px-2 py-2 text-sm"
          >
            <option value="self">{account.name} ({labels.myRecord})</option>
            {records.map((r) => <option key={r.id} value={r.id}>{r.name} · {r.relationship}</option>)}
          </select>
        </div>
      )}

      <nav className="mt-2 flex-1 space-y-0.5 px-3 overflow-y-auto" aria-label="Main">
        {NAV.map(({ href, key, icon: Icon }) => {
          const active = isActive(href)
          const badge = href === "/messages" ? unread : href === "/forms" ? formsDue : 0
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
              <Icon className="w-4 h-4" aria-hidden />
              {labels[key]}
              {badge > 0 && (
                <span className="ml-auto rounded-full bg-primary px-1.5 min-w-5 text-center text-[11px] font-bold text-primary-foreground">{badge}</span>
              )}
            </Link>
          )
        })}
      </nav>
      <div className="border-t border-border p-3 space-y-1">
        <Link
          href="/profile"
          onClick={() => setDrawer(false)}
          className={`flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-muted transition-colors ${isActive("/profile") || isActive("/access-log") ? "bg-muted" : ""}`}
        >
          <span className="w-7 h-7 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-[11px] font-bold flex-shrink-0" aria-hidden>{initials}</span>
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground truncate">{firstName} {lastName}</p>
            <p className="text-xs text-muted-foreground">{labels.profile}</p>
          </div>
        </Link>
        <div className="flex items-center gap-1 px-1">
          <ThemeToggle />
          <button
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="ml-auto inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/15 transition-colors"
          >
            <LogOut className="w-4 h-4" aria-hidden /> {labels.signOut}
          </button>
        </div>
      </div>
    </div>
  )

  const current = NAV.find((n) => isActive(n.href))
  const currentLabel = current ? labels[current.key] : isActive("/profile") || isActive("/access-log") ? labels.profile : ""

  return (
    <div lang={locale} className="min-h-screen bg-background lg:pl-64 print:pl-0 print:bg-white print:min-h-0">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground">{labels.skip}</a>
      <aside className="hidden lg:block print:hidden fixed inset-y-0 left-0 w-64 border-r border-border bg-card">{sidebar}</aside>

      {drawer && (
        <div className="lg:hidden fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDrawer(false)} aria-hidden />
          <aside className="absolute inset-y-0 left-0 w-72 bg-card shadow-xl">
            <button onClick={() => setDrawer(false)} aria-label={labels.closeMenu} className="absolute right-3 top-4 p-2 rounded-lg hover:bg-muted">
              <X className="w-4 h-4" />
            </button>
            {sidebar}
          </aside>
        </div>
      )}

      <header className="print:hidden sticky top-0 z-40 flex h-16 items-center gap-3 border-b border-border bg-background/80 backdrop-blur px-4 sm:px-6">
        <button onClick={() => setDrawer(true)} aria-label={labels.openMenu} aria-expanded={drawer} className="lg:hidden p-2 -ml-2 rounded-lg hover:bg-muted relative">
          <Menu className="w-5 h-5" />
          {unread > 0 && <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-primary" aria-hidden />}
        </button>
        <span className="text-sm font-medium text-muted-foreground truncate">{currentLabel}</span>
        <Link
          href="/messages"
          className="ml-auto inline-flex items-center gap-2 bg-primary hover:opacity-90 text-primary-foreground text-sm font-semibold px-3 sm:px-4 py-2 rounded-lg transition-opacity"
        >
          <MessageSquarePlus className="w-4 h-4" aria-hidden /> <span className="hidden sm:inline">{labels.messageTeam}</span>
        </Link>
      </header>

      {proxyBanner && (
        <div role="status" className="print:hidden flex flex-wrap items-center gap-3 border-b border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 px-4 sm:px-6 py-2.5 text-sm text-amber-900 dark:text-amber-200">
          <UsersRound className="w-4 h-4" aria-hidden /> {proxyBanner}
          <button onClick={() => switchTo(null)} className="ml-auto font-semibold underline">{labels.switchBack}</button>
        </div>
      )}

      <main id="main" tabIndex={-1} className="mx-auto max-w-7xl px-4 sm:px-6 py-8 print:p-0 print:max-w-none focus:outline-none">{children}</main>
      <IdleGuard minutes={30} kind="patient" />
    </div>
  )
}
