// THE APPROVAL-GATED CHANGES, IN ONE REGISTRY.
//
// ═══════════════════════════════════════════════════════════════════════════
// WHY THIS EXISTS
// ═══════════════════════════════════════════════════════════════════════════
// Reviewed, tested changes cannot be committed from an agent branch.
// `firestore.rules`, `api/verify-admin.js` and `src/contexts/AuthContext.jsx`
// may not be staged by an automated commit, even after the owner has said yes
// (stricter than docs/reference/human-validation-zones.md). So each change ships as a diff
// that is committed, tested and unapplied, and somebody has to type it in.
//
// Hand-applied diffs across several files are as many chances to paste one into
// the wrong place. This module is the single description of all of them — what
// each one is, how to tell whether it is already in, how to put it in, and what
// it grants in a sentence a non-engineer can act on. Two things read it:
//
//   · scripts/apply-gated-patches.mjs  (`npm run apply:gated`) — the one
//     command the owner runs.
//   · tests/unit/gated-patch-applier.test.js — which fails if any of them
//     goes stale against its target, or if the applier stops covering one.
//
// ═══════════════════════════════════════════════════════════════════════════
// THE TWO RULES THIS FILE FOLLOWS
// ═══════════════════════════════════════════════════════════════════════════
//
// 1. NOTHING IS RE-DERIVED. Every hunk here comes from the artefact the review
//    produced — a committed `.patch`, or the anchored replacements in
//    tests/rules/pending-firestore-rules.mjs that the emulator suite already
//    runs. If a patch is regenerated, this module changes with it and cannot
//    quietly grant something the review never saw.
//
// 2. THE TARGET FILES ARE NEVER WRITTEN UNTIL EVERY PATCH HAS APPLIED. Each
//    patch lands in a scratch directory inside the repository, in order, and
//    the results are copied over the originals only once every one has
//    succeeded. A run that fails halfway leaves the tree exactly as it found
//    it — which matters most for `firestore.rules`, where a half-applied file
//    does not compile and locks every client out of its own data.
//
// ═══════════════════════════════════════════════════════════════════════════
// THE ORDER IS LOAD-BEARING, AND IT IS NOT THE READING ORDER
// ═══════════════════════════════════════════════════════════════════════════
// Several of them edit `firestore.rules`, and most are unified diffs carrying
// three lines of context. Applying them in the wrong order breaks that
// context and `git apply` refuses:
//
//   · per-project sync inserts inside `match /users/{userId}`, and its trailing
//     context is the `// Feedback — anyone can create, only admin can ...`
//     comment. The moderator role REWRITES that comment. So per-project first.
//   · the moderator role deletes `function isAdmin()` from
//     `match /community-submissions`, and its trailing context is the
//     `// A client may only ever create its OWN submission` comment. The
//     feedback bounds insert forty lines between the two. So the moderator role
//     before the feedback bounds — which is also the order #418 verified
//     against #390's working copy on the emulator.
//   · the tool votes append after the end of `match /analytics-daily/{day}`,
//     and the feedback bounds and the analytics counters both rewrite text
//     inside that block, so the tool votes go LAST.
//
// The moderator role's SECOND part is the only one that edits a file no other
// patch touches (api/verify-admin.js), so it is order-independent — but it is
// kept inside the same entry rather than made a fifth, because a rules file
// that understands a moderator and a route that never mints one is precisely
// the half-shipped state this row spent weeks in.
//
// The owner never sees this ordering problem, which is the point of the
// command existing.
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdtemp, readFile, writeFile, rm, mkdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PENDING_PATCHES, PENDING_MARKERS } from '../tests/rules/pending-firestore-rules.mjs'

const execFileAsync = promisify(execFile)

export const ROOT = fileURLToPath(new URL('../', import.meta.url))
export const RULES_PATH = path.join(ROOT, 'firestore.rules')

const abs = (rel) => path.join(ROOT, rel)

/** LF everywhere, so a CRLF checkout cannot make a match fail. */
export const lf = (text) => text.replace(/\r\n/g, '\n')

/** Whatever the file already used, restored after the patching is done. */
const dominantEol = (text) => (/\r\n/.test(text) ? '\r\n' : '\n')
const withEol = (text, eol) => (eol === '\r\n' ? lf(text).replace(/\n/g, '\r\n') : lf(text))

