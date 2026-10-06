"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { signOut } from "next-auth/react"
import { Calendar, FileHeart, HeartPulse, House, LogOut, MessagesSquare, Pill } from "lucide-react"
import ThemeToggle from "@/components/shared/ThemeToggle"
import { BRAND } from "@/config/brand"

const LINKS = [
  { href: "/dashboard", label: "Home", icon: House },
  { href: "/appointments", label: "Visits", icon: Calendar },
  { href: "/prescriptions", label: "Meds", icon: Pill },
  { href: "/health", label: "Health", icon: FileHeart },
  { href: "/messages", label: "Messages", icon: MessagesSquare },
]

export default function PortalNav({ firstName, lastName, unread }: { firstName: string; lastName: string; unread: number }) {
  const pathname = usePathname()
  const initials = `${firstName[0]}${lastName[0]}`.toUpperCase()
  const active = (href: string) => pathname === href || pathname.startsWith(href + "/")

  return (
    <>
      <header className="print:hidden bg-card/90 backdrop-blur border-b border-border sticky top-0 z-50">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex items-center justify-between h-14 sm:h-16 gap-3">
          <Link href="/dashboard" className="flex items-center gap-2.5 flex-shrink-0">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
              <HeartPulse className="w-4 h-4 text-primary-foreground" />
            </div>
            <span className="font-bold text-foreground text-sm">{BRAND.name}</span>
          </Link>

          <nav className="hidden md:flex items-center gap-1" aria-label="Main">
            {LINKS.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                aria-current={active(href) ? "page" : undefined}
                className={`relative flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  active(href) ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground hover:bg-muted"
                }`}
              >
                <Icon className="w-4 h-4" /> {label}
                {href === "/messages" && unread > 0 && <span className="rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground">{unread}</span>}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-1">
            <ThemeToggle />
            <Link
              href="/profile"
              aria-label="Profile"
              className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${active("/profile") ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : ""} bg-primary text-primary-foreground`}
            >
              {initials}
            </Link>
            <button
              onClick={() => signOut({ callbackUrl: "/login" })}
              aria-label="Sign out"
              className="p-2 text-muted-foreground hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/15 rounded-lg transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile: native-style bottom tab bar */}
      <nav
        aria-label="Main"
        className="print:hidden md:hidden fixed bottom-0 inset-x-0 z-50 border-t border-border bg-card/95 backdrop-blur pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="grid grid-cols-5">
          {LINKS.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link
                href={href}
                aria-current={active(href) ? "page" : undefined}
                className={`relative flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${active(href) ? "text-primary" : "text-muted-foreground"}`}
              >
                <Icon className="w-5 h-5" />
                {label}
                {href === "/messages" && unread > 0 && (
                  <span className="absolute top-1 left-1/2 ml-2 rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground">{unread}</span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  )
}
