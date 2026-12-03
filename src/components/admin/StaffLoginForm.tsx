"use client"

import { useState } from "react"
import Link from "next/link"
import { Stethoscope, Lock, Mail, Eye, EyeOff, KeyRound, Loader2, Shield } from "lucide-react"

const SSO_ERRORS: Record<string, string> = {
  nouser: "There's no active staff account for that email. Ask your administrator to add you.",
  unverified: "Your identity provider didn't confirm your email address.",
  expired: "The sign-in took too long or was started in another tab. Please try again.",
  locked: "This account is temporarily locked. Try again later or ask an admin to unlock it.",
  error: "Single sign-on failed. Please try again or contact your administrator.",
  off: "Single sign-on isn't set up for this practice.",
}

export default function StaffLoginForm({ sso, ssoError, idle }: { sso: string | null; ssoError?: string; idle?: boolean }) {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [code, setCode] = useState("")
  const [needs2fa, setNeeds2fa] = useState(false)
  const [showPass, setShowPass] = useState(false)
  const [error, setError] = useState(ssoError ? SSO_ERRORS[ssoError] ?? SSO_ERRORS.error : "")
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    setLoading(true)
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, ...(needs2fa && { code }) }),
      })
      if (res.ok) {
        // Full page load on purpose: guarantees the new session cookie is sent and no stale RSC cache is reused.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.href = "/admin"
      } else {
        const json = await res.json().catch(() => ({}))
        if (json.needs2fa) {
          // Password was right; second step.
          if (needs2fa) setError(json.error)
          setNeeds2fa(true)
          setCode("")
        } else {
          setError([403, 423, 429].includes(res.status) ? json.error : "Incorrect email or password. Please try again.")
        }
      }
    } catch {
      setError("Something went wrong. Try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex">
      {/* Left panel */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 flex-col justify-between p-12">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-500 rounded-xl flex items-center justify-center">
            <Stethoscope className="w-5 h-5 text-white" />
          </div>
          <div className="flex items-center gap-2">
            <span className="font-bold text-white text-lg">Mini EMR</span>
            <span className="text-xs bg-indigo-500/30 text-indigo-300 font-semibold px-2 py-0.5 rounded-full border border-indigo-500/30">
              Admin
            </span>
          </div>
        </div>

        <div>
          <div className="w-16 h-16 bg-indigo-500/20 border border-indigo-500/30 rounded-2xl flex items-center justify-center mb-6">
            <Shield className="w-8 h-8 text-indigo-400" />
          </div>
          <h2 className="text-3xl font-bold text-white mb-3">Staff Portal</h2>
          <p className="text-indigo-200 text-base leading-relaxed max-w-sm">
            Secure access to manage patients, appointments, and prescriptions across your practice.
          </p>

          <div className="mt-8 space-y-3">
            {[
              "Manage all patient records",
              "Schedule & edit appointments",
              "Track prescription refills",
              "Role-based access for your whole team",
            ].map((item) => (
              <div key={item} className="flex items-center gap-3">
                <div className="w-1.5 h-1.5 bg-indigo-400 rounded-full flex-shrink-0" />
                <span className="text-indigo-200 text-sm">{item}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="text-indigo-500 text-xs">Protected admin access · Mini EMR</p>
      </div>

      {/* Right panel */}
      <div className="flex-1 flex items-center justify-center p-8 bg-card">
        <div className="w-full max-w-sm">
          <div className="lg:hidden flex items-center gap-3 mb-10">
            <div className="w-9 h-9 bg-indigo-600 rounded-xl flex items-center justify-center">
              <Stethoscope className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-foreground">Mini EMR Admin</span>
          </div>

          <div className="mb-8">
            <h1 className="text-2xl font-bold text-foreground mb-1">Staff sign in</h1>
            <p className="text-muted-foreground text-sm">Sign in with your staff account</p>
          </div>

          {idle && !error && (
            <div role="status" className="mb-5 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-100 dark:border-amber-500/30 text-sm text-amber-800 dark:text-amber-300">
              You were signed out after a period of inactivity to protect patient information.
            </div>
          )}

          {sso && (
            <>
              {/* Plain link: the SSO flow is full-page redirects. */}
              <a
                href="/api/admin/sso/start"
                className="w-full mb-5 inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-card hover:bg-muted px-4 py-3 text-sm font-semibold text-foreground transition-colors"
              >
                <KeyRound className="w-4 h-4" /> Sign in with {sso}
              </a>
              <div className="mb-5 flex items-center gap-3 text-xs text-muted-foreground"><div className="h-px flex-1 bg-border" /> or use your password <div className="h-px flex-1 bg-border" /></div>
            </>
          )}

          {error && (
            <div role="alert" className="mb-5 p-3.5 rounded-xl bg-red-50 dark:bg-red-500/15 border border-red-100 dark:border-red-500/30 flex items-center gap-3">
              <div className="w-5 h-5 bg-red-500 rounded-full flex items-center justify-center flex-shrink-0">
                <span className="text-white text-xs font-bold">!</span>
              </div>
              <p className="text-red-700 dark:text-red-300 text-sm">{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="staff-email" className="block text-sm font-semibold text-foreground/80 mb-2">Email</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  id="staff-email"
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@clinic.com"
                  required
                  autoFocus
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-border focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-sm transition-all bg-muted focus:bg-card"
                />
              </div>
            </div>
            <div>
              <label htmlFor="staff-password" className="block text-sm font-semibold text-foreground/80 mb-2">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  id="staff-password"
                  autoComplete="current-password"
                  type={showPass ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                  className="w-full pl-10 pr-11 py-3 rounded-xl border border-border focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-sm transition-all bg-muted focus:bg-card"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  aria-label={showPass ? "Hide password" : "Show password"}
                  className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 inline-flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground/70 transition-colors"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {needs2fa && (
              <div>
                <label htmlFor="staff-code" className="block text-sm font-semibold text-foreground/80 mb-2">Authentication code</label>
                <input
                  id="staff-code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoFocus
                  maxLength={6}
                  placeholder="123456"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  className="w-full px-4 py-3 rounded-xl border border-border focus:outline-none focus:ring-2 focus:ring-indigo-500 text-lg font-mono tracking-[0.4em] text-center bg-muted focus:bg-card"
                />
                <p className="mt-2 text-xs text-muted-foreground">Open your authenticator app and enter the current 6-digit code.</p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !email || !password || (needs2fa && code.length !== 6)}
              className="w-full bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-3 px-4 rounded-xl transition-colors flex items-center justify-center gap-2 text-sm shadow-sm shadow-indigo-200"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Signing in…
                </>
              ) : (
                "Sign in"
              )}
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-border text-center">
            <p className="text-xs text-muted-foreground">
              For patient access,{" "}
              <Link href="/login" className="text-indigo-600 hover:text-indigo-700 font-semibold transition-colors">
                go to the patient portal
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