/* ── The rule the per-project sync design is waiting on ──────────────────── */

/**
 * The one rule docs/design/per-project-sync-rules.patch adds. Exported here
 * rather than beside the patch script so the registry has no import cycle;
 * scripts/per-project-rules-patch.mjs re-exports it for its existing callers.
 */
export const RULE_MATCHER =
  /match \/projects\/\{projectId\}\s*\{\s*allow read, write: if isOwner\(\);\s*\}/

/* ── Applying a committed unified diff, to a copy ────────────────────────── */

/**
 * `git apply` rather than a hand-rolled splice, for the reason
 * the Firebase deferral trial once gave: a patch verified by a bespoke
 * applier is a patch verified against something other than what the owner
 * will run. `--directory` makes every byte git writes land inside the scratch
 * directory, so the gated originals are read and never written.
 *
 * LINE ENDINGS ARE REMOVED FROM THE QUESTION FIRST. `git apply` compares
 * context lines byte for byte, so a CRLF patch against an LF file fails with
 * "patch does not apply" — which reads exactly like a patch that has gone
 * stale, and is not. This repository checks out CRLF on Windows and LF
 * everywhere else, and the two mix the moment anything reads a committed blob
 * (`git show HEAD:...` is always LF) and compares it with the working tree.
 * So the scratch copy is LF, the patch is copied to LF beside it, and
 * planGatedPatches puts the file's own line endings back at the end.
 */
async function gitApplyInto(patchAbs, ws, { check = false } = {}) {
  const flat = path.join(ws.dir, `${path.basename(patchAbs)}.lf`)
  await writeFile(flat, lf(await readFile(patchAbs, 'utf8')), 'utf8')
  const args = ['apply', '--unsafe-paths', `--directory=${ws.scratchRel}`]
  if (check) args.push('--check')
  args.push(flat)
  await execFileAsync('git', args, { cwd: ROOT })
}

/* ── The registry ───────────────────────────────────────────────────────────── */

const PER_PROJECT_PATCH = 'docs/design/per-project-sync-rules.patch'
const MODERATOR_PATCH = 'docs/design/moderator-role-rules.patch'
const MODERATOR_ROUTE_PATCH = 'docs/design/moderator-verify-admin.patch'
const ICON_PATCH = 'docs/design/community-icon-rules.patch'
const ANALYTICS_PATCH = 'docs/design/analytics-counters-rules.patch'
const PROFILE_PATCH = 'docs/design/profile-types-rules.patch'
const PROFILE_ROUTE_PATCH = 'docs/design/profile-text-verify-admin.patch'
const PAYLOAD_PATCH = 'docs/design/submission-payload-rules.patch'
const UPLOAD_PATCH = 'docs/design/upload-limits-rules.patch'
const QUEUE_PATCH = 'docs/design/queue-limits-rules.patch'
const LIMITS_FILE = 'src/utils/communityLimits.js'
const LIMITS_OFF = 'export const COMMUNITY_LIMITS_ENABLED = false'
const LIMITS_ON = 'export const COMMUNITY_LIMITS_ENABLED = true'
const KIT_EDITS_PATCH = 'docs/design/kit-edits-rules.patch'
const KIT_EDITS_FILE = 'src/data/kitEditSync.js'
const KIT_EDITS_OFF = 'export const KIT_EDITS_SYNC_ENABLED = false'
const KIT_EDITS_ON = 'export const KIT_EDITS_SYNC_ENABLED = true'
const VOTES_PATCH = 'docs/design/tool-votes-rules.patch'
const SWEEP_ROUTE_PATCH = 'docs/design/admin-claim-sweep-verify-admin.patch'
const VOTES_FILE = 'src/data/toolVotes.js'
const VOTES_OFF = 'export const TOOL_VOTES_ENABLED = false'
const VOTES_ON = 'export const TOOL_VOTES_ENABLED = true'

/**
 * The feedback bounds are NOT a `.patch` file: they were written as anchored
 * find/replace pairs so tests/rules/firestore-rules-pending.test.js could run
 * the emulator against the result before the owner ever saw it. Reusing that
 * exact module is the whole reason to import from tests/ — a second copy of
 * these anchors would be a second thing to keep in step, and the copy the
 * emulator ran is the one that matters.
 */
