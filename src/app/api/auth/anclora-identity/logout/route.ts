import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { clearGroupSession } from '@/lib/group-auth'
import { AUTH_METHOD_COOKIE, buildIdentityLogoutUrl } from '@/lib/anclora-identity/oidc'

export async function POST(request: Request) {
  await clearGroupSession()
  const store = await cookies()
  const hadIdentity = store.get(AUTH_METHOD_COOKIE)?.value === 'identity'
  store.delete(AUTH_METHOD_COOKIE)

  return NextResponse.json({
    ok: true,
    identityLogoutUrl: hadIdentity ? buildIdentityLogoutUrl(request.url) : null,
  })
}
