// THE ONE COMMAND, GUARDED WHERE IT CAN SILENTLY STOP WORKING.
//
// `npm run apply:gated` is the owner's whole path to the approved changes they
// cannot otherwise get: three of them edit files that automated commits
// may not stage, so no agent can commit them and no agent will
// notice when they rot. The command is written once and run once, months later,
// by somebody who cannot read the diff — which is the worst possible moment to
// discover any of the following, and every one of them leaves the build green:
//
//   1. A PATCH GOES STALE. The file it was written against moves, `git apply`
//      stops matching, and the design becomes unappliable at the exact moment
//      it is approved. This is the failure #390, #418, #427 and the
//      per-project sync design all had to guard, for the same reason.
//   2. A PATCH APPLIES AND GRANTS NOTHING. Someone regenerates it against the
//      wrong tree; it lands cleanly and changes no rule. Worse than stale,
//      because it reports success.
//   3. THE APPLIER STOPS COVERING ONE. A patch is quietly dropped from the
//      registry, and the changes silently become fewer. The owner is told
//      everything is done.
//   4. THE SCRIPT ENTRY GOES. `apply:gated` disappears from package.json and
//      the command in docs/OWNER-ACTIONS.md is a command that does not exist.
//
// This file is the sibling of tests/unit/per-project-sync-rule.test.js, which
// does exactly this for the fourth patch alone, and it reuses that file's
// helpers rather than re-deriving them — scripts/gated-patches.mjs is now where
// RULE_MATCHER lives, and per-project-rules-patch.mjs re-exports it.
//
// NO EMULATOR AND NO BUILD. Whether the rules GRANT and REFUSE what they claim
// is a different question, answered in tests/rules/; whether the deferred build
// actually moves the chunk is answered by vite.config.js's own graph walk on every
// default build. These run on every `npm run test:unit`.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {
  GATED_PATCHES, TARGET_FILES, ROOT, planGatedPatches, patchStates, undoCommand, lf, fileTextThrough,
} from '../../scripts/gated-patches.mjs'
import { RULE_MATCHER } from '../../scripts/per-project-rules-patch.mjs'

const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8')

// ── docs/OWNER-ACTIONS.md IS LOCAL-ONLY SINCE 2026-09-16 ────────────────────
// Public repository, and that document is the current-state list of what is not
// yet secured — including the diffs this very command applies — so it is kept on
// the owner's machine and out of every clone (.gitignore carries why). Guard
// 4 above is the one that reads it; it SKIPS WITH A REASON where the file is
// absent rather than passing on nothing. The half of guard 4 that lives in
// package.json does NOT skip, because the script entry is in every checkout:
// losing the command is still caught everywhere, and only "the document still
// tells the owner the command" needs the document.
const OWNER_ACTIONS = path.join(ROOT, 'docs/OWNER-ACTIONS.md')
const NO_OWNER_ACTIONS = !fs.existsSync(OWNER_ACTIONS)
  && 'docs/OWNER-ACTIONS.md is not in this checkout — it is local-only, by the founder '
  + 'decision of 2026-09-16 recorded in .gitignore — so whether it still names the '
  + 'command and shows the diffs cannot be checked here.'

/** Every entry, by id, in the order the applier applies them. */
const EXPECTED_IDS = [
  'per-project-sync',
  'moderator-role',
  'feedback-bounds',
  'community-icon',
  'analytics-counters',
  'profile-types',
  'submission-payload',
  'upload-limits',
  'queue-limits',
  'admin-claim-sweep',
  'kit-edits',
  'tool-votes',
]

/* ═══════════════════════════════════════════════════════════════════════════
   1 · The applier still covers every entry
   ═══════════════════════════════════════════════════════════════════════════ */

test('the applier covers exactly the gated changes, in the order that composes', () => {
  // Guard 3. Written out rather than derived from the registry it is checking —
  // a list read off the thing under test agrees with it by construction and
  // measures nothing.
  assert.deepEqual(GATED_PATCHES.map((p) => p.id), EXPECTED_IDS)
})