function applyPendingAnchors(text) {
  let out = lf(text)
  for (const patch of PENDING_PATCHES) {
    const occurrences = out.split(patch.find).length - 1
    if (occurrences !== 1) {
      throw new Error(
        `the "${patch.id}" anchor matched ${occurrences} times in firestore.rules, expected exactly 1`,
      )
    }
    // A FUNCTION replacer, not the string: String.replace reads `$&`, "$`" and
    // `$'` in the replacement as substitution patterns, and the analytics day
    // regex ends in `$'`.
    out = out.replace(patch.find, () => patch.replace)
  }
  return out
}

/**
 * The registry. `parts` exist because some of them are a pair that must land
 * together or not at all — a rule with no client behind it, or a client with no
 * rule, is the exact silent failure these changes abolish. Splitting them means
 * a half-applied change can be COMPLETED rather than refused.
 */
export const GATED_PATCHES = [
  {
    id: 'per-project-sync',
    title: 'Per-project sync',
    source: 'docs/design/per-project-sync-rules.patch',
    grants:
      'every saved project gets its own document instead of all of them sharing one, '
      + 'so sync stops dying silently at about thirty projects with logos',
    files: ['firestore.rules'],
    parts: [
      {
        name: 'the rule',
        file: 'firestore.rules',
        detect: (text) => RULE_MATCHER.test(text),
        apply: async (ctx) => { await gitApplyInto(abs(PER_PROJECT_PATCH), ctx) },
        check: async (ctx) => { await gitApplyInto(abs(PER_PROJECT_PATCH), ctx, { check: true }) },
      },
    ],
  },
  {
    id: 'moderator-role',
    title: 'Moderator role',
    source:
      'docs/design/moderator-role-rules.patch (PR #390) '
      + '+ docs/design/moderator-verify-admin.patch',
    grants:
      'the rules now honour a `moderator` claim on feedback, community prompts and '
      + 'community submissions, AND the admin handshake mints that claim from the '
      + 'roster, so the founder can actually appoint somebody and stop being the '
      + 'only person who can clear the queue',
    files: ['firestore.rules', 'api/verify-admin.js'],
    parts: [
      {
        name: 'isReviewer() on the three review collections',
        file: 'firestore.rules',
        detect: (text) => /function isReviewer\(\)/.test(text)
          && /allow read, update, delete: if isReviewer\(\);/.test(text),
        apply: async (ctx) => { await gitApplyInto(abs(MODERATOR_PATCH), ctx) },
        check: async (ctx) => { await gitApplyInto(abs(MODERATOR_PATCH), ctx, { check: true }) },
      },
      {
        // The half #441 could not cover. Its diff in #390 was prose plus a
        // partial hunk, so the applier said on every run that minting the claim
        // was still a separate job; the work itself was stranded, uncommitted,
        // in a worktree. This patch is a real `git diff` of that work against
        // the api/verify-admin.js that is on main today — nothing re-derived
        // and nothing hand-written — so a rules file that understands a
        // moderator and a route that grants one now land in the same command.
        //
        // A SEPARATE PART RATHER THAN A SECOND HUNK IN THE RULES PATCH, because
        // the two edit different files and `git apply` takes one diff per call.
        // Splitting them also means a tree where one half is already in can be
        // COMPLETED rather than refused — the same reason per-project sync is
        // split into its rule and its flag.
        name: 'the roster half of the handshake in api/verify-admin.js',
        file: 'api/verify-admin.js',
        // Asked of the RESULT, not of whether the patch still applies: the two
        // calls that make the role real are the reconciliation (which mints and
        // un-mints the claim from the roster) and the owner-only assignment.
        detect: (text) => /reconcileModeratorClaim\(decoded\)/.test(lf(text))
          && /req\.body\?\.moderatorAction/.test(lf(text)),
        apply: async (ctx) => { await gitApplyInto(abs(MODERATOR_ROUTE_PATCH), ctx) },
        check: async (ctx) => { await gitApplyInto(abs(MODERATOR_ROUTE_PATCH), ctx, { check: true }) },
      },
    ],
  },
  {
    id: 'feedback-bounds',
    title: 'Feedback create closed, signed-in writes bounded',
    source: 'tests/rules/pending-firestore-rules.mjs (PR #418)',
    grants:
      'a stranger can no longer put anything into the feedback queue, and every '
      + 'signed-in write is held to the shape and size the app actually sends',
    files: ['firestore.rules'],
    parts: [
      {
        name: 'the four bounded rules',
        file: 'firestore.rules',
        // The same markers the emulator suite uses to decide whether the file
        // already carries this diff. One definition, so the applier and the
        // tests can never disagree about what "already applied" means.
        detect: (text) => PENDING_PATCHES.every((p) => PENDING_MARKERS[p.id](lf(text))),
        apply: async (ctx) => {
          const rel = 'firestore.rules'
          await ctx.write(rel, applyPendingAnchors(await ctx.read(rel)))
        },
      },
    ],
  },
  {
    id: 'community-icon',
    title: 'Icon submissions accepted',
    source: 'docs/design/community-icon-rules.patch',
    grants:
      'a signed-in member can submit an icon to the community review queue, which the '
      + 'rules refuse today (every icon submit fails with a "could not reach the review '
      + 'queue" message); the markup is capped at 8192 characters',
    files: ['firestore.rules'],
    parts: [
      {
        name: 'icon kind and svg payload key',
        file: 'firestore.rules',
        detect: (text) => lf(text).includes("'palette', 'icon']"),
        apply: async (ctx) => { await gitApplyInto(abs(ICON_PATCH), ctx) },
        check: async (ctx) => { await gitApplyInto(abs(ICON_PATCH), ctx, { check: true }) },
      },
    ],
  },
  {
    id: 'analytics-counters',
    title: 'Analytics counters and grand totals protected',
    source: 'docs/design/analytics-counters-rules.patch',
    grants:
      'a signed-in account can no longer delete counters or lower the two grand totals '
      + '(views and icon copies); it can still change an individual page, tool or icon '
      + 'counter. Only your admin sign-in can delete counters or lower the totals, which is what '
      + 'the reset button uses',
    files: ['firestore.rules'],
    parts: [
      {
        name: 'counters only grow for non-admins',
        file: 'firestore.rules',
        detect: (text) => lf(text).includes('function countersOnlyGrow()'),
        apply: async (ctx) => { await gitApplyInto(abs(ANALYTICS_PATCH), ctx) },
        check: async (ctx) => { await gitApplyInto(abs(ANALYTICS_PATCH), ctx, { check: true }) },
      },
    ],
  },
  {
    id: 'profile-types',
    title: 'Profile fields type-checked',
    source: 'docs/design/profile-types-rules.patch + docs/design/profile-text-verify-admin.patch',
    grants:
      'a profile can only hold text of a sane length in name, email, photo, location, '
      + 'website, bio, company and flair (and numbers and short text in the onboarding '
      + 'record), and the Admin users list turns those fields into capped text, so one '
      + 'bad value can no longer crash your Admin page',
    files: ['firestore.rules', 'api/verify-admin.js'],
    parts: [
      {
        name: 'type and length checks on users/{uid}',
        file: 'firestore.rules',
        detect: (text) => lf(text).includes('function profileTypesOk()'),
        apply: async (ctx) => { await gitApplyInto(abs(PROFILE_PATCH), ctx) },
        check: async (ctx) => { await gitApplyInto(abs(PROFILE_PATCH), ctx, { check: true }) },
      },
      {
        name: 'the users list coerces profile fields to capped text',
        file: 'api/verify-admin.js',
        detect: (text) => lf(text).includes('function profileText(value, max)'),
        apply: async (ctx) => { await gitApplyInto(abs(PROFILE_ROUTE_PATCH), ctx) },
        check: async (ctx) => { await gitApplyInto(abs(PROFILE_ROUTE_PATCH), ctx, { check: true }) },
      },
    ],
  },
  {
    id: 'submission-payload',
    title: 'Submission payload bounded',
    source: 'docs/design/submission-payload-rules.patch',
    grants:
      'a community submission that has an angle must give it as a number, any gradient '
      + 'stops must be colour and position pairs, and any palette colours must be short '
      + 'text, so one submission can no longer be a megabyte inside the list-length limits',
    files: ['firestore.rules'],
    parts: [
      {
        name: 'angle type and list element caps',
        file: 'firestore.rules',
        detect: (text) => lf(text).includes('function payloadElementsOk()'),
        apply: async (ctx) => { await gitApplyInto(abs(PAYLOAD_PATCH), ctx) },
        check: async (ctx) => { await gitApplyInto(abs(PAYLOAD_PATCH), ctx, { check: true }) },
      },
    ],
  },
  {
    id: 'upload-limits',
    title: 'Media uploads limited',
    source: 'docs/design/upload-limits-rules.patch',
    grants:
      'only a signed-in account with a verified email can upload community media, each file '
      + 'up to 10 MiB, under ten fixed names per type (webp, png, jpg, gif, mp4, webm) so an '
      + 'account holds at most 60 files, and an account can delete its own files but not '
      + 'overwrite one. Reviewers can still read every file. SVG and QuickTime uploads are no '
      + 'longer accepted',
    files: ['storage.rules'],
    parts: [
      {
        name: 'verified, 10 MiB, fixed slot names, owner delete',
        file: 'storage.rules',
        detect: (text) => lf(text).includes('function slotAndType(name, mime)'),
        apply: async (ctx) => { await gitApplyInto(abs(UPLOAD_PATCH), ctx) },
        check: async (ctx) => { await gitApplyInto(abs(UPLOAD_PATCH), ctx, { check: true }) },
      },
    ],
  },
  {
    id: 'queue-limits',
    // Held back until after launch (founder decision). The planner and the
    // applier skip it, so it stays out of firestore.rules and the client flag
    // stays off. The patch, the backfill note and the client file are kept so it
    // can be switched back on by deleting this line. Tests that prove what it
    // grants still reach it through fileTextThrough.
    deferred: 'after launch',
    title: 'Community posts limited',
    source: 'docs/design/queue-limits-rules.patch + src/utils/communityLimits.js',
    grants:
      'only an account with a verified email can send a prompt or a submission to the review '
      + 'queue, at most one every 30 seconds and ten of each kind per 24 hours, and the queue '
      + 'is ordered on the time the server received each one, which the sender cannot choose',
    files: ['firestore.rules', 'src/utils/communityLimits.js'],
    before:
      '1) deploy the new indexes: firebase deploy --only firestore:indexes, and wait for them to '
      + 'finish building. 2) run node --env-file=.env.local scripts/backfill-submitted-at.mjs, check '
      + 'the list, then run it again with --write --all-statuses, so items already queued keep '
      + 'their place once the queue is ordered on submittedAt. 3) then apply this, and deploy the '
      + 'rules first and the site second. 4) after the patch is live, run node --env-file=.env.local '
      + 'scripts/backfill-submitted-at.mjs --write --all-statuses again: anything posted between '
      + 'step 2 and the deploy has no submittedAt, and the run is safe to repeat',
    parts: [
      {
        name: 'verified, counted, server-stamped posts',
        file: 'firestore.rules',
        detect: (text) => lf(text).includes('function postLimitsOk(kind, id)'),
        apply: async (ctx) => { await gitApplyInto(abs(QUEUE_PATCH), ctx) },
        check: async (ctx) => { await gitApplyInto(abs(QUEUE_PATCH), ctx, { check: true }) },
      },
      {
        // The client writes a counter and a server stamp that the old rules
        // refuse, so it stays off until the rules are in, as per-project sync does.
        name: 'the client flag',
        file: LIMITS_FILE,
        detect: (text) => lf(text).includes(LIMITS_ON),
        apply: async (ctx) => {
          const text = await ctx.read(LIMITS_FILE)
          if (!lf(text).includes(LIMITS_OFF)) throw new Error(`${LIMITS_OFF} is no longer in ${LIMITS_FILE}`)
          await ctx.write(LIMITS_FILE, lf(text).replace(LIMITS_OFF, LIMITS_ON))
        },
      },
    ],
  },
  {
    // Only edits api/verify-admin.js, after the moderator and profile parts and
    // before the tool votes, which must stay last.
    // The sweep itself lives in api/_lib/adminClaimSweep.js, which is not gated.
    id: 'admin-claim-sweep',
    title: 'Removed admins lose the claim',
    source: SWEEP_ROUTE_PATCH,
    grants:
      'when you open Admin, the site checks every account at most once every six hours and '
      + 'takes the admin sign-in away from anyone no longer on your admin email list, and '
      + 'signs them out, so removing someone from the list is enough on its own. Your own '
      + 'account is never touched, and nothing happens if the list is empty',
    files: ['api/verify-admin.js'],
    parts: [
      {
        name: 'the sweep on a verified admin call',
        file: 'api/verify-admin.js',
        detect: (text) => lf(text).includes("import { sweepIfDue } from './_lib/adminClaimSweep.js'"),
        apply: async (ctx) => { await gitApplyInto(abs(SWEEP_ROUTE_PATCH), ctx) },
        check: async (ctx) => { await gitApplyInto(abs(SWEEP_ROUTE_PATCH), ctx, { check: true }) },
      },
    ],
  },
  {
    // Inserts in `match /users/{userId}`, between the sync and per-project blocks, text no other patch edits, so it does not
    // depend on the others' context; it sits before the tool votes, which must stay last.
    id: 'kit-edits',
    title: 'Saved kit edits',
    source: 'docs/design/kit-edits-rules.patch + src/data/kitEditSync.js',
    grants:
      'the account that owns a project can save, read and delete that project\'s edits to a '
      + 'guideline kit (one record per kit: the words, page order and pages switched off, and '
      + 'logo and picture choices), and nobody else can; a record holds only those fields, names '
      + 'one of the four kits, and each save moves its revision up by exactly one',
    files: ['firestore.rules', KIT_EDITS_FILE],
    parts: [
      {
        name: 'the rule',
        file: 'firestore.rules',
        detect: (text) => /match \/projects\/\{projectId\}\/kitEdits\/\{kitId\}/.test(lf(text)),
        apply: async (ctx) => { await gitApplyInto(abs(KIT_EDITS_PATCH), ctx) },
        check: async (ctx) => { await gitApplyInto(abs(KIT_EDITS_PATCH), ctx, { check: true }) },
      },
      {
        // The editor keeps edits in this browser while this is false: every write it sent
        // would be refused by the old rules.
        name: 'the client flag',
        file: KIT_EDITS_FILE,
        detect: (text) => lf(text).includes(KIT_EDITS_ON),
        apply: async (ctx) => {
          const text = await ctx.read(KIT_EDITS_FILE)
          if (!lf(text).includes(KIT_EDITS_OFF)) throw new Error(`${KIT_EDITS_OFF} is no longer in ${KIT_EDITS_FILE}`)
          await ctx.write(KIT_EDITS_FILE, lf(text).replace(KIT_EDITS_OFF, KIT_EDITS_ON))
        },
      },
    ],
  },
  {
    id: 'tool-votes',
    title: 'Roadmap voting',
    source: 'docs/design/tool-votes-rules.patch + src/data/toolVotes.js',
    grants:
      'a signed-in account can vote once for each tool that is still being built and take that '
      + 'vote back, and the public count moves by exactly one, only together with that '
      + 'account\'s own vote; nobody can set or delete a count, and only your admin sign-in '
      + 'can close voting on a tool',
    files: ['firestore.rules', VOTES_FILE],
    parts: [
      {
        name: 'the rule',
        file: 'firestore.rules',
        detect: (text) => /match \/toolVotes\/\{toolId\}/.test(lf(text)),
        apply: async (ctx) => { await gitApplyInto(abs(VOTES_PATCH), ctx) },
        check: async (ctx) => { await gitApplyInto(abs(VOTES_PATCH), ctx, { check: true }) },
      },
      {
        // The roadmap page is left out of the site while this is false: every
        // vote it took would be refused by the old rules.
        name: 'the client flag',
        file: VOTES_FILE,
        detect: (text) => lf(text).includes(VOTES_ON),
        apply: async (ctx) => {
          const text = await ctx.read(VOTES_FILE)
          if (!lf(text).includes(VOTES_OFF)) throw new Error(`${VOTES_OFF} is no longer in ${VOTES_FILE}`)
          await ctx.write(VOTES_FILE, lf(text).replace(VOTES_OFF, VOTES_ON))
        },
      },
    ],
  },
]

