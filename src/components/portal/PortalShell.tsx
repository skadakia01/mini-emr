"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { signOut } from "next-auth/react"
import {
  Brain, Calendar, FileHeart, FolderOpen, HeartPulse, House, LogOut, Menu, MessageSquarePlus, MessagesSquare, Pill, Receipt, X,
} from "lucide-react"
import ThemeToggle from "@/components/shared/ThemeToggle"
import { BRAND } from "@/config/brand"

const NAV = [
  { href: "/dashboard", label: "Home", icon: House },
  { href: "/appointments", label: "Visits", icon: Calendar },
  { href: "/prescriptions", label: "Medications", icon: Pill },
  { href: "/health", label: "Health record", icon: FileHeart },
  { href: "/messages", label: "Messages", icon: MessagesSquare },
  { href: "/screenings", label: "Check-ins", icon: Brain },
  { href: "/documents", label: "Documents", icon: FolderOpen },
  { href: "/billing", label: "Billing", icon: Receipt },
]

export default function PortalShell({ firstName, lastName, unread, children }: { firstName: string; lastName: string; unread: number; children: React.ReactNode }) {
  const pathname = usePathname()
  const [drawer, setDrawer] = useState(false)
  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/")
  const initials = `${firstName[0]}${lastName[0]}`.toUpperCase()

  const sidebar = (
    <div className="flex h-full flex-col">
      <Link href="/dashboard" className="flex items-center gap-2.5 px-5 h-16 flex-shrink-0" onClick={() => setDrawer(false)}>
        <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
          <HeartPulse className="w-4 h-4 text-primary-foreground" />
        </div>
        <span className="font-bold text-foreground">{BRAND.name}</span>
      </Link>
      <nav className="mt-2 flex-1 space-y-0.5 px-3 overflow-y-auto" aria-label="Main">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = isActive(href)
          const badge = href === "/messages" ? unread : 0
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
          <span className="w-7 h-7 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-[11px] font-bold flex-shrink-0">{initials}</span>
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground truncate">{firstName} {lastName}</p>
            <p className="text-xs text-muted-foreground">My profile</p>
          </div>
        </Link>
        <div className="flex items-center gap-1 px-1">
          <ThemeToggle />
          <button
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="ml-auto inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/15 transition-colors"
          >
            <LogOut className="w-4 h-4" /> Sign out
          </button>
        </div>
      </div>
    </div>
  )

  const current = NAV.find((n) => isActive(n.href))?.label ?? (isActive("/profile") || isActive("/access-log") ? "My profile" : "")

  return (
    <div className="min-h-screen bg-background lg:pl-64 print:pl-0 print:bg-white print:min-h-0">
      <aside className="hidden lg:block print:hidden fixed inset-y-0 left-0 w-64 border-r border-border bg-card">{sidebar}</aside>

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

      <header className="print:hidden sticky top-0 z-40 flex h-16 items-center gap-3 border-b border-border bg-background/80 backdrop-blur px-4 sm:px-6">
        <button onClick={() => setDrawer(true)} aria-label="Open menu" className="lg:hidden p-2 -ml-2 rounded-lg hover:bg-muted relative">
          <Menu className="w-5 h-5" />
          {unread > 0 && <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-primary" aria-label={`${unread} unread`} />}
        </button>
        <span className="text-sm font-medium text-muted-foreground truncate">{current}</span>
        <Link
          href="/messages"
          className="ml-auto inline-flex items-center gap-2 bg-primary hover:opacity-90 text-primary-foreground text-sm font-semibold px-3 sm:px-4 py-2 rounded-lg transition-opacity"
        >
          <MessageSquarePlus className="w-4 h-4" /> <span className="hidden sm:inline">Message care team</span>
        </Link>
      </header>

      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-8 print:p-0 print:max-w-none">{children}</main>
    </div>
  )
}