test('every patch says what it touches, where it came from, and what it grants', () => {
  // The summary the owner reads is assembled from these three fields. A patch
  // with an empty `grants` prints a blank line where the sentence to act on
  // should be, and nothing else in the suite would notice.
  for (const patch of GATED_PATCHES) {
    assert.ok(patch.title?.length > 3, `${patch.id}: no title`)
    assert.ok(patch.grants?.length > 30, `${patch.id}: no plain-words sentence for the summary`)
    assert.ok(patch.source?.length > 3, `${patch.id}: does not name where its diff came from`)
    assert.ok(patch.files?.length >= 1, `${patch.id}: touches no files`)
    for (const file of patch.files) {
      assert.ok(fs.existsSync(path.join(ROOT, file)), `${patch.id}: ${file} does not exist`)
    }
    assert.ok(patch.parts?.length >= 1, `${patch.id}: has nothing to apply`)
  }
})

test('the applier reaches every file the changes are meant to change', () => {
  // The files the classifier blocks are the entire reason this command
  // exists. If one falls out of the registry, the command still reports success
  // successes and the owner still cannot make the change.
  assert.ok(TARGET_FILES.includes('firestore.rules'))
  assert.ok(TARGET_FILES.includes('api/verify-admin.js'))
  assert.ok(TARGET_FILES.includes('storage.rules'))
  assert.ok(TARGET_FILES.includes('src/utils/communityLimits.js'))
  assert.ok(TARGET_FILES.includes('src/data/toolVotes.js'))
  assert.ok(TARGET_FILES.includes('src/data/kitEditSync.js'))
  assert.equal(TARGET_FILES.length, 6,'the applier has grown a target nobody reviewed')
})

test('nothing in the registry still claims a piece of this is uncovered', () => {
  // The moderator role shipped half-applied for weeks: the rules patch was in
  // the command and the route that MINTS the claim was not, so `notCovered`
  // printed "appointing one is a separate job" on every run. Both halves are in
  // now. The field is kept — a future patch may genuinely have a gap — but a
  // patch that declares one has to declare it truthfully, and this fails the
  // day one is left behind after the gap is closed.
  for (const patch of GATED_PATCHES) {
    assert.equal(patch.notCovered, undefined,
      `${patch.id} still tells the founder something is not applied: ${patch.notCovered}`)
  }
  const applier = read('scripts/apply-gated-patches.mjs')
  assert.ok(!/is NOT applied here/.test(applier),
    'the command still says one of the changes is not applied by it')
})

test('the moderator role covers BOTH halves — the rules and the route that mints', () => {
  // The whole point of this change. A rules file that honours a `moderator`
  // claim and a handshake that never grants one is a role nobody holds, which
  // is exactly the state this row sat in from #390 to #441.
  const moderator = GATED_PATCHES.find((p) => p.id === 'moderator-role')
  assert.deepEqual(moderator.files.slice().sort(), ['api/verify-admin.js', 'firestore.rules'])
  const parts = moderator.parts.map((p) => p.file)
  assert.ok(parts.includes('firestore.rules'), 'the rules half is gone')
  assert.ok(parts.includes('api/verify-admin.js'), 'the half that mints the claim is gone again')
  assert.ok(fs.existsSync(path.join(ROOT, 'docs/design/moderator-verify-admin.patch')),
    'the route diff is not committed, so the command has nothing to apply')
})

/* ═══════════════════════════════════════════════════════════════════════════
   2 · No patch has gone stale
   ═══════════════════════════════════════════════════════════════════════════ */

test('every gated patch still applies to the files they were written for', async () => {
  // Guard 1, and the reason this file runs on every unit test rather than on
  // the day somebody remembers. `patchStates` plans the whole run against the
  // real tree without writing a byte of it.
  //
  // 'applied' is a passing answer: the owner has run the command. 'stale' is
  // the failure, and 'unknown' means an earlier patch went stale and this one
  // could not be judged — which is a failure of the run, not of this patch, and
  // is reported as such rather than hidden.
  const states = await patchStates()
  // A deferred entry is expected to be reported as deferred, and only that one.
  assert.equal(states.get('queue-limits'), 'deferred')
  const bad = [...states].filter(([id, s]) => s !== 'applied' && s !== 'pending' && s !== 'partial'
    && !(id === 'queue-limits' && s === 'deferred'))
  assert.deepEqual(
    bad, [],
    'these gated patches no longer apply to the tree they were written for. An approved patch that '
    + 'cannot be applied is a design that has to be redone at the worst possible moment. Regenerate '
    + 'the diff from its pull request — do not weaken what it grants to make it fit.',
  )
  assert.equal(states.size, EXPECTED_IDS.length)
  // Deferred is not stale: planned with the deferral lifted, queue-limits still applies.
  const lifted = await patchStates({ includeDeferred: true })
  assert.deepEqual([...lifted].filter(([, s]) => s !== 'applied' && s !== 'pending' && s !== 'partial'), [],
    'queue-limits no longer applies, so lifting the deferral would fail on the day')
})