/** Every file any entry touches, de-duplicated, in a stable order. */
export const TARGET_FILES = [...new Set(GATED_PATCHES.flatMap((p) => p.files))].sort()

/* ── The workspace ──────────────────────────────────────────────────────── */

/**
 * A scratch copy of every target file, inside the repository because
 * `git apply --directory` resolves relative to the repository root and refuses
 * to escape it. Uniquely named, because every agent on this machine shares one
 * scratch space and a fixed name collides mid-use.
 */
export async function openWorkspace(seed) {
  const dir = await mkdtemp(path.join(ROOT, '.tmp-gated-patch-'))
  const rel = path.basename(dir)
  const cache = new Map()
  for (const file of TARGET_FILES) {
    // LF inside the workspace, unconditionally — see gitApplyInto.
    const text = lf(seed ? seed(file) : await readFile(abs(file), 'utf8'))
    const dest = path.join(dir, file)
    await mkdir(path.dirname(dest), { recursive: true })
    await writeFile(dest, text, 'utf8')
    cache.set(file, text)
  }
  return {
    dir,
    scratchRel: rel,
    async read(file) {
      if (cache.has(file)) return cache.get(file)
      return readFile(path.join(dir, file), 'utf8')
    },
    async write(file, text) {
      cache.set(file, text)
      await writeFile(path.join(dir, file), text, 'utf8')
    },
    /** git apply writes behind our back, so the cache has to be dropped. */
    async refresh(file) {
      const text = await readFile(path.join(dir, file), 'utf8')
      cache.set(file, text)
      return text
    },
    async close() { await rm(dir, { recursive: true, force: true }) },
  }
}

