// THE `admin` CLAIM MUST LEAVE WITH THE ALLOWLIST ENTRY, AND ADMIN TOKENS ARE
// REVOCATION-CHECKED (security audit M2).
//
// The claim is permanent and Firestore/Storage rules trust it on its own, so
// removing an address from ADMIN_EMAILS stopped the server routes and nothing
// else. These tests run the real routes against an in-memory Admin SDK (see
// helpers/api-stub-loader.mjs); nothing here touches Firebase.
import test from 'node:test'
import assert from 'node:assert/strict'
import { register } from 'node:module'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { read, stripComments } from './helpers/source-text.js'

register('./helpers/api-stub-loader.mjs', import.meta.url)

const { fakeRes, fakeAuth, fakeDb, install, revokedError } = await import('./helpers/api-fakes.js')
const { default: verifyAdmin } = await import('../../api/verify-admin.js')
const { requireAdmin } = await import('../../api/_lib/admin.js')

const ADMIN = 'owner@uil4b-test.example'
const req = (token, body = {}) => ({ method: 'POST', headers: { authorization: `Bearer ${token}` }, body })
const token = (uid, extra = {}) => ({ uid, email: `${uid}@example.com`, email_verified: true, ...extra })

function setup({ tokens, users = {}, admins = ADMIN, roster = {} }) {
  process.env.ADMIN_EMAILS = admins
  const auth = fakeAuth({ tokens, users })
  install({ auth, db: fakeDb(roster) })
  return auth
}

test('a stale admin claim is cleared, the other claims are kept and the sessions are revoked', async () => {
  const auth = setup({
    tokens: { t: token('ex-admin', { admin: true }) },
    users: { 'ex-admin': { customClaims: { admin: true, beta: 'yes' } } },
  })
  const res = fakeRes()
  await verifyAdmin(req('t'), res)
  assert.equal(res.statusCode, 200)
  assert.equal(res.body.isAdmin, false)
  assert.equal(res.body.claimUpdated, true)
  const claims = auth.accounts.get('ex-admin').customClaims
  assert.equal('admin' in claims, false, 'the admin claim must be gone')
  assert.equal(claims.beta, 'yes', 'an unrelated claim must survive')
  assert.deepEqual(auth.calls.revoke, ['ex-admin'])
})

test('a current admin keeps the claim and is not revoked', async () => {
  const auth = setup({
    tokens: { t: { uid: 'boss', email: ADMIN, email_verified: true, admin: true } },
    users: { boss: { customClaims: { admin: true } } },
  })
  const res = fakeRes()
  await verifyAdmin(req('t'), res)
  assert.equal(res.body.isAdmin, true)
  assert.equal(auth.accounts.get('boss').customClaims.admin, true)
  assert.deepEqual(auth.calls.revoke, [])
})

test('an empty allowlist clears nothing: an unset ADMIN_EMAILS is a slip, not a decision', async () => {
  const auth = setup({
    tokens: { t: token('someone', { admin: true }) },
    users: { someone: { customClaims: { admin: true } } },
    admins: '',
  })
  await verifyAdmin(req('t'), fakeRes())
  assert.equal(auth.accounts.get('someone').customClaims.admin, true)
  assert.deepEqual(auth.calls.revoke, [])
  assert.deepEqual(auth.calls.setClaims, [])
})

test('a user who never had the claim is not written to', async () => {
  const auth = setup({
    tokens: { t: token('plain') },
    users: { plain: { customClaims: {} } },
  })
  await verifyAdmin(req('t'), fakeRes())
  assert.deepEqual(auth.calls.revoke, [])
  assert.deepEqual(auth.calls.setClaims, [])
})

test('verify-admin checks revocation, and a revoked token is a 401, not a 500', async () => {
  const auth = setup({ tokens: { gone: revokedError(), ok: { uid: 'u', email: ADMIN, email_verified: true } }, users: { u: {} } })
  const res = fakeRes()
  await verifyAdmin(req('gone'), res)
  assert.equal(res.statusCode, 401)
  assert.equal(res.body.code, 'session-revoked')
  assert.equal(res.body.isAdmin, false)
  await verifyAdmin(req('ok'), fakeRes())
  assert.ok(auth.calls.verify.length === 2 && auth.calls.verify.every((c) => c.checkRevoked === true),
    'every verifyIdToken call must pass checkRevoked')
})