test('each patch actually grants its rule — applying cleanly is not enough', async () => {
  // Guard 2. `planGatedPatches` re-runs each patch's own detector against the
  // RESULT and throws if the patch applied and granted nothing, so this asserts
  // the plan completed rather than re-deriving the check. The four detectors
  // are then spelled out below against the planned text, because a detector
  // that had drifted to something trivially true would satisfy the planner.
  const plan = await planGatedPatches()
  assert.equal(plan.failed, false, plan.steps.find((s) => s.error)?.error?.message)
  const rules = lf(plan.after.get('firestore.rules'))
  const route = lf(plan.after.get('api/verify-admin.js'))

  // 1: per-project sync, the rule the live client requires.
  assert.match(rules, RULE_MATCHER, 'per-project sync: the rule is missing from the result')

  // 2 · moderator role — the claim is honoured on all three review collections,
  //     and NOT on the two the review deliberately left alone.
  assert.match(rules, /function isReviewer\(\)/)
  assert.match(rules, /request\.auth\.token\.moderator == true/)
  assert.match(rules, /allow read, update, delete: if isReviewer\(\);/, 'feedback')
  assert.match(rules, /allow update, delete: if isReviewer\(\);/, 'community-prompts')
  assert.match(rules, /allow delete: if isReviewer\(\) \|\| isOwner\(\);/, 'community-submissions')

  // 2b · ...and the route that MINTS that claim, which is the half #441 could
  //      not cover and the reason the role stayed inert after the rules landed.
  //      A claim nothing grants is a rule nobody satisfies.
  assert.match(route, /from '\.\/_lib\/moderators\.js'/,
    'the handshake no longer imports the roster module')
  assert.match(route, /await reconcileModeratorClaim\(decoded\)/,
    'the roster is imported and never consulted, so no claim is ever minted or dropped')
  assert.match(route, /req\.body\?\.moderatorAction/,
    'the founder-only grant/revoke action is gone — the role cannot be handed out')
  assert.match(route, /setCustomUserClaims\(decoded\.uid, \{ \.\.\.existing, admin: true \}\)/,
    'the admin claim is written blind again, which deletes every other claim on the account')

  // 3 · feedback create closed, signed-in writes bounded.
  assert.match(rules, /match \/feedback\/\{feedbackId\}[\s\S]*?allow create: if false;/)
  assert.match(rules, /function promptShapeOk\(\)/)
  assert.match(rules, /function submissionShapeOk\(\)/)
  assert.ok(rules.includes("day.matches('^[0-9]{4}-[0-9]{2}-[0-9]{2}$')"))
})

test('the four rules-audit fixes (M1-M4) each land their rule, and the route half lands too', async () => {
  // Written out against the planned text for the same reason as the test above:
  // a detector that had drifted to something trivially true would satisfy the
  // planner. Each of these is a line only that patch adds.
  const plan = await planGatedPatches()
  assert.equal(plan.failed, false, plan.steps.find((s) => s.error)?.error?.message)
  const rules = lf(plan.after.get('firestore.rules'))
  const route = lf(plan.after.get('api/verify-admin.js'))

  // M1 · icon submissions are no longer refused.
  assert.match(rules, /kind in \['gradient', 'design', 'palette', 'icon'\]/)
  assert.match(rules, /payload\.svg\.size\(\) <= 8192/)
  // M2 · a non-admin update keeps every existing key; the admin claim is the exception.
  assert.match(rules, /keys\(\)\.toSet\(\)\.hasAll\(resource\.data\.keys\(\)\.toSet\(\)\)/)
  assert.match(rules, /allow update: if dayDocOk\(\)\s*&& \(request\.auth\.token\.admin == true\s*\|\|\s*\(dayIsCurrent\(\) && countersOnlyGrow\(\) && totalsStepOk\(\)\)\)/)
  // M3 · the profile keys are typed on create AND update, and the route coerces them.
  assert.match(rules, /allow create: if isOwner\(\) && createsNoLockedField\(\) && profileTypesOk\(\)/)
  assert.match(rules, /allow update: if isOwner\(\) && leavesLockedFieldsUntouched\(\) && profileTypesOk\(\)/)
  assert.doesNotMatch(rules, /function profileTypesOk\(\)[\s\S]{0,900}hasOnly/,
    'a key allowlist on users/{uid} would refuse the keys the server writes')
  assert.match(route, /location: profileText\(d\.location, 200\)/)
  assert.match(route, /company: profileText\(d\.company, 200\)/)
  // M4 · angle is a number, every stop index up to the 12-stop cap is checked,
  // and one join types and bounds the palette.
  assert.match(rules, /p\.angle is number/)
  assert.match(rules, /payload\.stops\.size\(\) <= 12\)\)/)
  assert.match(rules, /s\[11\]\.position is number/)
  assert.doesNotMatch(rules, /s\[12\]/)
  assert.match(rules, /p\.colors\.join\(''\)\.size\(\) <= 1024/)
  assert.match(rules, /&& submissionPayloadOk\(\)\s*&& payloadElementsOk\(\)/)
})

