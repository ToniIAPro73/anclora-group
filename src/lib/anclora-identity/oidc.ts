import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { isGroupRole, type GroupRole } from '@/lib/group-access'
import { getSessionSecret } from '@/lib/group-session-token'

export const IDENTITY_CLIENT_ID = 'anclora-group'
export const OIDC_STATE_COOKIE = 'anclora_group_oidc_state'
export const AUTH_METHOD_COOKIE = 'anclora_group_auth_method'
export const IDENTITY_STATE_TTL_SECONDS = 600

export function isAncloraIdentityEnabled(): boolean {
  return process.env.ANCLORA_IDENTITY_ENABLED === 'true'
}

export function getIdentityConfig(requestUrl: string) {
  const issuer = (process.env.ANCLORA_IDENTITY_ISSUER_URL || 'https://anclora-identity.anclora.com').replace(/\/$/, '')
  const clientId = (process.env.ANCLORA_IDENTITY_CLIENT_ID || IDENTITY_CLIENT_ID).trim()
  const clientSecret = (process.env.ANCLORA_IDENTITY_CLIENT_SECRET || '').trim()
  const origin = new URL(requestUrl).origin
  const redirectUri = (
    process.env.ANCLORA_IDENTITY_REDIRECT_URI || `${origin}/api/auth/anclora-identity/callback`
  ).trim()
  const stateSecret = (
    process.env.ANCLORA_IDENTITY_SESSION_SECRET?.trim() || getSessionSecret()
  ).trim()
  const configured = Boolean(clientSecret && stateSecret && issuer && clientId && redirectUri)
  return { issuer, clientId, clientSecret, redirectUri, stateSecret, origin, configured }
}

export function pkcePair() {
  const verifier = randomBytes(32).toString('base64url')
  const challenge = createHash('sha256').update(verifier).digest('base64url')
  return { verifier, challenge }
}

export function signOidcState(payload: Record<string, unknown>, secret: string): string {
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url')
  const sig = createHmac('sha256', secret).update(encoded).digest('base64url')
  return `${encoded}.${sig}`
}

export function verifyOidcState(token: string, secret: string): Record<string, unknown> | null {
  const [encoded, sig] = token.split('.')
  if (!encoded || !sig) return null
  const expected = createHmac('sha256', secret).update(encoded).digest('base64url')
  const a = Buffer.from(sig)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  try {
    const data = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as Record<string, unknown>
    if (typeof data.exp === 'number' && data.exp < Date.now()) return null
    return data
  } catch {
    return null
  }
}

export function decodeJwtPayload(jwt: string): Record<string, unknown> | null {
  const parts = jwt.split('.')
  if (parts.length !== 3 || !parts[1]) return null
  try {
    return JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as Record<string, unknown>
  } catch {
    return null
  }
}

export function verifyIdTokenClaims(
  idToken: string | undefined,
  expected: { issuer: string; clientId: string; nonce: string; sub?: string },
): boolean {
  if (!idToken) return false
  const payload = decodeJwtPayload(idToken)
  if (!payload) return false
  const iss = typeof payload.iss === 'string' ? payload.iss.replace(/\/$/, '') : ''
  if (iss !== expected.issuer.replace(/\/$/, '')) return false
  const aud = payload.aud
  const audOk = aud === expected.clientId || (Array.isArray(aud) && aud.includes(expected.clientId))
  if (!audOk) return false
  if (payload.nonce !== expected.nonce) return false
  if (typeof payload.exp !== 'number' || payload.exp * 1000 < Date.now() - 30_000) return false
  if (expected.sub && payload.sub !== expected.sub) return false
  return true
}

/**
 * Resolves a local GroupRole strictly from verified Identity claims:
 * 1. GROUP_OWNER platform role -> 'group-admin'
 * 2. Explicit ANCLORA_GROUP_IDENTITY_ROLE_MAP_JSON keyed by opaque `sub` (never by email).
 * Unknown subjects fail closed (returns null).
 */
export function resolveGroupRoleFromIdentity(params: {
  sub: string
  platformRoles: string[]
  roleMapJson?: string | undefined
}): GroupRole | null {
  if (params.platformRoles.includes('GROUP_OWNER')) return 'group-admin'
  const raw = params.roleMapJson ?? process.env.ANCLORA_GROUP_IDENTITY_ROLE_MAP_JSON
  if (!raw?.trim()) return null
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>
    if (!parsed || typeof parsed !== 'object') return null
    const mapped = parsed[params.sub]
    return isGroupRole(mapped) ? mapped : null
  } catch {
    return null
  }
}

export function buildIdentityLogoutUrl(requestUrl: string): string {
  const { issuer, clientId, origin } = getIdentityConfig(requestUrl)
  const endUrl = new URL(`${issuer}/session/end`)
  endUrl.searchParams.set('client_id', clientId)
  endUrl.searchParams.set('post_logout_redirect_uri', `${origin}/`)
  return endUrl.toString()
}