/**
 * What each entry would do to the current tree, without doing any of it.
 *
 * @param {object} [opts]
 * @param {(file: string) => string} [opts.seed] file contents to start from,
 *   instead of what is on disk. Used by the tests to plan against HEAD.
 * @param {boolean} [opts.includeDeferred] plan entries marked `deferred` too.
 *   The applier never sets it; fileTextThrough does, for the tests.
 * @param {number} [opts.upTo] apply only the first N entries. The dirty-tree
 *   check uses it to ask "is this tree HEAD plus a prefix of what I do?".
 * @returns {Promise<{ steps: object[], after: Map<string,string>, before: Map<string,string> }>}
 */
export async function planGatedPatches(opts = {}) {
  const before = new Map()
  for (const file of TARGET_FILES) {
    before.set(file, opts.seed ? opts.seed(file) : await readFile(abs(file), 'utf8'))
  }
  const limit = opts.upTo ?? GATED_PATCHES.length
  const ws = await openWorkspace((file) => before.get(file))
  const steps = []
  try {
    for (const patch of GATED_PATCHES.slice(0, limit)) {
      const step = { id: patch.id, patch, status: 'pending', done: [], missing: [], error: null }
      if (patch.deferred && !opts.includeDeferred) {
        step.status = 'deferred'
        steps.push(step)
        continue
      }
      for (const part of patch.parts) {
        const text = await ws.read(part.file)
        if (part.detect(text)) step.done.push(part.name)
        else step.missing.push(part)
      }
      if (step.missing.length === 0) {
        step.status = 'skipped'
        steps.push(step)
        continue
      }
      try {
        for (const part of step.missing) {
          await part.apply(ws)
          // EVERY file, not just this part's. `git apply` writes behind the
          // cache and one patch can touch two files: the deferral converts both
          // contexts in a single hunk set, and refreshing only the one the
          // detector looks at left the second one reading as unpatched — half a
          // deferral, reported as a whole one.
          for (const file of TARGET_FILES) await ws.refresh(file)
          const text = await ws.read(part.file)
          if (!part.detect(text)) {
            throw new Error(
              `${patch.title}: "${part.name}" was applied to ${part.file} but the result does not `
              + 'contain the rule it is meant to grant. The patch applied cleanly and granted nothing.',
            )
          }
        }
        step.status = step.done.length ? 'completed' : 'applied'
      } catch (error) {
        step.status = 'failed'
        step.error = error
        steps.push(step)
        // Everything after a failure is unreachable: the remaining rules
        // patches are written against the result of this one.
        for (const rest of GATED_PATCHES.slice(GATED_PATCHES.indexOf(patch) + 1, limit)) {
          if (rest.deferred && !opts.includeDeferred) {
            steps.push({ id: rest.id, patch: rest, status: 'deferred', done: [], missing: [], error: null })
            continue
          }
          steps.push({ id: rest.id, patch: rest, status: 'not-reached', done: [], missing: [], error: null })
        }
        return { steps, before, after: null, failed: true }
      }
      steps.push(step)
    }
    // Whatever line endings the file had, it keeps.
    const after = new Map()
    for (const file of TARGET_FILES) {
      const text = await ws.read(file)
      after.set(file, withEol(text, dominantEol(before.get(file))))
    }
    return { steps, before, after, failed: false }
  } finally {
    // The scratch directory is never the artefact — the planned text is
    // returned in memory — so it goes on every path, success or failure.
    await ws.close()
  }
}