test('requireAdmin checks revocation, and a revoked token is a 401', async () => {
  const auth = setup({ tokens: { gone: revokedError(), ok: { uid: 'u', email: ADMIN, email_verified: true } }, users: { u: {} } })
  const refused = await requireAdmin({ headers: { authorization: 'Bearer gone' } })
  assert.equal(refused.ok, false)
  assert.equal(refused.status, 401)
  assert.equal(refused.code, 'session-revoked')
  const allowed = await requireAdmin({ headers: { authorization: 'Bearer ok' } })
  assert.equal(allowed.ok, true)
  assert.ok(auth.calls.verify.every((c) => c.checkRevoked === true))
})

/* ── The sweep script ─────────────────────────────────────────────────────── */

const { sweepAdminClaims } = await import('../../scripts/sweep-admin-claims.mjs')

function sweepAccounts() {
  process.env.ADMIN_EMAILS = ADMIN
  const auth = fakeAuth({
    pageSize: 2, // three pages for five accounts
    users: {
      boss: { email: ADMIN, emailVerified: true, customClaims: { admin: true } },
      'ex-admin': { email: 'gone@example.com', emailVerified: true, customClaims: { admin: true, beta: 'yes' } },
      // On the allowlist but never proved the address: not an administrator.
      squatter: { email: ADMIN.toUpperCase(), emailVerified: false, customClaims: { admin: true } },
      plain: { email: 'plain@example.com', emailVerified: true, customClaims: {} },
      late: { email: 'late@example.com', emailVerified: true, customClaims: { admin: true } },
    },
  })
  install({ auth, db: fakeDb() })
  return auth
}

test('the sweep is a dry run unless told otherwise: it lists the stale claims and writes nothing', async () => {
  const auth = sweepAccounts()
  const lines = []
  const out = await sweepAdminClaims(auth, { log: (l) => lines.push(l) })
  assert.equal(out.scanned, 5, 'every page must be walked')
  assert.deepEqual(out.stale.map((s) => s.uid).sort(), ['ex-admin', 'late', 'squatter'])
  assert.deepEqual(out.cleared, [])
  assert.deepEqual(auth.calls.setClaims, [])
  assert.deepEqual(auth.calls.revoke, [])
  assert.equal(lines.length, 3)
})

test('--apply clears only the stale claims, keeps the other claims and revokes each account', async () => {
  const auth = sweepAccounts()
  const out = await sweepAdminClaims(auth, { apply: true })
  assert.deepEqual(out.cleared.sort(), ['ex-admin', 'late', 'squatter'])
  assert.deepEqual(auth.calls.revoke.sort(), ['ex-admin', 'late', 'squatter'])
  assert.deepEqual(auth.accounts.get('ex-admin').customClaims, { beta: 'yes' })
  assert.equal(auth.accounts.get('boss').customClaims.admin, true, 'a current administrator keeps the claim')
})

/* ── Revoke first, clear second (fix round 2, item 1) ─────────────────────── */

test('the stale claim is cleared AFTER the sessions are revoked, never before', async () => {
  const auth = setup({
    tokens: { t: token('ex-admin', { admin: true }) },
    users: { 'ex-admin': { customClaims: { admin: true } } },
  })
  await verifyAdmin(req('t'), fakeRes())
  assert.deepEqual(auth.calls.order, ['revoke:ex-admin', 'claims:ex-admin'])
})

test('if the revoke fails the claim stays, so the next call finds it and tries again', async () => {
  process.env.ADMIN_EMAILS = ADMIN
  const auth = fakeAuth({
    tokens: { t: token('ex-admin', { admin: true }) },
    users: { 'ex-admin': { customClaims: { admin: true } } },
    failRevoke: ['ex-admin'],
  })
  install({ auth, db: fakeDb() })
  const res = fakeRes()
  await verifyAdmin(req('t'), res)
  assert.equal(res.body.claimUpdated, false)
  assert.equal(auth.accounts.get('ex-admin').customClaims.admin, true, 'the claim must still be there to be found again')
  assert.deepEqual(auth.calls.setClaims, [])
})

test('the sweep revokes before it clears the claim', async () => {
  const auth = sweepAccounts()
  await sweepAdminClaims(auth, { apply: true })
  for (const uid of ['ex-admin', 'late', 'squatter']) {
    assert.ok(auth.calls.order.indexOf(`revoke:${uid}`) < auth.calls.order.indexOf(`claims:${uid}`), `${uid}: revoke must come first`)
  }
})

