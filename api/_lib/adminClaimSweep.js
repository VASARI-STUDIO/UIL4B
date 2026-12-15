// Clears the `admin` custom claim from accounts that are no longer on the
// ADMIN_EMAILS allowlist. Firestore and Storage rules trust the claim on its own,
// and a removed administrator may never call /api/verify-admin again, so the
// route runs this sweep itself whenever a current administrator calls it and the
// last run is old enough. Files in /api/_lib are not deployed as routes.
//
// The throttle document lives in `admin-settings`, which firestore.rules does not
// name, so only the Admin SDK can read or write it.

import { adminEmails, isAdminEmail } from './adminEmails.js'

export const SWEEP_COLLECTION = 'admin-settings'
export const SWEEP_DOC = 'claim-sweep'

// A removed administrator keeps rules access until the next sweep, so this is
// the longest that gap stays open after an administrator next signs in. Short
// enough to matter, long enough that a full account walk is rare.
export const SWEEP_INTERVAL_MS = 6 * 60 * 60 * 1000

// A started sweep holds the slot for this long. It is marked done only when the
// walk completes, so a sweep that throws releases it at once and one that is cut
// off (a function timeout) frees it when the lease runs out.
export const SWEEP_LEASE_MS = 5 * 60 * 1000

// The route clears at most this many claims in one run, and never more than half
// of the accounts holding the claim. More than that looks like a wrong
// ADMIN_EMAILS (a preview deployment with its own list, an edit that dropped an
// address) rather than a removal, so the route leaves it to the owner's script,
// which has no cap and prints every account first.
export const SWEEP_MAX_CLEAR = 3

/** Same rule as api/verify-admin.js: a verified email that is on the allowlist. */
export const isCurrentAdmin = (user) => !!user.email && user.emailVerified === true && isAdminEmail(user.email)

/**
 * The route's cap on one run: true when clearing `stale` of `holders` claim
 * holders is small enough to do without a person looking first.
 */
export const withinSweepCap = (stale, holders) => stale <= SWEEP_MAX_CLEAR && stale * 2 <= holders

/**
 * Walk every account, then clear. Returns `{ scanned, holders, stale, cleared,
 * failed, refused }`: `holders` counts accounts holding the claim, `stale` lists
 * those holding it without being on the allowlist, `cleared` those actually
 * changed (empty unless `apply`), `failed` the `{ uid, error }` of each account
 * whose change threw. Each account has its own try/catch, so one failure does
 * not stop the run.
 *
 * Nothing is changed until the whole walk is done, so `allowClear(stale, holders)`
 * can refuse the run; `refused` is then true and nothing is written. The owner
 * script passes no limit.
 *
 * `auth` is the Admin Auth instance; `log` receives one line per stale account.
 */
export async function sweepAdminClaims(auth, { apply = false, isAdmin = isCurrentAdmin, log = () => {}, allowClear = () => true } = {}) {
  const staleUsers = []
  let scanned = 0
  let holders = 0
  let pageToken
  do {
    const page = await auth.listUsers(1000, pageToken)
    for (const user of page.users) {
      scanned += 1
      if (user.customClaims?.admin !== true) continue
      holders += 1
      if (isAdmin(user)) continue
      staleUsers.push(user)
    }
    pageToken = page.pageToken
  } while (pageToken)

  const stale = staleUsers.map((user) => ({ uid: user.uid, email: user.email || '' }))
  const cleared = []
  const failed = []
  const refused = apply && staleUsers.length > 0 && !allowClear(staleUsers.length, holders)
  for (const user of staleUsers) {
    log(`${apply && !refused ? 'clearing' : 'would clear'}: ${user.uid} ${user.email || '(no email)'}`)
    if (!apply || refused) continue
    try {
      // Revoke FIRST: a failure between the two calls then leaves the claim
      // in place, so the account is still found as stale on the next run.
      await auth.revokeRefreshTokens(user.uid)
      const { admin: _removed, ...kept } = user.customClaims
      await auth.setCustomUserClaims(user.uid, kept)
      cleared.push(user.uid)
    } catch (err) {
      failed.push({ uid: user.uid, error: err?.message || String(err) })
    }
  }
  return { scanned, holders, stale, cleared, failed, refused }
}

const sweepRef = (db) => db.collection(SWEEP_COLLECTION).doc(SWEEP_DOC)

/**
 * Take the right to run a sweep: true when the last completed run is older than
 * `SWEEP_INTERVAL_MS` (or there was none) and no other sweep holds the lease.
 * The lease is taken in the same transaction, so two administrators calling at
 * once start one sweep. The interval only starts once `finishSweep` records it.
 */
export async function claimSweepSlot(db, nowMs = Date.now()) {
  const ref = sweepRef(db)
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref)
    const data = snap.exists ? snap.data() || {} : {}
    const last = Number(data.lastRunAt) || 0
    const lease = Number(data.leaseUntil) || 0
    if (nowMs - last < SWEEP_INTERVAL_MS || nowMs < lease) return false
    tx.set(ref, { lastRunAt: last, leaseUntil: nowMs + SWEEP_LEASE_MS })
    return true
  })
}

/** Record a completed walk: the interval starts now and the lease is let go. */
const finishSweep = (db, nowMs) => sweepRef(db).set({ lastRunAt: nowMs, leaseUntil: 0 }, { merge: true })

/** Let the lease go without recording a run, so the next call tries again. */
const releaseSweep = (db) => sweepRef(db).set({ leaseUntil: 0 }, { merge: true })

/**
 * Sweep when one is due. `keepUid` is the verified administrator making the
 * call: it is never cleared here, whatever its record says. Skipped when the
 * allowlist is empty, because an unset ADMIN_EMAILS is far more likely a
 * configuration slip than a decision to remove every administrator, and refused
 * (counted, not cleared) when it would clear more than the cap allows. Never
 * throws; resolves `null` when nothing ran.
 */
export async function sweepIfDue(db, auth, { keepUid, nowMs = Date.now() } = {}) {
  if (adminEmails().length === 0) return null
  let claimed = false
  try {
    claimed = await claimSweepSlot(db, nowMs)
    if (!claimed) return null
    const result = await sweepAdminClaims(auth, {
      apply: true,
      isAdmin: (user) => user.uid === keepUid || isCurrentAdmin(user),
      allowClear: withinSweepCap,
    })
    if (result.refused) {
      console.error('admin-claim-sweep: too many stale claims for an automatic sweep, run the sweep script by hand', { stale: result.stale.length, holders: result.holders })
    }
    if (result.failed.length > 0) {
      console.error('admin-claim-sweep: some stale claims could not be cleared', { failed: result.failed.length })
    }
    await finishSweep(db, nowMs)
    return result
  } catch (err) {
    console.error('admin-claim-sweep: sweep failed', { error: err?.message })
    if (claimed) await releaseSweep(db).catch(() => {})
    return null
  }
}
