import { NextResponse } from "next/server"
import { SSO_STATE_COOKIE, discovery, newAuthRequest, redirectUri, ssoEnabled } from "@/lib/oidc"
import { sealValue } from "@/lib/staff-token"

export async function GET() {
  if (!ssoEnabled()) return NextResponse.redirect(new URL("/admin/login?sso=off", process.env.NEXTAUTH_URL ?? "http://localhost:3000"))
  const req = newAuthRequest()
  const d = await discovery()
  const url = new URL(d.authorization_endpoint)
  url.search = new URLSearchParams({
    response_type: "code",
    client_id: process.env.OIDC_CLIENT_ID!,
    redirect_uri: redirectUri(),
    scope: "openid email profile",
    state: req.state,
    nonce: req.nonce,
    code_challenge: req.challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString()
  const res = NextResponse.redirect(url)
  // Lax (not Strict): the provider redirects back cross-site with a top-level GET.
  res.cookies.set(SSO_STATE_COOKIE, sealValue({ state: req.state, nonce: req.nonce, verifier: req.verifier }, 600), {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 600, path: "/api/admin/sso",
  })
  return res
}