test('the upload limits land in storage.rules, and reviewers keep read and gain nothing else', async () => {
  // Written out against the planned text for the same reason as the M1-M4 test:
  // a detector that had drifted to something trivially true would satisfy the
  // planner. Each line is one the upload-limits patch adds or keeps.
  const plan = await planGatedPatches()
  assert.equal(plan.failed, false, plan.steps.find((s) => s.error)?.error?.message)
  const storage = lf(plan.after.get('storage.rules'))

  assert.match(storage, /match \/community-media\/\{uid\}\/\{name\} \{/, 'writes are no longer one level below the uid folder')
  assert.doesNotMatch(storage, /allow (create|write|update)[^;]*allPaths/, 'the ** wildcard is back on a write rule')
  assert.match(storage, /request\.auth\.token\.email_verified == true/)
  assert.match(storage, /request\.resource\.size <= 10 \* 1024 \* 1024/)
  assert.match(storage, /slotAndType\(name, request\.resource\.contentType\)/)
  assert.match(storage, /allow delete: if request\.auth != null && request\.auth\.uid == uid;/)
  // Reviewers still read every file, and still cannot write or delete.
  assert.match(storage, /match \/community-media\/\{uid\}\/\{allPaths=\*\*\} \{\s*allow read: if isReviewer\(\)/)
  assert.doesNotMatch(storage, /allow (write|create|update|delete)[^;]*isReviewer/, 'a reviewer can write or delete media')
})

test('queue-limits is deferred until after launch: the planner skips it and the rest still plan in order', async () => {
  const patch = GATED_PATCHES.find((p) => p.id === 'queue-limits')
  assert.equal(patch.deferred, 'after launch')
  const plan = await planGatedPatches()
  assert.equal(plan.failed, false, plan.steps.find((s) => s.error)?.error?.message)
  assert.deepEqual(plan.steps.map((s) => s.id), EXPECTED_IDS, 'every entry is still reported, in order')
  const step = plan.steps.find((s) => s.id === 'queue-limits')
  assert.equal(step.status, 'deferred')
  assert.deepEqual(plan.steps.filter((s) => s.status !== 'deferred').map((s) => s.id),
    EXPECTED_IDS.filter((id) => id !== 'queue-limits'))
  // Nothing of it reaches the output: no rule, and the client flag stays off.
  assert.ok(!lf(plan.after.get('firestore.rules')).includes('function postLimitsOk(kind, id)'))
  assert.ok(!lf(plan.after.get('src/utils/communityLimits.js')).includes('COMMUNITY_LIMITS_ENABLED = true'))
  // The later patches apply without it.
  for (const id of ['admin-claim-sweep', 'tool-votes']) {
    assert.notEqual(plan.steps.find((s) => s.id === id).status, 'failed', id)
  }
  assert.equal((await patchStates()).get('queue-limits'), 'deferred')
  // The applier says so in its summary, and the by-id helper can still reach it.
  assert.match(read('scripts/apply-gated-patches.mjs'), /Deferred until \$\{patch\.deferred\}/)
  assert.ok((await fileTextThrough('queue-limits', 'firestore.rules', { includeDeferred: true })).includes('function postLimitsOk(kind, id)'))
})

test('fileTextThrough skips deferred entries unless asked, so tests run on the text the owner will apply', async () => {
  const UNIQUE = 'function postLimitsOk(kind, id)'
  const votes = await fileTextThrough('tool-votes')
  assert.ok(!votes.includes(UNIQUE), 'the tool-votes tests would run against queue-limits text that is not applied')
  const plan = await planGatedPatches()
  assert.equal(votes, lf(plan.after.get('firestore.rules')), 'not the text the real apply plan produces')
  const lifted = await fileTextThrough('tool-votes', 'firestore.rules', { includeDeferred: true })
  assert.ok(lifted.includes(UNIQUE))
  assert.notEqual(lifted, votes)
})

test('the queue limits land in firestore.rules and flip the client flag with them (when un-deferred)', async () => {
  const plan = await planGatedPatches({ includeDeferred: true, upTo: EXPECTED_IDS.indexOf('queue-limits') + 1 })
  assert.equal(plan.failed, false, plan.steps.find((s) => s.error)?.error?.message)
  const rules = lf(plan.after.get('firestore.rules'))
  const flat = rules.replace(/\s+/g, ' ')
  assert.ok(flat.includes('function postLimitsOk(kind, id)'))
  assert.ok(flat.includes('getAfter(/databases/$(database)/documents/users/$(request.auth.uid)/limits/community)'))
  assert.ok(flat.includes("request.resource.data.submittedAt == request.time && promptShapeOk() && postLimitsOk('prompt', promptId)"))
  assert.ok(flat.includes("request.resource.data.submittedAt == request.time && submissionShapeOk() && postLimitsOk('submission', submissionId)"))
  assert.equal(flat.split('request.auth.token.email_verified == true').length - 1, 2)
  assert.ok(flat.includes("request.time > b.lastAt + duration.value(30, 's')"))
  assert.ok(lf(plan.after.get('src/utils/communityLimits.js')).includes('export const COMMUNITY_LIMITS_ENABLED = true'),
    'the rules land and the client stays switched off, which refuses every post')
})

test('the tool votes land in firestore.rules, last, and flip the client flag with them', async () => {
  const plan = await planGatedPatches()
  assert.equal(plan.failed, false, plan.steps.find((s) => s.error)?.error?.message)
  const rules = lf(plan.after.get('firestore.rules'))
  assert.match(rules, /match \/toolVotes\/\{toolId\}/)
  assert.match(rules, /match \/voters\/\{uid\}/)
  assert.ok(rules.indexOf('match /toolVotes/{toolId}') > rules.indexOf('match /analytics-daily/{day}'),
    'the tool votes no longer follow the analytics block they anchor on')
  assert.equal(GATED_PATCHES.at(-1).id, 'tool-votes', 'the tool votes must apply last')
  assert.ok(lf(plan.after.get('src/data/toolVotes.js')).includes('export const TOOL_VOTES_ENABLED = true'),
    'the rules land and the client stays switched off, which keeps voting hidden')
})

test('the kit edits rule lands in firestore.rules before the tool votes and flips its client flag', async () => {
  const plan = await planGatedPatches()
  assert.equal(plan.failed, false, plan.steps.find((s) => s.error)?.error?.message)
  const rules = lf(plan.after.get('firestore.rules'))
  assert.match(rules, /match \/projects\/\{projectId\}\/kitEdits\/\{kitId\}/)
  assert.ok(rules.indexOf('match /projects/{projectId}/kitEdits/{kitId}') < rules.indexOf('match /projects/{projectId} {'), 'the rule sits in the user document, before the project sync block')
  assert.ok(rules.indexOf('match /projects/{projectId}/kitEdits/{kitId}') < rules.indexOf('match /toolVotes/{toolId}'))
  const flat = rules.replace(/\s+/g, ' ')
  assert.ok(flat.includes('allow read: if isOwner();') && flat.includes('request.resource.data.rev == 1') && flat.includes('request.resource.data.rev == resource.data.rev + 1'))
  assert.ok(flat.includes("kitId in ['38-foundry', '42-fieldwork', '43-daybook', '45-uil4b']"))
  assert.ok(lf(plan.after.get('src/data/kitEditSync.js')).includes('export const KIT_EDITS_SYNC_ENABLED = true'))
  // takes nothing away: every line of the file without it is still there, in order, and it grants nothing outside its own block
  const without = lf((await planGatedPatches({ upTo: GATED_PATCHES.findIndex((p) => p.id === 'kit-edits') })).after.get('firestore.rules')).split('\n')
  const at = rules.split('\n')
  let i = 0
  for (const line of at) if (i < without.length && line === without[i]) i++
  assert.equal(i, without.length, 'the patch removed or changed a line that was already there')
  // the same input gives the same output
  assert.equal(lf((await planGatedPatches()).after.get('firestore.rules')), rules)
})

test('nothing the patches grant is taken away from the file they land in', async () => {
  // The blast radius, asserted rather than described. The rules patches may
  // replace lines — the moderator role rewrites three of them — so this checks
  // the two properties that would be a real widening if they went: the billing
  // lock on users/{uid}, and the fact that reading the analytics counters is
  // still gated to one email rather than to any reviewer.
  const plan = await planGatedPatches()
  const rules = lf(plan.after.get('firestore.rules'))
  assert.match(rules, /function lockedUserFields\(\)[\s\S]*?'lifetimeEntitlement', 'subscription', 'stripeCustomerId'/,
    'the billing fields are no longer locked on users/{uid}')
  // The analytics read is gated on the `admin` CLAIM. It used to compare
  // `request.auth.token.email` against the owner's address, written into the
  // rules file — which is what made this assertion a string match on a personal
  // address in a public repository. The claim is the stronger gate (it is
  // minted from a server-verified email against the server-side allowlist) and
  // the property this line guards is unchanged: NOT isReviewer(), because
  // reviewing submissions is not a reason to hand a volunteer site-wide usage
  // analytics.
  assert.match(rules, /match \/analytics-daily\/\{day\} \{\s*\r?\n\s*allow read: if request\.auth != null && request\.auth\.token\.admin == true;/,
    'analytics-daily read was widened — reviewing submissions is not a reason to hand over usage analytics')
  assert.doesNotMatch(rules, /allow read: if request\.auth != null && request\.auth\.token\.email ==/,
    'the analytics read is matching on an email literal again — that publishes the one account worth phishing '
    + 'in a file anybody can read, and it is weaker than the claim it replaced')
  assert.doesNotMatch(rules, /provider-health/,
    'the server-only counter now has a rules block, which makes it reachable from a client')
})

/* ═══════════════════════════════════════════════════════════════════════════
   3 · The command the owner types
   ═══════════════════════════════════════════════════════════════════════════ */

test('package.json still carries the apply:gated script', () => {
  // Guard 4. The owner is told to type exactly this.
  const pkg = JSON.parse(read('package.json'))
  assert.equal(pkg.scripts['apply:gated'], 'node scripts/apply-gated-patches.mjs',
    'the one command docs/OWNER-ACTIONS.md §1.3 tells the founder to run is gone from package.json')
  assert.ok(fs.existsSync(path.join(ROOT, 'scripts/apply-gated-patches.mjs')))
})

test('the owner document names the command and still shows the diffs', { skip: NO_OWNER_ACTIONS }, () => {
  // The document is the artefact: an owner who cannot find the command cannot
  // run it, and a document that only names the command has taken away the
  // diffs they were told to review.
  const doc = read('docs/OWNER-ACTIONS.md')
  assert.ok(doc.length > 1000,
    `docs/OWNER-ACTIONS.md read as ${doc.length} bytes — an empty document cannot fail `
    + 'the four matches below for the reason they are written')
  assert.match(doc, /npm run apply:gated/,
    'docs/OWNER-ACTIONS.md no longer names the one command that applies these')
  assert.match(doc, /firestore\.rules/)
  assert.match(doc, /isReviewer\(\)/,
    'the moderator diff is no longer shown in the document — the reader who wants to see it cannot')
  assert.match(doc, /api\/verify-admin\.js/,
    'the document no longer names the route that mints the moderator claim — it is one of '
    + 'the files the command writes, and the reader who wants to see that diff cannot find it')
})

test('the undo is one command, and it names every file the applier writes', () => {
  // It is printed on every failure path, and it is the only thing standing
  // between a failed check and an owner who cannot get back to where they were.
  const undo = undoCommand()
  assert.match(undo, /^git checkout -- /)
  for (const file of TARGET_FILES) assert.ok(undo.includes(file), `the undo does not restore ${file}`)
})

/* ═══════════════════════════════════════════════════════════════════════════
   4 · The applier never writes the gated files by planning
   ═══════════════════════════════════════════════════════════════════════════ */

test('planning the run leaves every gated file byte-identical', async () => {
  // The guarantee the whole design rests on, asserted rather than intended: a
  // dry run, this test, and the guard suite all plan the full run, and none of
  // them may touch the originals. The first draft of the per-project applier
  // did apply-read-reverse against the working tree, and a process killed
  // between the second and third step would have left an approval-gated file
  // modified on an agent's branch.
  const before = TARGET_FILES.map((f) => read(f))
  await planGatedPatches()
  const after = TARGET_FILES.map((f) => read(f))
  assert.deepEqual(after, before,
    'planning the gated patches modified a file it is only ever allowed to read')
})

test('line endings cannot make a live patch look like a stale one', async () => {
  // FOUND BY RUNNING IT, not by reading it. `git apply` compares context bytes,
  // so a CRLF patch against an LF file fails with "patch does not apply" —
  // indistinguishable from a patch that has genuinely gone stale, and it is the
  // refusal the owner would have hit on their SECOND run: the dirty-tree check
  // reconstructs the committed file with `git show`, which is always LF, while
  // this repository checks the same file out as CRLF on Windows.
  //
  // Both spellings of the same tree must plan identically.
  const asLf = (f) => lf(read(f))
  const asCrlf = (f) => lf(read(f)).replace(/\n/g, '\r\n')

  const fromLf = await planGatedPatches({ seed: asLf })
  const fromCrlf = await planGatedPatches({ seed: asCrlf })
  assert.equal(fromLf.failed, false, `an all-LF checkout cannot apply the patches: ${fromLf.steps.find((s) => s.error)?.error?.message}`)
  assert.equal(fromCrlf.failed, false, `an all-CRLF checkout cannot apply the patches: ${fromCrlf.steps.find((s) => s.error)?.error?.message}`)
  for (const file of TARGET_FILES) {
    assert.equal(lf(fromLf.after.get(file)), lf(fromCrlf.after.get(file)),
      `${file} comes out differently depending on the line endings it went in with`)
    // ...and each keeps the endings it arrived with, so the owner's diff is
    // the change and not a whole-file rewrite.
    assert.ok(!/\r\n/.test(fromLf.after.get(file)), `${file}: an LF file came back with CRLF in it`)
    assert.ok(!/(?<!\r)\n/.test(fromCrlf.after.get(file)), `${file}: a CRLF file came back with bare LF in it`)
  }
})

test('the plan is deterministic — two runs produce the same bytes', async () => {
  // Idempotence at the level the owner experiences it: running the command
  // twice must leave the tree exactly where the first run left it. Proved here
  // on the plan rather than the tree, so it runs on every unit test without
  // writing anything.
  const a = await planGatedPatches()
  const b = await planGatedPatches({ seed: (f) => a.after.get(f) })
  assert.equal(b.failed, false)
  assert.deepEqual(
    b.steps.map((s) => s.status), EXPECTED_IDS.map((id) => (id === 'queue-limits' ? 'deferred' : 'skipped')),
    'a second run must find every live change already applied, and queue-limits still deferred',
  )
  assert.equal(a.steps.find((s) => s.id === 'queue-limits').status, 'deferred', 'the first run defers it too')
  for (const file of TARGET_FILES) {
    assert.equal(lf(b.after.get(file)), lf(a.after.get(file)),
      `${file} is not byte-identical after a second run — the command is not idempotent`)
  }
})

test('queue-limits tells the founder to deploy the indexes and run the backfill before applying it', () => {
  const patch = GATED_PATCHES.find((p) => p.id === 'queue-limits')
  assert.match(patch.before, /firebase deploy --only firestore:indexes/)
  assert.match(patch.before, /scripts\/backfill-submitted-at\.mjs/)
  assert.ok(patch.before.indexOf('firestore:indexes') < patch.before.indexOf('backfill-submitted-at'), 'indexes first, then the backfill')
  assert.ok(fs.existsSync(path.join(ROOT, 'scripts/backfill-submitted-at.mjs')), 'the script the note names exists')
  assert.equal(read('scripts/apply-gated-patches.mjs').includes('patch.before'), true, 'the applier prints the note')
})
