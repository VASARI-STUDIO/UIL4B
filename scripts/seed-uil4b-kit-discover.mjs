// Publishes UI L4B's own brand kit to Discover as one approved community entry.
//
// DRY RUN BY DEFAULT. It prints the document it would write and whether one already exists, and
// writes nothing. Pass `--apply` to write it.
//
//   node --env-file=.env.local scripts/seed-uil4b-kit-discover.mjs            # dry run
//   node --env-file=.env.local scripts/seed-uil4b-kit-discover.mjs --apply    # write
//
// The env file needs FIREBASE_SERVICE_ACCOUNT_KEY, the one the API routes read (Admin SDK, so
// firestore.rules do not apply). This script reads it and never prints it. Nothing about the
// credentials lives in the repo.
//
// WHAT IT WRITES: one document, `community-submissions/uil4b-brand-kit`, in the shape
// utils/communityQueue.js buildQueueRecord produces, with kind 'palette' (the kit's colours are the
// part Discover can show today), status 'approved' (a reviewer's word, set here because the entry is
// ours) and a fixed id, so running it twice updates the same document and never adds a second.
// The `uid_` id prefix is not used: that prefix is reserved for a member's own account.
//
// It does not touch any other document, and it deletes nothing.

import { pathToFileURL } from 'node:url'
import { adminDb, credentialProblem } from '../api/_lib/firebase-admin.js'
import { KIT_NAME, KIT_COLOURS } from '../src/components/home/uil4bKit.js'

export const DOC_ID = 'uil4b-brand-kit'
const COLLECTION = 'community-submissions'

/** The record to write. Pure, so it can be checked without a database. */
export function buildKitRecord(now = new Date()) {
  return {
    kind: 'palette',
    name: KIT_NAME,
    authorUid: 'uil4b',
    authorName: 'UI L4B',
    status: 'approved',
    payload: {
      type: 'palette',
      author: 'UI L4B',
      category: 'Branding',
      colors: KIT_COLOURS.map((c) => c.hex),
    },
    createdAt: now.toISOString(),
  }
}

async function main(argv) {
  const apply = argv.includes('--apply')
  const problem = credentialProblem()
  if (problem) {
    console.error(problem)
    return 1
  }
  const ref = adminDb().collection(COLLECTION).doc(DOC_ID)
  const existing = await ref.get()
  const record = buildKitRecord()
  if (existing.exists) record.createdAt = existing.data().createdAt || record.createdAt
  console.log(`${existing.exists ? 'Would update' : 'Would create'} ${COLLECTION}/${DOC_ID}:`)
  console.log(JSON.stringify(record, null, 2))
  if (!apply) {
    console.log('\nDry run: nothing written. Pass --apply to write it.')
    return 0
  }
  await ref.set(record)
  console.log(`\nWrote ${COLLECTION}/${DOC_ID}.`)
  return 0
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await main(process.argv.slice(2))
}
