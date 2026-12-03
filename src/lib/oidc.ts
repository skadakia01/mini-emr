import { createHash, randomBytes } from "node:crypto"

// Staff single sign-on with any OpenID Connect provider (Google Workspace, Microsoft Entra ID,
// Okta, Auth0, Keycloak…): authorization code flow with PKCE, state and nonce.
// Staff accounts are matched by verified email and must already exist and be active here;
// SSO never creates accounts or changes roles.

export const ssoEnabled = () => !!(process.env.OIDC_ISSUER && process.env.OIDC_CLIENT_ID && process.env.OIDC_CLIENT_SECRET)
export const ssoLabel = () => process.env.OIDC_LABEL || "single sign-on"
export const SSO_STATE_COOKIE = "sso_state"

type Discovery = { issuer: string; authorization_endpoint: string; token_endpoint: string; userinfo_endpoint: string }
let cached: { at: number; doc: Discovery } | null = null

export async function discovery(): Promise<Discovery> {
  if (cached && Date.now() - cached.at < 60 * 60_000) return cached.doc
  const issuer = process.env.OIDC_ISSUER!.replace(/\/$/, "")
  const res = await fetch(`${issuer}/.well-known/openid-configuration`, { signal: AbortSignal.timeout(5000) })
  if (!res.ok) throw new Error(`OIDC discovery failed: ${res.status}`)
  const doc = (await res.json()) as Discovery
  cached = { at: Date.now(), doc }
  return doc
}

export const redirectUri = () => `${(process.env.NEXTAUTH_URL ?? "http://localhost:3000").replace(/\/$/, "")}/api/admin/sso/callback`

export function newAuthRequest() {
  const verifier = randomBytes(32).toString("base64url")
  return {
    state: randomBytes(16).toString("base64url"),
    nonce: randomBytes(16).toString("base64url"),
    verifier,
    challenge: createHash("sha256").update(verifier).digest("base64url"),
  }
}

/** Claims from an ID token's payload. The token came straight from the provider's token endpoint over
 *  TLS, so per OIDC Core 3.1.3.7 the TLS server validation stands in for signature validation;
 *  we still check issuer, audience, expiry and nonce. */
export function idTokenClaims(idToken: string) {
  const payload = idToken.split(".")[1]
  if (!payload) throw new Error("Malformed ID token")
  return JSON.parse(Buffer.from(payload, "base64url").toString()) as { iss: string; aud: string | string[]; exp: number; nonce?: string; email?: string; email_verified?: boolean }
}

export function checkClaims(c: ReturnType<typeof idTokenClaims>, expected: { issuer: string; clientId: string; nonce: string }, now = Date.now()) {
  const aud = Array.isArray(c.aud) ? c.aud : [c.aud]
  if (c.iss.replace(/\/$/, "") !== expected.issuer.replace(/\/$/, "")) return "issuer mismatch"
  if (!aud.includes(expected.clientId)) return "audience mismatch"
  if (c.exp * 1000 < now) return "token expired"
  if (c.nonce !== expected.nonce) return "nonce mismatch"
  return null
}
