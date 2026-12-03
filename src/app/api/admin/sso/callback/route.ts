import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { audit } from "@/lib/api"
import { SSO_STATE_COOKIE, checkClaims, discovery, idTokenClaims, redirectUri, ssoEnabled } from "@/lib/oidc"
import { openValue, safeEqual } from "@/lib/staff-token"
import { setStaffSessionCookie } from "@/lib/staff-session"
import { CLEAR_LOCKOUT, isLocked } from "@/lib/lockout"

const base = () => (process.env.NEXTAUTH_URL ?? "http://localhost:3000").replace(/\/$/, "")
const fail = (reason: string) => NextResponse.redirect(`${base()}/admin/login?sso=${reason}`)

export async function GET(request: NextRequest) {
  if (!ssoEnabled()) return fail("off")
  const q = request.nextUrl.searchParams
  const saved = openValue<{ state: string; nonce: string; verifier: string }>(request.cookies.get(SSO_STATE_COOKIE)?.value)
  if (!saved || !q.get("state") || !safeEqual(q.get("state")!, saved.state) || !q.get("code")) return fail("expired")

  const d = await discovery()
  const tokenRes = await fetch(d.token_endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code", code: q.get("code")!, redirect_uri: redirectUri(),
      client_id: process.env.OIDC_CLIENT_ID!, client_secret: process.env.OIDC_CLIENT_SECRET!, code_verifier: saved.verifier,
    }),
    signal: AbortSignal.timeout(10_000),
  })
  if (!tokenRes.ok) {
    console.error("[sso] token exchange failed", tokenRes.status)
    return fail("error")
  }
  const tokens = (await tokenRes.json()) as { id_token?: string; access_token?: string }
  if (!tokens.id_token) return fail("error")
  const claims = idTokenClaims(tokens.id_token)
  const problem = checkClaims(claims, { issuer: d.issuer, clientId: process.env.OIDC_CLIENT_ID!, nonce: saved.nonce })
  if (problem) {
    console.error("[sso] rejected ID token:", problem)
    return fail("error")
  }

  // Prefer userinfo for the email (some providers omit it from the ID token).
  let email = claims.email
  let verified = claims.email_verified
  if ((!email || verified === undefined) && tokens.access_token && d.userinfo_endpoint) {
    const info = (await (await fetch(d.userinfo_endpoint, { headers: { Authorization: `Bearer ${tokens.access_token}` } })).json()) as { email?: string; email_verified?: boolean }
    email ??= info.email
    verified ??= info.email_verified
  }
  // Entra ID doesn't send email_verified; trust it only when OIDC_TRUST_UNVERIFIED_EMAIL=true.
  if (!email || (verified === false || (verified === undefined && process.env.OIDC_TRUST_UNVERIFIED_EMAIL !== "true"))) return fail("unverified")

  const staff = await prisma.staff.findUnique({ where: { email: email.toLowerCase() } })
  if (!staff || !staff.active) {
    await audit("anonymous", "LOGIN_FAILED_SSO", "StaffSession", staff?.id, { reason: "no active staff account" })
    return fail("nouser")
  }
  if (isLocked(staff)) return fail("locked")
  if (staff.failedLogins > 0) await prisma.staff.update({ where: { id: staff.id }, data: CLEAR_LOCKOUT })
  await audit(`staff:${staff.id}`, "LOGIN_SSO", "StaffSession", staff.id)

  // The session cookie is SameSite=Strict, and this request arrived cross-site from the provider, so a
  // plain redirect wouldn't carry it. A same-site page that navigates on does.
  const res = new NextResponse(`<!doctype html><meta http-equiv="refresh" content="0;url=/admin"><title>Signing in…</title><p>Signing you in… <a href="/admin">Continue</a></p>`, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  })
  setStaffSessionCookie(res, staff.id)
  res.cookies.delete({ name: SSO_STATE_COOKIE, path: "/api/admin/sso" })
  return res
}