/**
 * One target file as it stands with everything up to and INCLUDING the named
 * patch applied — in memory, never on disk.
 *
 * The emulator suite needs this: firestore.rules is approval-gated, so the rules
 * a moderator test is about do not exist in the tree until the owner runs the
 * command, and a test that only passed afterwards would prove nothing today and
 * break tomorrow. Running against the planned text makes the SAME assertions
 * hold on both sides of `npm run apply:gated`, because a patch that is already
 * in is skipped and the text comes back the same either way.
 *
 * Through the registry rather than around it, for the reason the registry
 * exists: the order is load-bearing, two of the rules patches are unified diffs
 * whose context the others move, and a helper that applied one of them alone
 * would be verifying something other than what the owner will run.
 *
 * LF, unconditionally. The emulator does not care and every caller compares.
 */
export async function fileTextThrough(id, file = 'firestore.rules', { includeDeferred = false } = {}) {
  const index = GATED_PATCHES.findIndex((p) => p.id === id)
  if (index === -1) throw new Error(`there is no gated patch called "${id}"`)
  // Deferred entries are skipped by default, exactly as the owner's command skips
  // them, so a test of one patch runs against the text that will really be applied.
  // A test about a deferred patch itself passes { includeDeferred: true }.
  const plan = await planGatedPatches({ upTo: index + 1, includeDeferred })
  if (plan.failed) {
    const bad = plan.steps.find((s) => s.status === 'failed')
    throw new Error(
      `the gated patches no longer apply as far as "${id}", so the tests that prove what it `
      + `grants cannot run: ${bad?.error?.message || 'unknown failure'}`,
    )
  }
  const text = plan.after.get(file)
  if (text === undefined) throw new Error(`"${file}" is not a file any gated patch touches`)
  return lf(text)
}

