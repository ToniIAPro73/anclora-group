import Image from 'next/image'
import { ShieldCheck } from 'lucide-react'
import { redirect } from 'next/navigation'
import { GroupLegalFooter } from '@/components/group/GroupLegalFooter'
import { GroupLoginForm } from '@/components/group/GroupLoginForm'
import { isAncloraIdentityEnabled } from '@/lib/anclora-identity/oidc'
import { getGroupSession } from '@/lib/group-auth'
import { withBasePath } from '@/lib/group-base-path'
import { getGroupMessages } from '@/lib/group-ui'

const IDENTITY_ERROR_MESSAGES: Record<string, string> = {
  membership_required: 'Tu identidad no tiene acceso autorizado a Anclora Group.',
  retry: 'La sesión de autenticación caducó o no es válida. Inténtalo de nuevo.',
  exchange: 'No se pudo completar el intercambio con Anclora Identity.',
  unavailable: 'Anclora Identity no está disponible en este momento.',
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams?: Promise<{ identity_error?: string }>
}) {
  const session = await getGroupSession()
  if (session) redirect('/workspace')
  const ui = getGroupMessages()
  const params = searchParams ? await searchParams : {}
  const identityEnabled = isAncloraIdentityEnabled()
  const identityError = params.identity_error
    ? IDENTITY_ERROR_MESSAGES[params.identity_error] ?? IDENTITY_ERROR_MESSAGES.unavailable
    : null

  if (identityEnabled) {
    return (
      <main
        className="group-page"
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 16,
          background:
            'radial-gradient(circle at top, rgba(212, 175, 55, 0.14), transparent 42%), linear-gradient(135deg, #0b0e14 0%, #111622 100%)',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: 460,
            minHeight: 560,
            borderRadius: 24,
            border: '1px solid rgba(212, 175, 55, 0.24)',
            background: 'rgba(15, 20, 30, 0.88)',
            boxShadow: '0 32px 80px -40px rgba(212, 175, 55, 0.42)',
            backdropFilter: 'blur(20px)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            padding: '24px 28px',
            gap: 16,
            textAlign: 'center',
          }}
        >
          <div
            style={{
              width: 50,
              height: 50,
              marginBottom: 8,
              filter: 'drop-shadow(0 12px 24px rgba(0, 0, 0, 0.30))',
            }}
          >
            <Image
              src="/brand/anclora-group.webp"
              alt="Anclora Group"
              width={50}
              height={50}
              style={{ width: 50, height: 50, objectFit: 'contain' }}
              priority
            />
          </div>
          <div
            style={{
              height: 1,
              width: 50,
              background: 'linear-gradient(90deg, transparent, rgba(212, 175, 55, 0.75), transparent)',
              marginBottom: 2,
            }}
          />
          <h1 style={{ fontSize: 14, fontWeight: 700, margin: 0, color: '#f8fafc' }}>
            Anclora Group
          </h1>
          <p style={{ fontSize: 13, lineHeight: 1.6, margin: 0, color: 'rgba(226, 232, 240, 0.78)', maxWidth: 340 }}>
            Acceso interno reservado a operadores autorizados del ecosistema Anclora.
          </p>
          {identityError ? (
            <p className="group-notice" role="alert" style={{ width: '100%', margin: 0 }}>
              {identityError}
            </p>
          ) : null}
          <a
            href={withBasePath('/api/auth/anclora-identity/login')}
            style={{
              height: 40,
              width: '100%',
              borderRadius: 12,
              background: 'linear-gradient(135deg, #d4af37 0%, #b8901f 100%)',
              color: '#0b0e14',
              fontSize: 14,
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              textDecoration: 'none',
            }}
          >
            <ShieldCheck size={16} aria-hidden="true" />
            Continuar con Anclora Identity
          </a>
          <p style={{ fontSize: 11, color: 'rgba(148, 163, 184, 0.85)', margin: 0 }}>
            Autenticación segura por Anclora Identity
          </p>
          <div style={{ width: '100%', marginTop: 12 }}>
            <GroupLegalFooter />
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="group-page">
      <div className="group-noise" />
      <section className="group-login-shell">
        <div className="group-login-brand">
          <div className="group-brand-badge is-large is-centered">
            <Image src="/brand/anclora-group.webp" alt="Anclora Group" width={92} height={92} className="group-brand-logo" />
          </div>
          <h1>Anclora Group</h1>
          <p>{ui.loginTitle}</p>
        </div>
        <div className="group-login-card">
          <div className="group-section-head">
            <div>
              <p className="group-eyebrow">{ui.loginCardEyebrow}</p>
              <h2>{ui.loginCardTitle}</h2>
            </div>
          </div>
          <GroupLoginForm />
        </div>
        <GroupLegalFooter />
      </section>
    </main>
  )
}
