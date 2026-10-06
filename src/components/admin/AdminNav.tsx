"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import ThemeToggle from "@/components/shared/ThemeToggle"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import NewPatientForm from "./NewPatientForm"
import { ROLE_LABEL, type Role } from "@/config/roles"
import { Stethoscope, Plus, LogOut, UserCog } from "lucide-react"

export default function AdminNav({
  name, role, links,
}: { name: string; role: Role; links: { href: string; label: string }[] }) {
  const router = useRouter()
  const pathname = usePathname()
  const [open, setOpen] = useState(false)

  async function handleLogout() {
    await fetch("/api/admin/auth", { method: "DELETE" })
    router.push("/admin/login")
    router.refresh()
  }

  return (
    <>
      <header className="bg-card border-b border-border sticky top-0 z-50 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6 min-w-0">
            <Link href="/admin" className="flex items-center gap-2.5 flex-shrink-0">
              <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
                <Stethoscope className="w-4 h-4 text-white" />
              </div>
              <span className="font-bold text-foreground text-sm hidden sm:block">Mini EMR</span>
            </Link>
            <nav className="flex items-center gap-1 overflow-x-auto">
              {links.map((l) => {
                const active = l.href === "/admin" ? pathname === "/admin" || pathname.startsWith("/admin/patients") : pathname.startsWith(l.href)
                return (
                  <Link
                    key={l.href}
                    href={l.href}
                    className={`px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                      active ? "bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300" : "text-muted-foreground hover:text-foreground hover:bg-muted"
                    }`}
                  >
                    {l.label}
                  </Link>
                )
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              onClick={() => setOpen(true)}
              className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold px-3 sm:px-4 py-2 rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden md:inline">New Patient</span>
            </button>
            <Link
              href="/admin/account"
              className="hidden sm:flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-muted transition-colors"
              title="My account"
            >
              <UserCog className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm font-medium text-foreground max-w-32 truncate">{name}</span>
              <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300">
                {ROLE_LABEL[role]}
              </span>
            </Link>
            <ThemeToggle />
            <button
              onClick={handleLogout}
              aria-label="Sign out"
              className="inline-flex items-center gap-2 text-muted-foreground hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/15 text-sm font-medium px-3 py-2 rounded-lg transition-colors border border-border"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden lg:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <Dialog open={open} onOpenChange={(o) => setOpen(o)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add New Patient</DialogTitle>
          </DialogHeader>
          <NewPatientForm onSuccess={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
    </>
  )
}