/**
 * A unified diff of one file's before/after, headed with the repository-relative
 * path rather than the scratch one, so the reader sees a path that exists.
 */
export async function diffOf(file, beforeText, afterText) {
  if (beforeText === afterText) return ''
  const dir = await mkdtemp(path.join(ROOT, '.tmp-gated-diff-'))
  try {
    const a = path.join(dir, 'a')
    const b = path.join(dir, 'b')
    await writeFile(a, beforeText, 'utf8')
    await writeFile(b, afterText, 'utf8')
    try {
      await execFileAsync('git', ['diff', '--no-index', '--unified=3', '--', a, b], { cwd: ROOT })
      return ''
    } catch (error) {
      // `git diff --no-index` exits 1 when the files differ, which is the case
      // this function exists for.
      const out = String(error.stdout || '')
      return out
        .replace(/^diff --git .*$/m, `diff --git a/${file} b/${file}`)
        .replace(/^--- .*$/m, `--- a/${file}`)
        .replace(/^\+\+\+ .*$/m, `+++ b/${file}`)
    }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

/* ── State, for the tests and for the dirty-tree check ───────────────────── */

/**
 * Where each entry stands against a given set of file contents.
 *
 * 'applied'  — the target already carries what the patch grants
 * 'pending'  — the patch is not in, and applies cleanly
 * 'partial'  — one half is in and the other is not
 * 'stale'    — the patch is not in and NO LONGER APPLIES. This is the state the
 *              guard test exists for: an approved patch that cannot be applied
 *              is a design that has to be redone at the worst possible moment.
 */
export async function patchStates(opts = {}) {
  const { steps } = await planGatedPatches(opts)
  const out = new Map()
  const map = {
    skipped: 'applied',
    deferred: 'deferred',
    applied: 'pending',
    completed: 'partial',
    failed: 'stale',
    // Only reachable when an EARLIER patch went stale: the rules patches are
    // written against each other's output, so nothing after a failure can be
    // judged. Reported honestly rather than as a second failure.
    'not-reached': 'unknown',
  }
  for (const step of steps) out.set(step.id, map[step.status] || 'unknown')
  return out
}

/** The undo handed over the moment anything goes wrong. */
export function undoCommand(files = TARGET_FILES) {
  return `git checkout -- ${files.join(' ')}`
}

export const patchById = (id) => GATED_PATCHES.find((p) => p.id === id)

export { abs as repoPath }
