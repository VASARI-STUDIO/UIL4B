// One-off sweep: clear the `admin` custom claim from every account that is not
// on the ADMIN_EMAILS allowlist, and revoke that account's refresh tokens.
//
// Why a script as well as the check in api/verify-admin.js: the route clears a
// stale claim when its owner next calls it, and a removed administrator may
// never call it again, while Firestore and Storage rules keep trusting the claim.
//
// DRY RUN BY DEFAULT. It lists what it would change and writes nothing. Pass
// `--apply` to make the changes.
//
//   node --env-file=.env.local scripts/sweep-admin-claims.mjs            # dry run
//   node --env-file=.env.local scripts/sweep-admin-claims.mjs --apply    # clear + revoke
//
// The env file needs FIREBASE_SERVICE_ACCOUNT_KEY and ADMIN_EMAILS, the same
// two the API routes read. This script reads them and never prints them.
//
// An account counts as an administrator by the same rule the routes use: a
// Firebase-verified email that is on the allowlist. Every claim other than
// `admin` is kept. With an empty allowlist the script refuses to run, because
// that is almost certainly a missing variable and would strip every
// administrator.

import { pathToFileURL } from 'node:url'
import { getApp } from 'firebase-admin/app'
import { adminAuth, credentialProblem } from '../api/_lib/firebase-admin.js'
import { adminEmails } from '../api/_lib/adminEmails.js'
// The sweep itself is shared with /api/verify-admin, which runs it on its own
// once an administrator calls the route (api/_lib/adminClaimSweep.js).
import { isCurrentAdmin, sweepAdminClaims } from '../api/_lib/adminClaimSweep.js'
export { isCurrentAdmin, sweepAdminClaims }

async function main() {
  const apply = process.argv.includes('--apply')
  if (adminEmails().length === 0) {
    console.error('ADMIN_EMAILS is empty or unset. Refusing to run: every administrator would look stale.')
    process.exit(1)
  }
  const problem = credentialProblem()
  if (problem) {
    console.error('Firebase credentials are not usable:', problem)
    process.exit(1)
  }
  // Which Firebase project the key points at, printed before anything is
  // changed, so a wrong key (staging, an old project) is seen first. The id is
  // not a secret.
  console.log(`Firebase project: ${getApp().options.projectId || '(unknown)'}`)
  console.log(apply ? 'APPLY: claims will be cleared and tokens revoked.' : 'DRY RUN: nothing will be changed. Pass --apply to make the changes.')
  const { scanned, stale, cleared, failed } = await sweepAdminClaims(adminAuth(), { apply, log: (line) => console.log(line) })
  console.log(`${scanned} accounts scanned, ${stale.length} stale admin claim(s) found, ${cleared.length} cleared, ${failed.length} failed.`)
  if (failed.length > 0) {
    for (const f of failed) console.error(`failed: ${f.uid} ${f.error}`)
    console.error('Run the sweep again to retry the failed accounts.')
    process.exitCode = 1
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error('sweep failed:', err?.message || err)
    process.exit(1)
  })
}
