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

/** Same rule as api/verify-admin.js: a verified email that is on the allowlist. */
export const isCurrentAdmin = (user) => !!user.email && user.emailVerified === true && isAdminEmail(user.email)

/**
 * Walk every account. Returns `{ scanned, stale, cleared, failed }`: `stale`
 * lists accounts holding the claim without being on the allowlist, `cleared`
 * those actually changed (empty unless `apply`), `failed` the `{ uid, error }`
 * of each account whose change threw. Each account has its own try/catch, so one
 * failure does not stop the run.
 *
 * `auth` is the Admin Auth instance; `log` receives one line per stale account.
 */
export async function sweepAdminClaims(auth, { apply = false, isAdmin = isCurrentAdmin, log = () => {} } = {}) {
  const stale = []
  const cleared = []
  const failed = []
  let scanned = 0
  let pageToken
  do {
    const page = await auth.listUsers(1000, pageToken)
    for (const user of page.users) {
      scanned += 1
      if (user.customClaims?.admin !== true || isAdmin(user)) continue
      stale.push({ uid: user.uid, email: user.email || '' })
      log(`${apply ? 'clearing' : 'would clear'}: ${user.uid} ${user.email || '(no email)'}`)
      if (!apply) continue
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
    pageToken = page.pageToken
  } while (pageToken)
  return { scanned, stale, cleared, failed }
}

/**
 * Take the right to run a sweep: true when the last run is older than
 * `SWEEP_INTERVAL_MS` (or there was none), and the time is recorded in the same
 * transaction so two administrators calling at once start one sweep.
 */
export async function claimSweepSlot(db, nowMs = Date.now()) {
  const ref = db.collection(SWEEP_COLLECTION).doc(SWEEP_DOC)
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref)
    const last = Number(snap.exists ? snap.data()?.lastRunAt : 0) || 0
    if (nowMs - last < SWEEP_INTERVAL_MS) return false
    tx.set(ref, { lastRunAt: nowMs })
    return true
  })
}

/**
 * Sweep when one is due. `keepUid` is the verified administrator making the
 * call: it is never cleared here, whatever its record says. Skipped when the
 * allowlist is empty, because an unset ADMIN_EMAILS is far more likely a
 * configuration slip than a decision to remove every administrator. Never
 * throws; resolves `null` when nothing ran.
 */
export async function sweepIfDue(db, auth, { keepUid, nowMs = Date.now() } = {}) {
  try {
    if (adminEmails().length === 0) return null
    if (!(await claimSweepSlot(db, nowMs))) return null
    const result = await sweepAdminClaims(auth, {
      apply: true,
      isAdmin: (user) => user.uid === keepUid || isCurrentAdmin(user),
    })
    if (result.failed.length > 0) {
      console.error('admin-claim-sweep: some stale claims could not be cleared', { failed: result.failed.length })
    }
    return result
  } catch (err) {
    console.error('admin-claim-sweep: sweep failed', { error: err?.message })
    return null
  }
}