test('one account failing does not stop the sweep, and the failure is reported with the claim left in place', async () => {
  process.env.ADMIN_EMAILS = ADMIN
  const auth = fakeAuth({
    users: {
      a: { email: 'a@example.com', emailVerified: true, customClaims: { admin: true } },
      b: { email: 'b@example.com', emailVerified: true, customClaims: { admin: true } },
      c: { email: 'c@example.com', emailVerified: true, customClaims: { admin: true } },
    },
    failRevoke: ['b'],
    failSetClaims: ['c'],
  })
  const out = await sweepAdminClaims(auth, { apply: true })
  assert.deepEqual(out.cleared, ['a'])
  assert.deepEqual(out.failed.map((f) => f.uid), ['b', 'c'])
  assert.match(out.failed[0].error, /revokeRefreshTokens failed/)
  assert.equal(auth.accounts.get('b').customClaims.admin, true, 'revoke failed first, so the claim is still there for a retry')
})

test('the sweep prints the Firebase project id before it acts, and exits non-zero on failures', () => {
  const src = stripComments(read('scripts/sweep-admin-claims.mjs'))
  const projectAt = src.indexOf('Firebase project:')
  assert.ok(projectAt > 0, 'the project id must be printed')
  assert.ok(projectAt < src.indexOf('await sweepAdminClaims(adminAuth()'), 'before the sweep starts')
  assert.match(src, /process\.exitCode = 1/)
})

// ── The route sweeps for removed administrators on its own ───────────────────
// api/verify-admin.js is a gated file, so the route's call to the sweep ships as
// the 'admin-claim-sweep' gated patch. These tests run the route as it will be
// once that patch is applied: the applier's own part, in a scratch workspace,
// with the route's './_lib/' imports pointed back at the real api/_lib.

