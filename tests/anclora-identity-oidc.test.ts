import assert from 'node:assert/strict'
import test from 'node:test'
import {
  pkcePair,
  resolveGroupRoleFromIdentity,
  signOidcState,
  verifyIdTokenClaims,
  verifyOidcState,
} from '../src/lib/anclora-identity/oidc'

function makeFakeJwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url')
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url')
  return `${header}.${body}.sig`
}

test('pkcePair returns verifier and sha256 challenge', () => {
  const pair = pkcePair()
  assert.ok(pair.verifier.length >= 32)
  assert.ok(pair.challenge.length >= 32)
  assert.notEqual(pair.verifier, pair.challenge)
})

test('signOidcState and verifyOidcState reject tampering and expiry', () => {
  const secret = 'test-secret-value-long-enough'
  const token = signOidcState({ state: 's1', nonce: 'n1', exp: Date.now() + 60_000 }, secret)
  const parsed = verifyOidcState(token, secret)
  assert.equal(parsed?.state, 's1')
  assert.equal(parsed?.nonce, 'n1')

  assert.equal(verifyOidcState(`${token}x`, secret), null)
  assert.equal(verifyOidcState(token, 'other-secret'), null)

  const expired = signOidcState({ state: 's1', exp: Date.now() - 1000 }, secret)
  assert.equal(verifyOidcState(expired, secret), null)
})

test('verifyIdTokenClaims enforces iss, aud, nonce, exp, and sub', () => {
  const nowSec = Math.floor(Date.now() / 1000)
  const idToken = makeFakeJwt({
    iss: 'https://anclora-identity.anclora.com',
    aud: 'anclora-group',
    nonce: 'nonce-123',
    sub: 'sub-abc',
    exp: nowSec + 300,
  })
  assert.equal(
    verifyIdTokenClaims(idToken, {
      issuer: 'https://anclora-identity.anclora.com/',
      clientId: 'anclora-group',
      nonce: 'nonce-123',
      sub: 'sub-abc',
    }),
    true,
  )
  assert.equal(
    verifyIdTokenClaims(idToken, {
      issuer: 'https://anclora-identity.anclora.com',
      clientId: 'anclora-group',
      nonce: 'wrong-nonce',
    }),
    false,
  )
  assert.equal(
    verifyIdTokenClaims(idToken, {
      issuer: 'https://anclora-identity.anclora.com',
      clientId: 'anclora-group',
      nonce: 'nonce-123',
      sub: 'other-sub',
    }),
    false,
  )
})

test('resolveGroupRoleFromIdentity never grants roles without GROUP_OWNER or explicit sub map', () => {
  assert.equal(
    resolveGroupRoleFromIdentity({
      sub: 'sub-owner',
      platformRoles: ['GROUP_OWNER'],
      roleMapJson: '{}',
    }),
    'group-admin',
  )
  assert.equal(
    resolveGroupRoleFromIdentity({
      sub: 'sub-ops',
      platformRoles: ['USER'],
      roleMapJson: JSON.stringify({ 'sub-ops': 'partner-ops' }),
    }),
    'partner-ops',
  )
  assert.equal(
    resolveGroupRoleFromIdentity({
      sub: 'sub-unknown',
      platformRoles: ['USER'],
      roleMapJson: JSON.stringify({ 'ops@anclora.com': 'group-admin' }),
    }),
    null,
  )
})