async function sweptRoute() {
  const { GATED_PATCHES, openWorkspace } = await import('../../scripts/gated-patches.mjs')
  const ws = await openWorkspace()
  try {
    const entry = GATED_PATCHES.find((p) => p.id === 'admin-claim-sweep')
    for (const part of entry.parts) await part.apply(ws)
    await ws.refresh('api/verify-admin.js')
    const lib = pathToFileURL(fileURLToPath(new URL('../../api/_lib/', import.meta.url))).href
    const text = (await ws.read('api/verify-admin.js')).replaceAll("from './_lib/", `from '${lib}`)
    assert.match(text, /if \(isAdmin\) await sweepIfDue\(/, 'the patch calls the sweep only for a verified administrator')
    const file = path.join(ws.dir, 'verify-admin.swept.mjs')
    await writeFile(file, text, 'utf8')
    return (await import(pathToFileURL(file).href)).default
  } finally { await ws.close() }
}
const sweptVerifyAdmin = await sweptRoute()

test('the live route does not sweep until the gated patch is applied', async () => {
  const route = stripComments(read('api/verify-admin.js'))
  assert.doesNotMatch(route, /sweepIfDue/, 'api/verify-admin.js is gated: the sweep call ships as docs/design/admin-claim-sweep-verify-admin.patch')
})

const staleUsers = () => ({
  boss: { email: ADMIN, emailVerified: true, customClaims: { admin: true } },
  gone: { email: 'gone@example.com', emailVerified: true, customClaims: { admin: true, beta: 'yes' } },
})
const bossToken = { uid: 'boss', email: ADMIN, email_verified: true, admin: true }

test('an administrator calling the route clears the claim of an account that has left the allowlist', async () => {
  const auth = setup({ tokens: { t: bossToken }, users: staleUsers() })
  const res = fakeRes()
  await sweptVerifyAdmin(req('t'), res)
  assert.equal(res.body.isAdmin, true)
  assert.equal('admin' in auth.accounts.get('gone').customClaims, false)
  assert.equal(auth.accounts.get('gone').customClaims.beta, 'yes')
  assert.equal(auth.accounts.get('boss').customClaims.admin, true)
  assert.deepEqual(auth.calls.revoke, ['gone'])
})

test('the sweep runs once per interval, not on every call', async () => {
  const auth = setup({ tokens: { t: bossToken }, users: staleUsers() })
  await sweptVerifyAdmin(req('t'), fakeRes())
  auth.accounts.get('gone').customClaims.admin = true
  await sweptVerifyAdmin(req('t'), fakeRes())
  assert.equal(auth.accounts.get('gone').customClaims.admin, true, 'the second call is inside the interval')
})

test('a non-administrator calling the route starts no sweep', async () => {
  const auth = setup({
    tokens: { t: token('plain') },
    users: { ...staleUsers(), plain: { email: 'plain@example.com', customClaims: {} } },
  })
  await sweptVerifyAdmin(req('t'), fakeRes())
  assert.equal(auth.accounts.get('gone').customClaims.admin, true)
})

test('an empty allowlist sweeps nothing', async () => {
  const auth = setup({ tokens: { t: bossToken }, users: staleUsers(), admins: '' })
  await sweptVerifyAdmin(req('t'), fakeRes())
  assert.equal(auth.accounts.get('gone').customClaims.admin, true)
})

// ── The route's sweep is capped, and a failed sweep does not spend the slot ───

const lib = await import('../../api/_lib/adminClaimSweep.js')
const adminUser = (uid, email = ADMIN) => ({ email, emailVerified: true, customClaims: { admin: true } })
const staleUser = (uid) => ({ email: `${uid}@example.com`, emailVerified: true, customClaims: { admin: true } })
function cappedSetup(staleCount, { otherAdmins = 0 } = {}) {
  process.env.ADMIN_EMAILS = [ADMIN, ...Array.from({ length: otherAdmins }, (_, i) => `admin${i}@example.com`)].join(',')
  const users = { boss: adminUser('boss') }
  for (let i = 0; i < otherAdmins; i += 1) users[`admin${i}`] = adminUser(`admin${i}`, `admin${i}@example.com`)
  for (let i = 0; i < staleCount; i += 1) users[`gone${i}`] = staleUser(`gone${i}`)
  return { auth: fakeAuth({ users }), db: fakeDb() }
}
const quietly = async (fn) => { const e = console.error; console.error = () => {}; try { return await fn() } finally { console.error = e } }

test('the route clears nothing when a run would clear more than three claims', async () => {
  const { auth, db } = cappedSetup(4, { otherAdmins: 6 })
  const result = await quietly(() => lib.sweepIfDue(db, auth, { keepUid: 'boss' }))
  assert.equal(result.refused, true)
  assert.equal(result.stale.length, 4)
  assert.deepEqual(auth.calls.revoke, [], 'no session was revoked')
  assert.deepEqual(auth.calls.setClaims, [], 'no claim was cleared')
  for (let i = 0; i < 4; i += 1) assert.equal(auth.accounts.get(`gone${i}`).customClaims.admin, true)
})

test('the route clears nothing when a run would clear more than half of the claim holders', async () => {
  const { auth, db } = cappedSetup(2)
  const result = await quietly(() => lib.sweepIfDue(db, auth, { keepUid: 'boss' }))
  assert.equal(result.refused, true)
  assert.deepEqual(auth.calls.revoke, [])
  assert.equal(auth.accounts.get('gone0').customClaims.admin, true)
})

test('within the cap the route clears every stale claim', async () => {
  const { auth, db } = cappedSetup(2, { otherAdmins: 2 })
  const result = await lib.sweepIfDue(db, auth, { keepUid: 'boss' })
  assert.equal(result.refused, false)
  assert.deepEqual([...auth.calls.revoke].sort(), ['gone0', 'gone1'])
})

test('the owner script has no cap: it clears however many are stale', async () => {
  const { auth } = cappedSetup(5)
  const result = await lib.sweepAdminClaims(auth, { apply: true })
  assert.equal(result.cleared.length, 5)
})

test('a sweep that throws does not spend the slot: the next call sweeps', async () => {
  const { auth, db } = cappedSetup(1, { otherAdmins: 2 })
  const listUsers = auth.listUsers
  auth.listUsers = async () => { throw new Error('listUsers unavailable') }
  const now = 1_800_000_000_000
  assert.equal(await quietly(() => lib.sweepIfDue(db, auth, { keepUid: 'boss', nowMs: now })), null)
  auth.listUsers = listUsers
  const result = await lib.sweepIfDue(db, auth, { keepUid: 'boss', nowMs: now + 60_000 })
  assert.ok(result, 'the call a minute later ran a sweep')
  assert.deepEqual(auth.calls.revoke, ['gone0'])
})

test('a sweep cut off mid-run holds the slot only for the lease, and a finished one for the interval', async () => {
  const { auth, db } = cappedSetup(0)
  const now = 1_800_000_000_000
  assert.equal(await lib.claimSweepSlot(db, now), true, 'the first call takes the lease')
  assert.equal(await lib.claimSweepSlot(db, now + 1000), false, 'a second call during the lease waits')
  assert.equal(await lib.claimSweepSlot(db, now + lib.SWEEP_LEASE_MS + 1), true, 'an abandoned lease runs out')
  const done = await lib.sweepIfDue(fakeDb(), auth, { keepUid: 'boss', nowMs: now })
  assert.ok(done)
  const db2 = fakeDb()
  await lib.sweepIfDue(db2, auth, { keepUid: 'boss', nowMs: now })
  assert.equal(await lib.claimSweepSlot(db2, now + lib.SWEEP_LEASE_MS + 1), false, 'a completed sweep holds the full interval')
  assert.equal(await lib.claimSweepSlot(db2, now + lib.SWEEP_INTERVAL_MS), true)
})
