// Shared feedback-loop plumbing for the user-simulation suite.
//
// Every persona test calls watch(page, persona) once. From then on any
// uncaught page exception or unexpected console error is recorded as a
// finding, and tests can add their own UX observations with note(). Findings
// from all workers append to report/findings.jsonl; the global teardown (and
// summarize.js) turn that into the human-readable feedback report.
//
// ── THE THREE DOORS ────────────────────────────────────────────────────────
//
//   signIn(page, { plan })  WHO is walking in. Declares a free, Pro or admin
//                           session before the page loads, so RequireAuth,
//                           canSaveProjects, useSubscription().isPro, the
//                           project cap and the export gate all accept it as
//                           they would a real account. Call it BEFORE go().
//                           Cannot exist in a production build — see the long
//                           note above the function, and
//                           tests/user-sim/fixtures/test-session.js.
//
//   go(page, url)           Navigate, and come back when the ROUTE is on
//                           screen rather than when its loading fallback is.
//
//   ready(page, what)       The wait go() is built on, for a page that is
//                           already navigating or has swapped route in place.
//
// Reach for a bare page.goto() and tests/unit/one-tap-stub.test.js fails the
// build; the one documented hole is goRaw(), which names its two callers.
import fs from 'node:fs'
import path from 'node:path'
import { expect } from '@playwright/test'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'
// THE ALLOWLIST IS AN ENVIRONMENT VARIABLE NOW, so there is no longer a literal
// in server source for this fixture to stay in step with.
//
// It used to read `ADMIN_EMAILS` out of api/_lib/plans.js, and the argument for
// doing so was real: the fixture and the live gate could not drift apart
// without this suite noticing. That coupling went when the owner's personal
// address came out of tracked source — it is set in Vercel now, and a public
// repo has nothing to read.
//
// So the fixture supplies its own address and CONFIGURES the allowlist with it,
// which keeps the same property by construction rather than by coincidence: the
// value this suite signs in as is, by definition, the value the gate allows.
// `adminEmails()` is still the one parser, so the trimming and lower-casing
// rules cannot diverge between the fixture and the server.
import { adminEmails } from '../../api/_lib/adminEmails.js'
import { serveLibrary } from '../../api/_lib/library/serve.js'
import { servePalettePreview } from '../../api/_lib/library/preview.js'
import { serveProAsset } from '../../api/_lib/library/proAssets.js'
import { PRO_PREVIEW_IDS } from '../../src/data/proPreviewIds.js'
import { LIBRARY_PALETTES } from '../../api/_lib/library/paletteLibrary.js'
import { resolveReportDir } from './report-dir.js'

// A RESERVED TEST DOMAIN, never the owner's real address. The whole point
// of moving the allowlist out of source was that a personal address stopped
// being published; reinstating it here would put it straight back into a
// public repo through the test suite.
//
// Setting the variable rather than only reading it is what keeps the fixture
// and the gate in agreement: any server code this suite exercises resolves the
// same allowlist the fixture signs in as. An already-set value wins, so a real
// environment is never overwritten.
const TEST_ADMIN_EMAIL = 'admin@uil4b.test'
if (!process.env.ADMIN_EMAILS) process.env.ADMIN_EMAILS = TEST_ADMIN_EMAIL
if (!adminEmails().includes(TEST_ADMIN_EMAIL)) {
  throw new Error(
    'ADMIN_EMAILS is set in this environment but does not include ' + TEST_ADMIN_EMAIL
    + ' — the admin fixture would sign in as an address the gate does not allow.'
  )
}

// Keyed on PLAYWRIGHT_PORT, the same way playwright.config.js keys its
// outputDir and JSON report, so one run's five evidence files share a
// directory and two concurrent runs never share one. See report-dir.js.
export const REPORT_DIR = path.join(process.cwd(), ...resolveReportDir().split('/'))
export const FINDINGS_FILE = path.join(REPORT_DIR, 'findings.jsonl')

// Network noise that is expected inside the sandboxed test runner (external
// hosts are blocked; the Vercel insights script only exists in production).
// Anything else that errors is a real finding.
const EXPECTED_NOISE = [
  /_vercel\/insights/,
  /fonts\.googleapis\.com/, /fonts\.gstatic\.com/,
  /googleapis\.com/, /firebaseinstallations/, /identitytoolkit/,
  // api.iconify.design used to be listed here. It is not any more, because the
  // catalogue is now served from tests/user-sim/fixtures/iconify/ for every
  // context (see iconify-stub.js) — so an Iconify error in the console is a
  // stub that stopped covering a page, and that must show up as a finding, for
  // the reason the One Tap note below gives.
  // `vite preview` serves dist/ as static files and runs no Vercel functions,
  // so EVERY /api/* request 404s here regardless of whether it is correct.
  // 22-feedback-and-focus.spec.js relies on that to exercise the failed-send
  // path — the property that matters is that the form never claims success on
  // a request that did not land, and this is the only way to test it without a
  // live backend.
  /\/api\/[a-z-]+/,
  /ERR_CONNECTION|ERR_NAME_NOT_RESOLVED|ERR_INTERNET_DISCONNECTED|ERR_TUNNEL/,
]

// Everything this used to special-case for Google One Tap — the [GSI_LOGGER]
// FedCM AbortError/NetworkError pairs, and the document-level "Error retrieving
// a token." / "Provider's accounts list is empty" noise — is gone, because One
// Tap no longer loads at all: base.js stubs accounts.google.com for every
// browser context in the suite. Leaving the suppression in place would mean a
// stub that quietly stopped covering a spec produced no visible symptom, which
// is the exact failure this file is meant to surface. If GSI_LOGGER errors ever
// come back, they are findings again — and the run fails outright in
// assertOneTapNeverLeft().
export function isExpectedNoise(text, url) {
  const hay = `${text} ${url || ''}`
  return EXPECTED_NOISE.some((re) => re.test(hay))
}

export function record(finding) {
  fs.mkdirSync(REPORT_DIR, { recursive: true })
  fs.appendFileSync(FINDINGS_FILE, JSON.stringify({ at: new Date().toISOString(), ...finding }) + '\n')
}

/**
 * Attach crash/console watchdogs to a page for one persona.
 * Returns { note } for recording soft UX observations mid-flow.
 */
export function watch(page, persona) {
  page.on('pageerror', (err) => {
    record({
      persona,
      severity: 'critical',
      kind: 'uncaught-exception',
      where: page.url(),
      message: String(err && err.message ? err.message : err).slice(0, 500),
    })
  })
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return
    const location = msg.location() || {}
    const url = location.url || ''
    const deliberateMotionAbort = persona === 'visitor whose motion chunk never arrives'
      && /ERR_FAILED/.test(msg.text())
      && /assets\/(?:gsap|ScrollTrigger)-/.test(url)
    if (deliberateMotionAbort) return
    // 66-icon-library-offline-fixture.spec.js answers every Iconify host with
    // the 429/403 measured on 2026-09-08 ON PURPOSE, to render the page's
    // failure state. Chromium logs each refused response (75 of them: 25 packs
    // by 3 hosts), and none is a finding about the app. Same shape as the
    // motion persona above: keyed on the persona AND the host, so a refusal
    // anywhere else still surfaces. The refusal also takes the site's own copy
    // of each pack list (a 404 on /iconify/collections/<pack>.json).
    const deliberateIconifyRefusal = persona === 'visitor whose icon catalogue is refused'
      && /api\.(?:iconify\.design|simplesvg\.com|unisvg\.com)|\/iconify\/collections\/[^/]+\.json/.test(url)
    if (deliberateIconifyRefusal) return
    // 153-preview-examples.spec.js aborts one preview example's chunk ON PURPOSE,
    // to see the dialog's "This example didn't load" stand in for it. Chromium
    // logs the aborted fetch; keyed on the persona AND the example chunk, so a
    // failed download anywhere else still surfaces.
    const deliberateExampleAbort = persona === 'visitor whose preview example never arrives'
      && /ERR_FAILED/.test(msg.text())
      && /assets\/(?:Sundial|SlackWater|OrraWorkroom)-/.test(url)
    if (deliberateExampleAbort) return
    // 192-roadmap-voting.spec.js reads vote counts from Firestore, which this
    // runner cannot reach, so the roadmap shows its counts-failed state. The SDK
    // logs the unreachable backend once per page; keyed on the persona and the
    // SDK's own message, so a different failure still surfaces.
    const roadmapCountsUnreachable = persona === 'signed-out visitor looking at the roadmap'
      && /Could not reach Cloud Firestore backend/.test(msg.text())
    if (roadmapCountsUnreachable) return
    // 192-font-catalogue-static.spec.js aborts /data/font-catalogue.json (and
    // /api/fonts) ON PURPOSE, to see the saved copy or the banner stand in for
    // them. Chromium logs the aborted fetch; keyed on the persona AND the file,
    // so a failed catalogue download in any other spec still surfaces.
    const deliberateCatalogueAbort = /^(?:returning|first-time) visitor behind a blocker$/.test(persona)
      && /ERR_FAILED/.test(msg.text())
      && /\/data\/font-catalogue\.json/.test(url)
    if (deliberateCatalogueAbort) return
    if (isExpectedNoise(msg.text(), url)) return
    const source = url
      ? ` (${url}${location.lineNumber != null ? `:${location.lineNumber}:${location.columnNumber || 0}` : ''})`
      : ''
    record({
      persona,
      severity: 'error',
      kind: 'console-error',
      where: page.url(),
      message: `${msg.text().slice(0, 300)}${source}`,
    })
  })
  return {
    note(severity, message, where) {
      record({ persona, severity, kind: 'ux-observation', where: where || page.url(), message })
    },
  }
}

/* ── BEING SIGNED IN ────────────────────────────────────────────────────────
 *
 * The third door in this file, beside `go()` and `ready()`, and the one that
 * decides WHO is walking through them.
 *
 * WHAT IT IS FOR
 * Until this existed the suite could only walk the product as a stranger.
 * 20-billing-banner.spec.js said so in its own header and hand-wrote a copy of
 * BillingBanner's markup instead of rendering it; `multi-breakpoint-ux-audit`
 * and `audit-coverage-not-run` in src/data/pipeline.js both record whole
 * categories as unaudited "because they are unreachable from a signed-out
 * session"; and #388 shipped the plans overhaul admitting the `isPro` branches
 * were verified by READING them rather than rendering them. Half the product
 * could not be looked at.
 *
 * WHAT IT IS NOT
 * It is not a login and it does not click anything. It DECLARES a session
 * before the page loads, and the app's own Firebase — doubled for the test
 * build only, see tests/user-sim/fixtures/test-session.js — answers with it.
 * The session is therefore real to every consumer: `RequireAuth` admits it,
 * `useSessionHint` records it, `canSaveProjects` is true, the project cap
 * counts against it, `useSubscription().isPro` follows the plan, the export
 * gate opens or does not, and `auth.currentUser` carries it for the hooks that
 * read roles off a token. Nothing in src/ is aware any of this is happening,
 * and src/contexts/AuthContext.jsx — which is approval-gated — is untouched.
 *
 * IT CANNOT EXIST IN A PRODUCTION BUILD. The doubles are wired in by a Vite
 * plugin that is only constructed under `--mode test`; a production build does
 * not carry a disabled copy of it. tests/unit/test-session-not-in-production.test.js
 * runs a real production build and greps every emitted file to prove it.
 *
 * NO FIREBASE HOST IS CONTACTED. The doubles answer from memory rather than
 * intercepting requests, so this is stronger than the One Tap stub's promise:
 * there is no request to escape. Assert it with `firebaseRequests()` below —
 * and give that assertion a positive control, because "nothing escaped" is
 * trivially true of a page that never rendered.
 *
 * ORDER MATTERS: call it BEFORE the first navigation. It installs an init
 * script, which runs before the app's own module scripts on every subsequent
 * page load; a page that has already booted signed out stays signed out.
 */

/* THE BLURRED STAND-IN FOR A LOCKED PALETTE IS THE REAL RENDERER'S OUTPUT.
 *
 * A locked Discover card draws GET /api/ai?palettePreview=<id>, which `vite preview` does not
 * serve (it answers the app shell, so the card would fall back to its text line). This route runs
 * api/_lib/library/preview.js itself over the same library rows the deployed function uses, so a
 * spec sees the real PNG, its headers, and the 404 for an unknown id. signIn() installs it; a spec
 * that walks the page as a visitor (no signIn) calls it itself. Install it before the first
 * navigation; a route a spec adds afterwards for the same URL takes precedence over this one. */
export async function routePalettePreview(page) {
  await page.route(/\/api\/ai\?palettePreview=/, async (route) => {
    const url = new URL(route.request().url())
    const reply = { status: 200, headers: {}, body: null }
    const res = {
      setHeader: (name, value) => { reply.headers[name] = value },
      status: (code) => { reply.status = code; return res },
      json: (body) => { reply.body = body; return res },
      end: (body) => { reply.body = body; return res },
    }
    servePalettePreview({ query: { palettePreview: url.searchParams.get('palettePreview') } }, res, LIBRARY_PALETTES)
    const isPng = Buffer.isBuffer(reply.body)
    await route.fulfill({
      status: reply.status,
      headers: reply.headers,
      contentType: isPng ? 'image/png' : 'application/json',
      body: isPng ? reply.body : JSON.stringify(reply.body),
    })
  })
}

/** The Pro preview data as the build writes it ({ id: base64 | html }), read from public/previews/prompts. */
const PREVIEW_DIR = new URL('../../public/previews/prompts/', import.meta.url)
const PRO_PREVIEW_FILES = { poster: (id) => `poster/${id}.webp`, anim: (id) => `anim/${id}.webp`, page: (id) => `${id}.html` }
function proPreviewData(kind) {
  const out = {}
  for (const id of PRO_PREVIEW_IDS) {
    const file = new URL(PRO_PREVIEW_FILES[kind](id), PREVIEW_DIR)
    if (!fs.existsSync(file)) continue
    out[id] = kind === 'page' ? fs.readFileSync(file, 'utf8') : fs.readFileSync(file).toString('base64')
  }
  return out
}

/** Every host the Firebase SDK would talk to. Exported so a spec can assert on it. */
export const FIREBASE_HOSTS = [
  'identitytoolkit.googleapis.com',
  'securetoken.googleapis.com',
  'firestore.googleapis.com',
  'firebaseinstallations.googleapis.com',
  'firebaseremoteconfig.googleapis.com',
  'firebasestorage.googleapis.com',
  'www.googleapis.com',
  'apis.google.com',
  'accounts.google.com',
]

/**
 * Start recording every request this page makes to a Firebase host.
 * Returns a live array of URLs — read it after the flow, not during.
 */
export function firebaseRequests(page) {
  const seen = []
  page.on('request', (req) => {
    let host
    try { host = new URL(req.url()).hostname } catch { return }
    if (FIREBASE_HOSTS.includes(host)) seen.push(req.url())
  })
  return seen
}

/** A saved project shaped the way ProjectContext.saveProject writes them. */
function seedProject(i, design) {
  const at = new Date(Date.UTC(2026, 8, 1 + i, 9)).toISOString()
  return {
    id: `seed-${i + 1}`,
    name: `Seeded Project ${i + 1}`,
    design: JSON.parse(JSON.stringify(design)),
    createdAt: at,
    updatedAt: at,
  }
}

/**
 * Sign this page in, as a free or a Pro account.
 *
 *   await signIn(page, { plan: 'pro' })
 *   await go(page, '/projects')
 *
 * OPTIONS
 *   plan       'free' (default) or 'pro'. Pro is granted the way the product
 *              grants it — a `subscription` document on `users/{uid}` that
 *              SubscriptionContext reads over a snapshot — NOT by setting a
 *              flag. So `planForSubscription()` is the code being exercised,
 *              and a change to it changes what these tests see.
 *   admin      true to use the admin address from api/_lib/plans.js.
 *              Separate from `plan` on purpose: admin implies Pro through a
 *              DIFFERENT branch (the email allowlist), and conflating the two
 *              would make an admin-only failure look like a Pro failure.
 *   projects   a count, or an array of project records. Written to the same
 *              localStorage key ProjectContext saves to, under the account's
 *              own email key, so the cap counts them.
 *   returning  default true: seed the first-paint session hint the way
 *              useSessionHint() would have written it on a previous load.
 *              Pass false to get a genuinely cold first visit — which is what
 *              a test of the `/` routing decision has to use, or it proves
 *              nothing but its own seed.
 *   onboarded  default true. An account that still owes onboarding is sent to
 *              /onboarding by onboardingDestination(), not to the User Home,
 *              so a signed-in fixture that skipped this would be measuring the
 *              survey. Written BOTH ways it can be true — the `vs-onboarded`
 *              local flag and `onboarding.completedAt` on the account document
 *              — because those are the two the app reconciles, and a fixture
 *              that set only one would be a state no real account is in.
 *              `false` is an account that opened onboarding and has not
 *              finished it: its document carries an open `onboarding` record
 *              with no completedAt. An account with no record at all owes
 *              nothing; seed that through `docs`.
 *   lateSignIn start the page signed out and complete the sign-in from the
 *              spec with `window.__UIL4B_TEST_AUTH__.signInNow()`, without a
 *              reload. The account's document arrives a moment after the user
 *              does, as it does for a real sign-in made inside the page.
 *   authDelay  ms to hold the FIRST auth answer back (default 0, a macrotask).
 *              The page paints with AuthContext still at (loading: true), which
 *              reads as signed out, so a signed-in session can be looked at in
 *              the window before it is known to be signed in.
 *   deny       path substrings this session's Firestore must REFUSE, e.g.
 *              ['sync/projects']. Every read, write and listener whose path
 *              contains one answers with a FirebaseError('permission-denied')
 *              instead of data. Pass { path, code, ops } to choose the code, or
 *              to refuse only some operations — ops: ['get'] denies the read
 *              and lets the write through, which is how a test of the PULL's
 *              error reporting is kept separable from the push's.
 *
 *              This is the one thing the in-memory double could not otherwise
 *              express: a write through it always succeeds, so "what does a
 *              user see when sync fails" was unreachable from a browser test —
 *              and that is the whole of `project-sync-single-document`.
 *              Nothing is denied unless a spec asks, so no existing test moves.
 *   slowReads  [{ path, ms }] — every getDoc whose path contains `path` answers
 *              `ms` late, with the real data. For "what does the app decide
 *              before the account has answered".
 *              { path, hold: true } instead keeps every onSnapshot on `path`
 *              silent until window.__UIL4B_TEST_HOLD__.release() is called,
 *              for as long as a spec needs to look at the plan-still-loading
 *              state.
 *   holdWrites path substrings whose setDoc never settles (the offline state: the
 *              SDK queues the write and neither resolves nor rejects) until the
 *              page calls window.__UIL4B_TEST_HOLD__.releaseWrites(), which lets
 *              every held write land and resolve. Every setDoc attempt, held or
 *              not, is logged in window.__UIL4B_TEST_WRITES__ (paths, in order),
 *              so a spec can tell a retry that reuses a document id from one
 *              that makes a second.
 *   slowWrites [{ path, ms }] — every setDoc whose path contains `path` lands in
 *              the store at once but answers `ms` late, so a spec can change the
 *              account (window.__UIL4B_TEST_AUTH__.switchTo) while a save waits.
 *   provider   the sign-in provider id on the account: 'password' (default) or
 *              'google.com'. A 'google.com' account has no password, which is
 *              what makes Settings treat it as Google-only.
 *   projectTombstones  deletes this account already made, keyed by project id
 *              -> ISO timestamp, seeded into the same localStorage key
 *              ProjectContext writes them to.
 *   creationTime  when the account was made, as a millisecond timestamp or
 *              anything `new Date()` takes. Default: a day ago, so the account
 *              is not new. Pass `Date.now() - 2 * 60_000` for an account made two
 *              minutes ago, which the workspace greets as "Welcome, <name>."
 *              rather than "Welcome back, <name>.".
 *   noName     true leaves the profile without a name, so the workspace greets
 *              with "Welcome back." and offers "Add your name". Default false.
 *   subscription / docs / claims / email / uid / displayName — direct overrides
 *              for anything the four above do not cover. `docs` is merged over
 *              the seeded Firestore documents, keyed by path.
 *
 * Returns the resolved account, so a spec can assert against the same email the
 * app is using rather than repeating a literal.
 */
export async function signIn(page, opts = {}) {
  const {
    plan = 'free',
    admin = false,
    projects = 0,
    returning = true,
    onboarded = true,
    subscription,
    docs = {},
    claims = {},
    deny = [],
    slowReads = [],
    holdWrites = [],
    slowWrites = [],
    authFail = null,
    provider = 'password',
    projectTombstones = null,
    displayName,
    noName = false,
    emailVerified = true,
    lateSignIn = false,
    authDelay = 0,
    creationTime,
  } = opts

  const email = (opts.email || (admin ? TEST_ADMIN_EMAIL : `${plan}.user@uil4b.test`)).toLowerCase()
  const uid = opts.uid || `test-uid-${admin ? 'admin' : plan}`
  const name = noName ? '' : displayName || (admin ? 'Founder' : plan === 'pro' ? 'Pia Pro' : 'Freya Free')

  // The entitlement, expressed as the document Stripe's webhook would have
  // written. `planForSubscription` in SubscriptionContext is what turns it into
  // Pro; nothing here decides.
  const sub = subscription !== undefined ? subscription : (plan === 'pro' ? {
    status: 'active',
    interval: 'monthly',
    currentPeriodEnd: Date.now() + 30 * 86_400_000,
    cancelAtPeriodEnd: false,
  } : null)

  const list = Array.isArray(projects)
    ? projects
    : Array.from({ length: projects }, (_, i) => seedProject(i, DEFAULT_DESIGN))

  const session = {
    uid,
    email,
    displayName: name,
    photoURL: '',
    provider,
    emailVerified,
    lateSignIn,
    authDelay,
    // Firebase reports creationTime as a UTC string; undefined leaves the double's own default.
    creationTime: creationTime === undefined ? undefined : new Date(creationTime).toUTCString(),
    claims,
    deny,
    slowReads,
    holdWrites,
    slowWrites,
    authFail,
    docs: {
      [`users/${uid}`]: {
        displayName: name,
        email,
        photoURL: '',
        location: '',
        website: '',
        bio: '',
        company: '',
        flair: '',
        ...(sub ? { subscription: sub } : {}),
        onboarding: onboarded
          ? { completedAt: Date.now() - 7 * 86_400_000 }
          : { openedAt: Date.now() - 86_400_000 },
      },
      ...docs,
    },
  }

  /* THE PRO LIBRARIES ARE ANSWERED BY THE REAL ENDPOINT CODE.
   *
   * A Pro account's Palette, Gradient and Prompt libraries come from
   * GET /api/ai?library=<kind>, which `vite preview` does not serve. Rather than
   * hand back a canned list, the route runs api/_lib/library/serve.js itself with
   * the session's own user document standing in for Firestore, so a Pro session
   * gets the full library, a Free one gets the endpoint's 403, and the plan is
   * decided by the same planForUser the deployed function uses. */
  await page.route(/\/api\/ai\?library=/, async (route) => {
    const url = new URL(route.request().url())
    const reply = { status: 200, headers: {}, body: null }
    const res = {
      setHeader: (name, value) => { reply.headers[name] = value },
      status: (code) => { reply.status = code; return res },
      json: (body) => { reply.body = body; return res },
    }
    await serveLibrary(
      { headers: route.request().headers(), query: { library: url.searchParams.get('library') } },
      res,
      {
        verifyIdToken: async () => ({ uid: session.uid, email: session.email, email_verified: session.emailVerified }),
        readUser: async () => session.docs[`users/${session.uid}`],
      },
    )
    await route.fulfill({ status: reply.status, headers: reply.headers, contentType: 'application/json', body: JSON.stringify(reply.body) })
  })

  /* A LOCKED PROMPT'S PREVIEW IS ANSWERED BY THE REAL ENDPOINT CODE TOO.
   *
   * GET /api/ai?proAsset=<kind>&id=<id> runs api/_lib/library/proAssets.js with
   * the session's user document, so a Pro session gets the bytes and a Free one
   * the 403. The preview data is read from the files a build would package. */
  await page.route(/\/api\/ai\?proAsset=/, async (route) => {
    const url = new URL(route.request().url())
    const reply = { status: 200, headers: {}, body: null }
    const res = {
      setHeader: (name, value) => { reply.headers[name] = value },
      status: (code) => { reply.status = code; return res },
      json: (body) => { reply.body = body; return res },
      end: (body) => { reply.body = body; return res },
    }
    await serveProAsset(
      { headers: route.request().headers(), query: { proAsset: url.searchParams.get('proAsset'), id: url.searchParams.get('id') } },
      res,
      {
        verifyIdToken: async () => ({ uid: session.uid, email: session.email, email_verified: session.emailVerified }),
        readUser: async () => session.docs[`users/${session.uid}`],
        loadPreviews: async (kind) => proPreviewData(kind),
      },
    )
    const bytes = Buffer.isBuffer(reply.body)
    await route.fulfill({
      status: reply.status,
      headers: reply.headers,
      contentType: bytes ? reply.headers['Content-Type'] : 'application/json',
      body: bytes ? reply.body : JSON.stringify(reply.body),
    })
  })

  await routePalettePreview(page)

  /* THE DECLARATION IS RE-READ ON EVERY LOAD; THE STORAGE IS SEEDED ONCE.
   *
   * Both halves matter, and getting the second one wrong cost a wrong test
   * result while this was being built. `addInitScript` runs before every
   * document, which is right for the session — a stored Firebase session
   * survives a reload the same way — and WRONG for localStorage: re-seeding on
   * every load overwrites whatever the app itself wrote in between. The first
   * version of this cleared `vs-session` on the second navigation, so a test of
   * "did useSessionHint() record the session?" was answered by the fixture
   * rather than by the app, and reported a flash that had not happened.
   *
   * So the seed is prior state, written once per tab, and everything after that
   * belongs to the app. */
  await page.addInitScript(({ session: s, storage }) => {
    window.__UIL4B_TEST_SESSION__ = s
    try {
      if (sessionStorage.getItem('__uil4b_test_seeded') === '1') return
      sessionStorage.setItem('__uil4b_test_seeded', '1')
      for (const [key, value] of Object.entries(storage)) {
        if (value !== null) localStorage.setItem(key, value)
      }
    } catch { /* a blocked store is the app's problem to survive, not ours */ }
  }, {
    session,
    storage: {
      'vs-projects': JSON.stringify(list.length ? { [email]: list } : {}),
      // Written the way useSessionHint() writes it. `returning: false` writes
      // NOTHING rather than removing the key — a fresh browser context has no
      // hint to begin with, and removing one is how the bug above happened.
      'vs-session': returning ? '1' : null,
      'vs-onboarded': onboarded ? '1' : null,
      // Deletes this account already made. Its own key, because every reader of
      // vs-projects counts that array's length — the save cap included — and a
      // soft-deleted record inside it would refuse a save for a project the
      // user had thrown away.
      'vs-project-tombstones': projectTombstones
        ? JSON.stringify({ [email]: projectTombstones })
        : null,
    },
  })

  return { email, uid, displayName: name, plan: admin ? 'pro' : plan, projects: list }
}

/**
 * Navigate WITHOUT waiting for the route to arrive.
 *
 * This is the ONE documented hole in the door below, and it has exactly two
 * callers, both of which exist to read the page in a moment that `go()` is
 * defined to wait past:
 *
 *   47-lazy-route-readiness.spec.js — reads a route while its chunk is still
 *     in flight, to state the old contract's vacuity as two numbers from one
 *     instant (body 421 passes, the route's own 0 does not).
 *   04-premium-home.spec.js — reads `#boot-shell`, the static markup
 *     `scripts/prerender.mjs` writes into the shell, BEFORE React replaces it.
 *     It needs `waitUntil: 'commit'` rather than the default: module scripts
 *     run before DOMContentLoaded fires, so by 'domcontentloaded' the shell it
 *     is asserting on can already be gone. That is why `opts` exists here — the
 *     alternative was leaving a bare `page.goto()` in the suite, which is the
 *     thing the unit guard is for.
 *
 * Not waiting for the full 'load' event is separate and applies to all of them:
 * the blocked external hosts (fonts, Firebase, iconify) can hold 'load', and
 * 'networkidle' never settles at all inside the sandboxed runner.
 */
export function goRaw(page, url, opts) {
  return page.goto(url, { waitUntil: 'domcontentloaded', ...opts })
}

/**
 * Navigate, and come back when the ROUTE is on screen rather than when its
 * loading fallback is.
 *
 * This used to be `goRaw` above, and closing the gap here rather than at the
 * call sites is deliberate — see the long note below. Nineteen routes are
 * `lazy()`, the fallback keeps the nav, the footer and a visible `main` on
 * screen, and every readiness check the suite owned was satisfied by it. A
 * spec that navigated and then measured did not time out on a slow chunk: it
 * measured the chrome and reported a confident number about a page that was
 * not there. Fixing that per-spec left the next spec exposed, and expressed
 * the failure as a false claim about the app rather than as a wait that ran
 * out.
 *
 * Navigations followed only by `expect(locator)` did not strictly need this —
 * those auto-wait on the thing itself — but they are not harmed by it, and
 * one door is worth more here than a rule about which door to use when.
 */
export async function go(page, url) {
  const res = await goRaw(page, url)
  await ready(page, url)
  return res
}

/**
 * Wait until the page knows who is signed in.
 *
 * Auth answers after the first paint, in the app and in the test double alike, so a
 * route can be on screen while its account is still being read. A button that needs an
 * account treats a press in that gap as signed out and opens the sign-up dialog. Call
 * this after `go()` and before pressing one. The header's account button is drawn only
 * once there is a user; `pro` also waits for the plan, which arrives after the user.
 *
 * To see which tests need it, give `authDelay` in signIn() a default of 2500.
 */
export async function accountReady(page, { pro = false } = {}) {
  const button = page.locator('.pnav-avatar-btn')
  await expect(button, 'the page never learned who is signed in').toBeAttached({ timeout: 15000 })
  if (pro) await expect(button, 'the page never learned the account is Pro').toHaveClass(/is-pro/, { timeout: 15000 })
}

/** The homepage sections that load after the first screen, by id. */
export const HOME_LAZY_SECTIONS = ['bookmarks', 'try', 'exports', 'examples', 'plans']

/**
 * Wait until every homepage section below the first screen has arrived.
 *
 * Each of those sections mounts when its stand-in is within 600px of the
 * viewport, or all of them together on a hash, a click, or the first scroll,
 * wheel, touchstart, keydown or pointerdown. Until a section arrives its id sits
 * on an empty stand-in of about its final height, and a test that measures or
 * scrolls before then reads the stand-in. A wheel nudge opens every section at
 * once instead of waiting for the viewport to come near them. The page attaches
 * that listener after the route commits, so the wheel is sent on every poll until
 * no stand-in is left; then each section is waited for by its own heading, which
 * only the real section renders.
 */
/** Scrolls the homepage's bookmarks to a point of their held scroll: 0 as they come to rest with the names
 *  out, 1 as they are let go with the tools listed. Where the window is too short to hold them, a point
 *  past the half puts the heading under the top bar, which runs the names in there. */
export const bookmarksAt = (page, point) => page.evaluate((p) => {
  const box = document.querySelector(':is(.bm-pin, .phb-pin, .mv-pin)')
  const track = box.parentElement
  const room = track.offsetHeight - box.offsetHeight
  const by = room > 1
    ? track.getBoundingClientRect().top - parseFloat(getComputedStyle(box).top) + room * p
    : document.querySelector('#bm-h').getBoundingClientRect().bottom - (p > 0.5 ? 60 : 141)
  window.scrollBy({ top: by, behavior: 'instant' })
}, point)

/** Bring the homepage's tools up, as a visitor who has scrolled to them. */
export async function toTry(page) {
  await homeSectionsLoaded(page)
  await page.locator('#try').evaluate((el) => el.scrollIntoView({ block: 'start', behavior: 'instant' }))
  await expect(page.locator('#ht-n-0')).toBeInViewport()
}

/**
 * Open the homepage's tool `i` by its name, and wait until it stands still. Returns the tool.
 *
 * The scroll plays the move, so the tool slides in as the page glides to it. A click made on the way finds
 * its target moving, and Playwright then scrolls the page itself to reach it. The page follows that scroll
 * and closes the tool, and the click never lands. The tool takes focus once it is the one on show.
 */
export async function openTryTool(page, i) {
  await toTry(page)
  await page.locator(`#ht-n-${i}`).click()
  const tool = page.locator(`#ht-s-${i}`)
  await expect(page.locator(`#ht-n-${i}`)).toHaveAttribute('aria-current', 'true')
  await expect(tool).toBeFocused()
  // In a narrow or short window the tools are a plain list: focus comes at once and the page glides there after.
  await expect(tool).toBeInViewport()
  await expect(tool).toHaveCSS('transform', 'none')
  return tool
}

export async function homeSectionsLoaded(page) {
  await expect.poll(async () => {
    // A key is intent to the page (useBelowFoldReady) but scrolls nothing. A wheel would
    // also start the smooth scroll, which keeps writing its own position for a second and
    // undoes any scroll a spec aims next (spec 148).
    await page.keyboard.press('Shift')
    return page.locator('[data-deferred-hold]').count()
  }, { message: 'the below-fold sections never mounted', timeout: 20000, intervals: [500] }).toBe(0)
  for (const id of HOME_LAZY_SECTIONS) {
    await expect(page.locator(`#${id} h2, #${id}-h`).first(), `the ${id} section never loaded`).toBeAttached({ timeout: 20000 })
  }
}

/**
 * Navigate, but keep the app's entry script (`/assets/index-*.js`, the one that
 * calls `createRoot`) from running until `untilPainted()` says the prerendered
 * shell has been painted AND OBSERVED — then release it and wait for the route
 * to arrive, exactly as `go()` does.
 *
 * WHY THIS EXISTS (a flake, root-caused 2026-10-29)
 * `main.jsx` mounts with `createRoot`, so React throws the shell's DOM away and
 * builds its own. A `largest-contentful-paint` entry's `element` is resolved when
 * it is READ, not when the browser painted: once the node it points at has left
 * the document it reads `null`. A PerformanceObserver callback is a low-priority
 * task, and on a slow runner (or a CPU-throttled browser) it ran after the swap:
 * the shell's headline was recorded at 988ms and delivered at 5111ms, by which
 * time its node was gone, so a spec that names the LCP element saw "(none)" for a
 * paint that was in fact the headline. Measured on the 65 spec: 2 of 12 runs at 12x CPU
 * throttling, 0 of 30 unthrottled; the same signature as the CI failures.
 *
 * Holding the script makes the order deterministic instead of lucky: the entry is
 * recorded while the shell is still the page, and everything after hydration
 * (later, larger candidates — the thing those specs exist to catch) is observed
 * live and unchanged. Nothing about the page is altered; its script just starts a
 * little later, as it would on a slow connection.
 *
 * `untilPainted` is awaited with the app held, so it must not need the app:
 * poll something an init-script PerformanceObserver wrote. It is released even
 * if `untilPainted` throws, and when the page closes.
 */
export async function goHoldingApp(page, url, untilPainted) {
  let release
  const gate = new Promise((resolve) => { release = resolve })
  page.once('close', release)
  let held = false
  await page.route(/\/assets\/index-[^/]+\.js(\?.*)?$/, async (route) => {
    held = true
    await gate
    await route.continue().catch(() => { /* the page closed while the script was held */ })
  })
  // 'commit', not 'domcontentloaded': a module script blocks DOMContentLoaded,
  // and this one is held, so goto would wait for the very thing it is holding.
  const res = await goRaw(page, url, { waitUntil: 'commit' })
  try {
    await untilPainted()
    // If the entry bundle is renamed, nothing is held and the old race is back
    // silently; say so instead of passing on luck.
    if (!held) throw new Error('goHoldingApp: the entry bundle /assets/index-*.js was never requested, so nothing was held')
  } finally {
    release()
  }
  await ready(page, url)
  return res
}

/* ── Waiting for a LAZY ROUTE to have actually ARRIVED ───────────────────────
 *
 * WHY THIS EXISTS
 * Nineteen of this app's routes are `lazy()`, and App.jsx answers a pending
 * chunk with `<div className="page-loading">` rendered INSIDE `<main id="main">`
 * — so while the chunk is in flight the page still has the pill nav, the
 * footer, a visible `main`, and a non-empty `#root`. `src/pages/CreateTool.jsx`
 * does the same one level down for every live Create tool.
 *
 * Every readiness check this suite owned was satisfied by that state.
 * 43-state-token-contrast used `main, .landing, #root > *`, and all three parts
 * match the fallback. `expectRendered()` used `document.body.innerText > 40`,
 * and the fallback measures 421 characters of chrome. So a spec that navigates
 * and then MEASURES does not time out when a chunk is slow — it measures the
 * chrome and reports a confident number about a page that is not on screen.
 * That is how 43-state-token-contrast failed CI and blamed the branch under
 * test: throttled to 16x CPU, /privacy and /sitemap each counted ZERO
 * state-coloured nodes and the light total fell from 52 to 13.
 *
 * MEASURED, on this build, at `domcontentloaded` and again once settled
 * (every route the suite walks; `body` / `main` are innerText lengths):
 *
 *     route                fallback up          arrived
 *     /privacy             body 421  main 0     body 6537  main 6114
 *     /sitemap             body 421  main 0     body 4124  main 3702
 *     /plans               body 405  main 0     body 2779  main 2372
 *     /create/palette      body 412  main 0     body  737  main  323
 *
 * `main` is EMPTY in the fallback state on every one of them, and `body` never
 * is. That is the whole finding: the check was reading the shared chrome.
 *
 * WHY "the fallback is gone" IS NOT ENOUGH BY ITSELF
 * `waitFor({ state: 'detached' })` on `.page-loading` is satisfied by an
 * element that has not been ATTACHED yet — the entire pre-hydration window, in
 * which `#root` still holds only what `scripts/prerender.mjs` wrote (it clones
 * index.html's shell and rewrites the head; it does not render React). A wait
 * that accepts "not yet" as "already finished" is the same can't-fail shape one
 * level down.
 *
 * AND "#root HAS A CHILD" IS NOT ENOUGH EITHER, which is the half #391 found.
 * What prerender clones is not an empty div: index.html ships
 * `<div id="root"><div class="boot-shell" id="boot-shell">` — a skeleton nav,
 * a skeleton hero and a `role="status"` reading "Loading UI L4B" — into all 33
 * route shells. So in the pre-hydration window `root.firstElementChild` is
 * TRUE, of markup the server wrote. See BOOT_SHELL_HINT below.
 *
 * So all three are required, and required TOGETHER: React has committed
 * something into `#root`, the boot shell it replaces is gone, AND no fallback
 * is on screen — in the same frame.
 *
 * Held for several FRAMES, not milliseconds, for the reason the scroll helpers
 * below give at length — and because the nested case (`/create/*`, where the
 * static CreateTool shell mounts first and its inner Suspense raises a second
 * fallback in the same commit) needs the conditions to be true at the same
 * instant rather than at instants a test happened to sample.
 */

// Consecutive animation frames on which the route must be mounted, past the
// boot shell AND free of a Suspense fallback. `waitForFunction` polls on rAF,
// so this is literally a frame count.
const READY_FRAMES = 3

// A backstop, and only a backstop: it exists so a chunk that never arrives
// fails with the diagnostic in `ready()` instead of hanging to the test's own
// timeout. It never decides when a route is ready.
const READY_BACKSTOP_MS = 20000

/**
 * What the page is currently showing, as numbers rather than as a verdict.
 *
 * `own` is the route's OWN content — `main` plus any open modal — with the
 * shared chrome excluded, which is the measurement `expectRendered` used to get
 * wrong. /login is a full-screen page, so its own content (the h1, the form and
 * the wall of exports) lives in `main` like any other route. The modal half
 * stays because the sign-in dialog still opens over other pages, outside the
 * shell: a route that raises one has its content in a `[role="dialog"]` while
 * its `main` holds only the page behind it.
 *
 * `crashed` is App.jsx's ErrorBoundary card. It is reported because a crashed
 * route LOOKS rendered by every other measure here — the fallback is gone and
 * `main` holds "Something went wrong / Reloading usually fixes it", which is
 * comfortably over any content threshold. Nothing under tests/ referenced
 * `.error-boundary` before this, so no spec in the suite could tell a crashed
 * route from a working one. `watch()` does record the `ErrorBoundary caught:`
 * console error as a finding, but findings are a printed report and the global
 * teardown gates on One Tap only — so nothing failed.
 */
export function renderState(page) {
  return page.evaluate(() => {
    const root = document.getElementById('root')
    // `.landing` was a third branch here until src/pages/Landing.jsx was
    // deleted (`landing-page-orphaned`). That page was the only thing in the
    // app that ever rendered `class="landing"`, so the branch now matches
    // nothing on any route and is dropped rather than left to read as a
    // surface this helper still supports.
    const main = document.querySelector('#main, main')
    const parts = []
    if (main) parts.push(main.innerText || '')
    for (const d of document.querySelectorAll('[role="dialog"], [aria-modal="true"]')) {
      if (d.offsetParent || getComputedStyle(d).position === 'fixed') parts.push(d.innerText || '')
    }
    return {
      mounted: !!(root && root.firstElementChild),
      // `booting` is the STATIC BOOT SHELL, and it is reported for the same
      // reason `crashed` is: it looks mounted by every other measure here.
      // index.html ships `<div id="root"><div class="boot-shell" id="boot-shell">`
      // and scripts/prerender.mjs clones that into all 33 route shells, so
      // `root.firstElementChild` is satisfied by markup the SERVER wrote, before
      // React has run a single line. `.page-loading` is absent in that state too
      // — App.jsx has never rendered, so there is no Suspense fallback to find.
      booting: !!document.getElementById('boot-shell'),
      loading: !!document.querySelector('.page-loading'),
      // `dataLoading` is a state a TOOL renders instead of its workbench, one
      // level below App.jsx's route fallback. The three typography tools share
      // `<FontCatalogLoading>`, and its own comment says a tool renders it
      // "INSTEAD of its workbench, so nothing half-built ever flashes on
      // screen" — which is exactly what makes it invisible to a check that only
      // knows about `.page-loading`.
      //
      // The DIRECT-CHILD `.fg-loader` is load-bearing. FontMatcher renders a
      // second `.typ-loading` for "No font catalogue is available right now",
      // which is a rendered ANSWER rather than a wait, and has no spinner. A
      // bare `.typ-loading` would make a readiness check wait 20s for a page
      // that had already finished.
      dataLoading: !!document.querySelector('.typ-loading > .fg-loader'),
      crashed: !!document.querySelector('.error-boundary'),
      body: ((document.body && document.body.innerText) || '').trim().length,
      own: parts.join(' ').trim().length,
    }
  })
}

/**
 * `renderState()` for a page that may replace its own document while it is read.
 *
 * App code can start a reload of its own accord (the one-shot recovery for a
 * page chunk that failed to download), and a read that is in flight when the new
 * document commits does not return a stale answer: it throws because the
 * old context was destroyed. That says nothing about the page, so it comes back
 * as `null` for "no reading this time" and the caller reads again. Any other
 * error is a real fault and is rethrown.
 */
export async function renderStateThroughReload(page) {
  try {
    return await renderState(page)
  } catch (err) {
    if (/Execution context was destroyed/.test(String(err && err.message))) return null
    throw err
  }
}

/**
 * Wait until the route on screen is the route, not its loading fallback.
 *
 * Call this after any navigation that is followed by a MEASUREMENT — a
 * `page.evaluate`, a `.count()`, a `.boundingBox()`. Navigations followed only
 * by `expect(locator)` do not need it: those auto-wait on the thing itself,
 * which is the same doctrine by another route.
 */
/**
 * If this page's context saw build assets 404, say so — that is a far more
 * likely explanation for a route that never arrived than anything in the route.
 *
 * The ledger is hung on the context by `watchBuildAssets` in base.js and read
 * through a well-known Symbol rather than an import, because base.js imports
 * this file and a real import would be a cycle. A context built before that
 * wrapper was installed simply has nothing there, so this stays silent.
 */
const ASSET_TROUBLE = Symbol.for('uil4b.buildAssetTrouble')

function buildAssetHint(page) {
  let bad
  try { bad = page.context()[ASSET_TROUBLE] || [] } catch { return '' }
  if (!bad.length) return ''
  const uniq = [...new Set(bad)]
  return `\n\n  ${bad.length} build asset request(s) NEVER ARRIVED in this browser context`
    + ` (${uniq.slice(0, 3).join(', ')}${uniq.length > 3 ? `, +${uniq.length - 3} more` : ''}).`
    + ' Files under /assets/ are content-hashed build outputs and cannot 404 or fail to be'
    + ' delivered in a healthy run. A 4xx means dist/ was REBUILT under the run; a net:: error'
    + ' means the machine could not deliver the file (ERR_NO_BUFFER_SPACE and'
    + ' ERR_INSUFFICIENT_RESOURCES are resource exhaustion, seen with several suites running at'
    + ' once). Read the route above as a casualty of that, not as a defect. The test and the'
    + ' whole run both fail on this. If another suite was running at the same time, check it'
    + ' had its own PLAYWRIGHT_PORT (the report directory follows the port) and its own checkout.'
}

/**
 * The state where `#root` HAS a child and React has still never run.
 *
 * index.html ships a static skeleton — `<div id="root"><div class="boot-shell"
 * id="boot-shell">` — and scripts/prerender.mjs clones it into every one of the
 * 33 route shells. So the two conditions this function used to wait for were
 * BOTH satisfied by markup the server wrote: `#root` has a child (the shell),
 * and there is no `.page-loading` (App.jsx has not rendered, so there is no
 * Suspense fallback to find yet). The pre-hydration window the long note above
 * says `waitFor({ state: 'detached' })` cannot see was therefore still open on
 * the OTHER half as well.
 *
 * #391 caught /create/semantic-color in exactly that state once under four
 * parallel workers — h1 not found, and the accessibility snapshot reading
 * `status: Loading UI L4B`, which is the boot shell's own live region. It worked
 * around it locally in 55-header-sweep.spec.js; this is the fix in the door.
 *
 * The shell going away is a POSITIVE fact about React rather than another
 * absence: `createRoot(...).render()` clears its container on the first commit,
 * so `#boot-shell` is gone exactly when React has committed something. That is
 * why this is checked alongside `root.firstElementChild` and not instead of it
 * — a commit that rendered nothing would empty `#root` and must not count.
 */
const BOOT_SHELL_HINT = '\n\n  The page is STILL SHOWING THE STATIC BOOT SHELL that index.html ships'
  + ' into every prerendered route shell, so React has NOT RUN AT ALL. This is not a slow route'
  + ' chunk and waiting longer will not help: the app never started. The usual cause is the ENTRY'
  + ' bundle (/assets/index-*.js) never arriving — check the build-asset line below, if there is one.'

/* ── The state a TOOL renders instead of its content ─────────────────────────
 *
 * The route arrives, the Suspense fallback goes, and the tool then renders its
 * OWN loading state while the data it needs is in flight. `ready()` knew about
 * `.page-loading` and nothing else, so it returned into that window and a spec
 * that measured read the skeleton.
 *
 * MEASURED on /create/font-gallery, on this build, at the instant `go()`
 * returned:
 *
 *     /api/fonts answered      ready at 188ms   .typ-loading 0   .fg-card 24
 *     /api/fonts held open     ready at 148ms   .typ-loading 1   .fg-card  0
 *                              settled at 2530ms (2000ms bound at the time) .fg-card 24
 *
 * Zero rows, from a gallery that was working perfectly. That is the third
 * mechanism in `suite-flake-class-unreproduced`, and it is a different one from
 * the two build-asset shapes: 51-typography-paywall failed on 2026-09-06 with
 * "the gallery rendered no rows at all / Expected: > 10 / Received: 0", in a run
 * with ZERO occurrences of ERR_NO_BUFFER_SPACE, on a PR whose diff touched no
 * font-related file, and it passed 8 of 8 in isolation.
 *
 * That settle time is the app's own bound, not a guess: `requestCatalogJson` in
 * src/utils/googleFonts.js now waits up to
 * FONT_CATALOG_SOURCE_TIMEOUT_MS (8000) for response headers, and `fetchFontCatalog` never rejects —
 * it always resolves to the 84-family bundled list. So this is a wait for a
 * state the app GUARANTEES terminates, not a widened timeout, and the 20s
 * backstop below is unchanged.
 *
 * WHY THE CATALOGUE IS NOT STUBBED, which is a decision and not an oversight.
 *
 *   1. There is no third-party round trip to remove. base.js stubs
 *      accounts.google.com because One Tap made a LIVE call on every signed-out
 *      page load — 461 in one measured run. The font catalogue is not that: with
 *      no VITE_GOOGLE_FONTS_API_KEY in the test build, googleFonts.js skips the
 *      Google branch entirely and the only request is /api/fonts, which `vite
 *      preview` answers locally with a 404. Measured above: one hit, settled in
 *      188ms. (The one exception is the static /data/font-catalogue.json, which
 *      `vite preview` would serve for real; base.js answers it with a 404 so
 *      these specs keep the catalogue they were written against.)
 *   2. The degraded catalogue is a SHIPPED product state with its own notice and
 *      retry, and 33-offline-state and 11-typography-tools exercise it on
 *      purpose. A stub would have to reproduce live/cache/fallback faithfully or
 *      those specs would start testing the stub.
 *   3. It would hide this defect rather than fix it. The fetch is not the fault;
 *      `ready()` returning into a state the tool renders instead of its content
 *      is. Stubbing covers one tool family and leaves every other data-loading
 *      surface exposed — the same "fixing it per-spec leaves the next spec
 *      exposed" that put `ready()` inside `go()` in the first place.
 *
 * If a future tool renders its own instead-of-content state, it belongs in the
 * selector here, next to this one.
 */
const DATA_LOADING_HINT = '\n\n  The route arrived and then the TOOL showed its own loading state:'
  + ' <FontCatalogLoading>, which the typography tools render INSTEAD of their workbench while'
  + ' the Google Fonts catalogue is in flight. A measurement taken here reads the skeleton — the'
  + ' gallery reports zero rows from a gallery that is working. fetchFontCatalog always resolves'
  + ' (bundled list after an 8000ms header bound per source), so a page still in this state after the'
  + ' backstop means the catalogue request itself is wedged, not merely slow.'

/**
 * Which of the three stalls this is, named rather than lumped together.
 *
 * "expected 421 to be greater than 40" sent a previous investigation at the
 * branch under test rather than at the wait, and cost a day. These three want
 * completely different next steps: a missing entry bundle, a route chunk that
 * never landed, and a tool whose data never arrived.
 */
function describeStall(s) {
  if (s && s.booting) return 'the app never replaced the static boot shell'
  if (s && s.dataLoading) return 'the tool never got past its own data-loading state'
  return 'the route never got past its lazy-loading fallback'
}

/**
 * Waits until no overlay still owns a history entry.
 *
 * Every overlay (the Export panel, the phone menu sheet, the palette, the
 * feedback and prompt dialogs) pushes one entry while it is open, and closing
 * it any way but the Back gesture gives that entry back with `history.back()`.
 * That call returns at once and the same-document traversal finishes later,
 * with the entry's `__overlays` stack empty once it has. A `page.reload()` or
 * `page.goto()` issued inside that gap is cancelled by the traversal and never
 * settles: `page.reload: Test timeout exceeded`, or `net::ERR_ABORTED; maybe
 * frame was detached?`. The closed panel being hidden does not say the
 * traversal is over, because the panel unmounts first and calls `back()` from
 * its cleanup. Call this after closing or handing over from an overlay, before
 * navigating away from the page.
 */
export async function overlaysSettled(page, what = 'the overlay') {
  await expect.poll(
    () => page.evaluate(() => (window.history.state?.__overlays || []).length),
    { message: `${what} has given back its history entry`, timeout: 10000 },
  ).toBe(0)
}

/**
 * Wait until a Pro viewer's library has arrived.
 *
 * Until the account answers, the Pro galleries (palettes, gradients, prompts)
 * show the free rows with a "Loading the … library" status block in place of
 * the upsell (ProLibraryStatus, `.lockt-status`). The first card is on screen
 * at that point, so "the first card is visible" says nothing about the full
 * set, its sections or its closing call to action. The status block is the
 * page's own signal that the full library has landed: it renders for every
 * waiting state and for a failed fetch, so a library that never arrives fails
 * here by name instead of being measured half-loaded.
 *
 * Call it after the first card is visible and before reading the list.
 */
export async function proLibraryArrived(page, what = 'the Pro library') {
  await expect(
    page.locator('.lockt-status'),
    `${what} never finished loading (the status block is still on screen)`,
  ).toHaveCount(0, { timeout: 15000 })
}

export async function ready(page, what) {
  const where = what || page.url()
  await page.evaluate(() => {
    window.__uilReadyFrames = 0
    // Counted so a readiness wait that examined NOTHING is visible in its own
    // failure message. A guard that reports no violations because it never
    // looked is the shape this suite keeps paying for.
    window.__uilReadyPolls = 0
  }).catch(() => { /* mid-navigation */ })
  try {
    await page.waitForFunction((frames) => {
      window.__uilReadyPolls = (window.__uilReadyPolls || 0) + 1
      const root = document.getElementById('root')
      // ONE presence and TWO absences, and all three in the same frame. The
      // presence is what stops the two absences being trivially true on a page
      // that has rendered nothing; the boot-shell absence is what stops the
      // presence being true of markup the server wrote. See the note above.
      // The route's own signal: App.jsx stamps <html data-route> with the
      // pathname of the route it has COMMITTED. React Router navigates in a
      // transition, so the address bar changes while the OLD page is still
      // painted — one frame locally, several on a slow CI runner, enough for
      // three "clear" frames of the page being left (CI run 35910539677:
      // /learn/colour-contrast measured as 0 characters, the new <main> having
      // committed its spinner just after this returned). Before React has run
      // there is no stamp, and the boot-shell check below covers that state.
      const stamped = document.documentElement.dataset.route
      const onRoute = !stamped || stamped === location.pathname
      const clear = onRoute && !!(root && root.firstElementChild)
        && !document.getElementById('boot-shell')
        && !document.querySelector('.page-loading')
        && !document.querySelector('.typ-loading > .fg-loader')
      window.__uilReadyFrames = clear ? (window.__uilReadyFrames || 0) + 1 : 0
      return window.__uilReadyFrames >= frames
    }, READY_FRAMES, { polling: 'raf', timeout: READY_BACKSTOP_MS })
  } catch {
    const s = await renderState(page).catch(() => null)
    const polls = await page.evaluate(() => window.__uilReadyPolls || 0).catch(() => 0)
    throw new Error(
      `${where}: ${describeStall(s)} in ${READY_BACKSTOP_MS}ms`
      + (s ? ` — mounted=${s.mounted} booting=${s.booting} fallback=${s.loading} dataLoading=${s.dataLoading} bodyChars=${s.body} ownChars=${s.own}` : '')
      + ` (readiness examined ${polls} frame(s))`
      + (s && s.booting ? BOOT_SHELL_HINT : '')
      + (s && s.dataLoading ? DATA_LOADING_HINT : '')
      + buildAssetHint(page),
    )
  }
}

/** /plans: open the line-by-line comparison, which is closed at rest. */
export async function openComparison(page) {
  const button = page.getByRole('button', { name: 'See what you get with Pro' })
  if ((await button.getAttribute('aria-expanded')) === 'false') await button.click()
  await expect(button).toHaveAttribute('aria-expanded', 'true')
}

/**
 * ASSERT that the route rendered its own content. Throws; it does not report.
 *
 * It used to return a boolean, and of its eleven call sites eight awaited it
 * without reading the result — so on those it decided nothing in either
 * direction. The two that did read it compared `document.body.innerText > 40`
 * against a fallback state that measures 421, so they could not fail either.
 * Both halves are fixed here rather than at the call sites: the wait is
 * structural (`ready`), and the count excludes the chrome that made the old
 * threshold meaningless.
 *
 * The floor stays 40 characters, but it now sits in a gap that was measured
 * rather than guessed: every unarrived route scores exactly 0 on `own`, and the
 * thinnest real surface in the suite, the sign-in dialog, measured 127.
 */
export async function expectRendered(page, what) {
  const where = what || page.url()
  await ready(page, where)
  const s = await renderState(page)
  // Before the content count, because a crash card passes a content count. Cut
  // a route's chunk out of a deploy and this is what the visitor gets, and
  // until this line every readiness check in the suite called it a rendered
  // page — including the fixed one above.
  expect(
    s.crashed,
    `${where}: the route rendered App.jsx's ErrorBoundary card, not the route.`
    + ' Something inside it threw during render — the browser console carries the'
    + ' `ErrorBoundary caught:` line with the actual error.',
  ).toBe(false)
  expect(
    s.own,
    `${where}: the route rendered ${s.own} characters of its own content`
    + ` (the page has ${s.body} in total, but that count includes the nav and footer`
    + ` every route carries) — that is a blank shell, not a rendered page`,
  ).toBeGreaterThan(40)
}

/* ── Reading a scroll position that has stopped moving ───────────────────────
 *
 * WHY THIS EXISTS
 * The app runs Lenis smooth scroll (src/hooks/useSmoothScroll.js), so the
 * scroll position is an animation, not a value. Every test that reads
 * `window.scrollY` after causing one is therefore sampling a curve, and every
 * such test in this suite used to decide WHEN to sample with a wall clock —
 * `waitForTimeout(600)`, or a poll for two equal readings 100ms apart.
 *
 * Both are guesses about someone else's animation, and both have failed CI:
 * "stayed put (was 467, now 700)" is a baseline captured mid-flight and the
 * remaining 233px of easing then charged to whatever the test did next.
 *
 * The two-equal-samples version looks safer and is not. `window.scrollY` is a
 * whole-pixel view of a fractional value Lenis keeps damping until
 * `Math.round(value) === Math.round(target)`, so two equal readings mean only
 * "it moved less than a pixel between two arbitrary instants" — which is true
 * at the tail of every ease, and true anywhere on the curve when the sampling
 * cadence and the frame cadence line up badly. Instrumenting it showed it
 * exiting with `<html class="lenis-scrolling">` still set, recording 813 for a
 * page that came to rest at 814, on every single run. Nothing in it bounds how
 * far off that reading can be; on an idle laptop it is a pixel, and on a loaded
 * runner it is however much easing is left.
 *
 * So: ask the page, not the clock. The moment of the reading is decided by two
 * things the page can actually answer — the smooth-scroll layer has nothing in
 * flight, and the position has not changed for several animation frames running
 * — which is the same move 24-mobile-overhaul.spec.js made for its CTA reveal.
 */

// Consecutive unchanged animation frames that count as "stopped". Counted in
// FRAMES, not milliseconds, because a loaded runner paints fewer of them per
// second and the whole point here is to stop measuring animation against a clock.
const STILL_FRAMES = 8

// A backstop, and ONLY a backstop: it exists so a page whose frames never
// arrive fails with the message below instead of hanging until the test's own
// timeout. It never decides when a reading is taken.
const REST_BACKSTOP_MS = 6000

/** Resolves with the resting scrollY, or null if the page never stopped moving. */
const waitForRest = (page) => page.evaluate(({ needed, backstop }) => new Promise((resolve) => {
  const root = document.documentElement
  let last = null
  let still = 0
  // `done` stops the frame loop rather than merely stopping it from mattering:
  // a resolved promise silences a stray tick, but the tick itself would go on
  // costing a frame callback for the life of the page, once per call.
  let done = false
  const finish = (value) => { done = true; clearTimeout(timer); resolve(value) }
  // The backstop is for a page that has stopped producing frames, not one that is slow to produce them: on a starved
  // runner a frame can take a second, so eight still frames can need more than the backstop. While fewer than a
  // few times the needed frames have arrived, the page is starved rather than moving, so the backstop is re-armed (four times at most).
  let frames = 0
  let rearms = 0
  let timer
  const arm = () => { timer = setTimeout(() => { if (frames < needed * 4 && ++rearms <= 4) arm(); else finish(null) }, backstop) }
  arm()
  const tick = () => {
    if (done) return
    frames += 1
    const y = window.scrollY
    still = y === last ? still + 1 : 0
    last = y
    // Lenis stamps `lenis-scrolling` on <html> for exactly as long as it has an
    // animation in flight and takes it off when that animation lands. Without
    // this half, "the number has not changed for eight frames" is only evidence
    // that the number has not changed for eight frames. With it, the scroll
    // layer itself is the one saying it has finished. When Lenis is absent
    // (reduced motion never instantiates it) the class is never there and
    // stillness alone is the right answer for a native scroll.
    if (still >= needed && !root.classList.contains('lenis-scrolling')) { finish(y); return }
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}), { needed: STILL_FRAMES, backstop: REST_BACKSTOP_MS })

/**
 * `window.scrollY`, read only once the page has actually come to rest.
 *
 * `what` names the moment for the failure message — this throws rather than
 * returning a half-measured number, because a scroll that never settles is a
 * finding, not something to average over.
 */
export async function restingScrollY(page, what = 'the page') {
  let resting = null
  await expect.poll(async () => {
    resting = await waitForRest(page)
    return resting
  }, {
    timeout: REST_BACKSTOP_MS * 3,
    intervals: [100],
    message: `${what}: the scroll position never stopped moving, so there is nothing honest to measure`,
  }).not.toBeNull()
  return resting
}

/* ── Waiting for a gesture to be TAKEN UP ────────────────────────────────────
 *
 * The wait for a gesture to be taken up is not decoration, and it is the half
 * of this file that #297 wrote into wheelToRest's own body. Dispatching an
 * input and finding the scroll layer idle a few frames later has two readings —
 * "the gesture is finished" and "the gesture has not started" — and a helper
 * that cannot tell them apart returns the pre-gesture position for the second.
 * That is the same unsoundness as sampling mid-flight, pointing the other way:
 * it charges a real scroll to the position before it and reports no scroll.
 *
 * It is shared now because keyboard input needs exactly the same half, and the
 * budget is counted in FRAMES for the same reason stillness is: a contended
 * runner paints fewer of them per second, so a frame budget buys proportionally
 * more wall-clock time in precisely the conditions that need more. That
 * replaces the 2000ms `waitForFunction` this used to carry — the last wall
 * clock left deciding one of this file's measurements. The ms figure below is a
 * backstop against a page that has stopped painting altogether, and decides
 * nothing on a page that is still painting.
 *
 * A gesture that is never taken up is NOT an error here. The page may already
 * be at the bottom, and 28-account-menu-keyboard.spec.js deliberately sends a
 * key that a correct build ignores. The caller's own assertion on the resting
 * position is what judges the result — which is why this returns a boolean
 * nobody is obliged to look at rather than throwing.
 */
const TAKE_UP_FRAMES = 60
const TAKE_UP_BACKSTOP_MS = 8000

const waitForTakeUp = (page, from) => page.evaluate(({ start, frames, backstop }) => new Promise((resolve) => {
  const root = document.documentElement
  let left = frames
  let done = false
  const finish = (value) => { done = true; clearTimeout(timer); resolve(value) }
  const timer = setTimeout(() => finish(false), backstop)
  const tick = () => {
    if (done) return
    // Either half is enough. A changed position is take-up that has already
    // landed; `lenis-scrolling` is take-up the scroll layer has accepted but
    // has not yet painted a pixel of, which is the case a bare
    // `scrollY !== start` misses on the one frame where it matters.
    if (window.scrollY !== start || root.classList.contains('lenis-scrolling')) { finish(true); return }
    if (--left <= 0) { finish(false); return }
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}), { start: from, frames: TAKE_UP_FRAMES, backstop: TAKE_UP_BACKSTOP_MS })

/**
 * The resting position after something the test has already done should have
 * moved the page, given where it was before that thing happened.
 *
 * For the cases where the cause is not an input the test can send — a route
 * hand-off scrolling its own destination into view, say — and there is
 * therefore nothing to press here.
 */
export async function restAfterMove(page, from, what = 'the page') {
  await waitForTakeUp(page, from)
  return restingScrollY(page, what)
}

/** One wheel gesture, and then the position it comes to rest at. */
export async function wheelToRest(page, dy, what = 'the page') {
  const before = await page.evaluate(() => window.scrollY)
  await page.mouse.wheel(0, dy)
  return restAfterMove(page, before, what)
}

/**
 * One key press, and then the position the page comes to rest at.
 *
 * Keyboard scrolling needed its own because the assertion that goes with it is
 * shaped the other way round from the wheel ones. A test that presses a key and
 * polls for `scrollY > before` is waiting for the movement to BEGIN, and its
 * deadline is a guess about someone else's take-up: on a loaded runner the
 * guess expires first and a real scroll is recorded as none. Waiting for
 * take-up and then for rest takes the guess out of both ends of the reading.
 *
 * NO CALLER AS OF 2026-09-03, and that is a deliberate state rather than an
 * oversight — read it before reaching for this. Its one caller was
 * 28-account-menu-keyboard.spec.js, which used it to prove a popover had left
 * an arrow key alone by watching the page scroll. That assertion failed CI
 * twice on 2026-09-03 (runs 33715948705 attempt 1 and 33713466234) reporting no
 * movement from a page with 7422px of room below it: this helper measured
 * correctly and the browser simply produced no default scroll. The spec now
 * asserts the contract — `defaultPrevented` and where focus landed — and keeps
 * the scroll only as corroboration behind a control press.
 *
 * So: sound for measuring a keyboard scroll that HAS happened, and the wrong
 * instrument for proving that a key was left alone. Nothing here needs fixing;
 * it is kept because the measurement is still the right one for the first job.
 */
export async function keyToRest(page, key, what = 'the page') {
  const before = await page.evaluate(() => window.scrollY)
  await page.keyboard.press(key)
  return restAfterMove(page, before, what)
}

// Type into the Font Gallery's Preview text the way a visitor reaches it. The field
// sits on the toolbar only where the row has room for it (about 1440px and wider, and
// the exact edge moves with font metrics). Elsewhere it is in the "More filters" menu
// (1024 and up) or the Filters sheet (below 1024), so open whichever the page offers,
// type, check the value took, and close it again.
export async function fillGalleryPreviewText(page, text) {
  // Font Gallery has two toolbars (name and filters); the field may sit on either.
  const bars = page.locator('[data-tool-toolbar]')
  await expect(bars.first(), 'the toolbar is still measuring').not.toHaveClass(/is-measuring/)
  const onRow = bars.getByRole('textbox', { name: 'Preview text' }).first()
  if (await onRow.isVisible()) {
    await onRow.fill(text)
    await expect(onRow).toHaveValue(text)
    return
  }
  const panelName = /^(More filters|Filters)$/
  await page.getByRole('button', { name: panelName }).click()
  const panel = page.getByRole('dialog', { name: panelName })
  const field = panel.getByRole('textbox', { name: 'Preview text' })
  await field.fill(text)
  await expect(field).toHaveValue(text)
  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()
}

// Click a listbox option. A label choice is found by its accessible name; a value
// choice by the option's data-value (not by name: an option with a one-line
// description has a name that runs on into the description).
export async function chooseMenuOption(page, trigger, choice) {
  await trigger.click()
  const list = page.locator('.menu-select-list[role="listbox"]')
  await list.waitFor({ state: 'visible' })
  if (typeof choice === 'object') {
    await list.getByRole('option', { name: choice.label, exact: true }).click()
    return
  }
  const row = list.locator('[role="option"]').and(list.locator(`[data-value=${JSON.stringify(String(choice))}]`))
  if (!(await row.count())) throw new Error(`No listbox option for ${String(choice)}`)
  await row.click()
}

/**
 * The sign-in form is two steps: step 1 is Google plus the email field and a
 * "Continue with email" button, and the password field only exists after it.
 * Call this once the email is typed. It does nothing when the form is already
 * on the password step (or is the reset or switch form, which has no step 1),
 * so a flow that fills the password can call it without knowing which step it
 * is on. `scope` narrows it to one container (a dialog or a panel).
 */
export async function continueWithEmail(page, scope = page) {
  const next = scope.locator('.auth-continue')
  if (await next.isVisible()) {
    // Continue asks for an address first; a flow that never typed one gets a stand-in.
    const email = scope.locator('#ui-login-email')
    if (!(await email.inputValue())) await email.fill('someone@example.test')
    await next.click()
    await expect(scope.locator('#ui-login-password')).toBeVisible()
  }
}

/**
 * Open the sign-in dialog the way a visitor does now that /login is a page of
 * its own: from the header, over an app-header page. Neither entry passes a
 * reason, so both open the "chosen" variant of the dialog.
 *
 * `entry` is 'Log in' (opens on the log-in form) or 'Create a free account'
 * (opens on sign-up). Wide screens have the Log in pill, which opens the dialog
 * directly; its sign-up is the dialog's own "Create one" switch. A phone has the
 * "Open menu" sheet, which carries both entries.
 */
export async function openChosenDialog(page, entry = 'Log in') {
  await go(page, '/learn/help')
  const pill = page.locator('.pnav-loginpill')
  if (await pill.isVisible()) {
    await pill.click()
    if (entry === 'Create a free account') {
      await page.getByRole('dialog').getByRole('button', { name: /create one/i }).click()
    }
  } else {
    await page.getByRole('button', { name: 'Open menu' }).click()
    await page.locator('.pnav-sheet').getByRole('button', { name: entry, exact: true }).click()
  }
}

/**
 * Open a saved project's own page from /projects, the way a person does: each project is a cover, the newest
 * first, the rest behind "Show all N projects" and archived ones behind "Archived (N)". Matches the exact name,
 * so "Seeded Project 1" never opens "Seeded Project 10".
 */
export async function openProjectFromDashboard(page, name) {
  const { row } = dashboardProjectLinks(page, name)
  const showAll = page.getByRole('button', { name: /^Show all \d+ projects$/ })
  const archivedBtn = page.getByRole('button', { name: /^Archived \(\d+\)$/ })
  await expect(row.or(showAll).or(archivedBtn).first(), `no project cover names "${name}"`).toBeVisible()
  if (!(await row.count()) && (await showAll.count())) await showAll.click()
  if (!(await row.count()) && (await archivedBtn.count())) await archivedBtn.click()
  return row.click()
}

/** A saved project on /projects: { item } is its cover, { row } (also lead and mini) the link that opens it. */
export function dashboardProjectLinks(page, name) {
  const exact = new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`)
  const item = page.locator('.ws li[data-project]').filter({ has: page.locator('.cover-art b', { hasText: exact }) })
  const row = item.locator(':scope > a')
  return { row, lead: row, mini: row, item }
}

/** One locator for a project's link on /projects. */
export function projectLink(page, name) {
  return dashboardProjectLinks(page, name).row
}

/**
 * Open the desktop Account menu of a signed-in header and return it. The plan
 * row (Upgrade to Pro, or Manage plan) and the theme switch live in it now, and
 * it is the only place the header offers Upgrade.
 */
export async function openAccountMenu(page) {
  await page.locator('.pnav-avatar-btn').click()
  const menu = page.locator('#pnav-account-pop')
  await expect(menu).toBeVisible()
  return menu
}

/**
 * Scope /create/icons to one pack through the Icon pack menu (the Filters sheet on a phone).
 * A search across all packs folds the same drawing from several packs into ONE tile with a +N
 * badge, so a spec that needs a particular pack's own tile (data-ic="<pack>|<name>|") scopes first.
 */
export async function pickIconPack(page, pack) {
  await chooseIconPack(page, pack)
}

// The icon library's Pack control: a chip with a listbox on a wide screen, a row under More on a tablet,
// and a row in the Filters sheet on a phone. `pack` is the pack id; the option is found by its label.
export const ICON_PACK_LABELS = (() => {
  const src = fs.readFileSync(new URL('../../src/pages/IconLibrary.jsx', import.meta.url), 'utf8')
  const out = { all: 'All packs' }
  for (const m of src.matchAll(/packs: \[((?:\['[a-z0-9-]+', '[^']+'\],? ?)+)\]/g)) {
    for (const p of m[1].matchAll(/\['([a-z0-9-]+)', '([^']+)'\]/g)) out[p[1]] = p[2]
  }
  out.logodev = 'Real brand logos'
  return out
})()
export async function chooseIconPack(page, pack) {
  const label = ICON_PACK_LABELS[pack] ?? pack
  const option = page.getByRole('listbox', { name: 'Icon pack' }).getByRole('option', { name: new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i') }).first()
  const bar = page.locator('.ibub')
  await bar.waitFor({ state: 'visible' })
  const chip = bar.getByRole('button', { name: /^Pack\b/ })
  if (await chip.isVisible()) {
    await chip.click()
    await option.click()
    return
  }
  const more = bar.getByRole('button', { name: /^More\b/ })
  if (await more.isVisible()) {
    await more.click()
    await page.getByRole('group', { name: 'More filters' }).locator('button.ibub-nav').filter({ hasText: /^Pack/ }).click()
    await option.click()
    await page.keyboard.press('Escape')
    return
  }
  const filters = bar.getByRole('button', { name: /^Filters\b/ })
  await filters.click()
  const sheet = page.getByRole('dialog', { name: /Filters/ })
  await sheet.locator('button.ibub-nav').filter({ hasText: /^Pack/ }).click()
  await option.click()
  await sheet.getByRole('button', { name: /^(Done|Show)/ }).click()
  await sheet.waitFor({ state: 'hidden' })
}

/**
 * Opens the icon library's Pack listbox (the chip, a row under More, or a row in the Filters sheet) and
 * returns the listbox. The caller closes it. Options carry no data-value: find them by label.
 */
export async function openPackList(page) {
  const bar = page.locator('.ibub')
  await bar.waitFor({ state: 'visible' })
  const list = page.getByRole('listbox', { name: 'Icon pack' })
  const chip = bar.getByRole('button', { name: /^Pack\b/ })
  if (await chip.isVisible()) {
    await chip.click()
  } else {
    const more = bar.getByRole('button', { name: /^More\b/ })
    if (await more.isVisible()) {
      await more.click()
      await page.getByRole('group', { name: 'More filters' }).locator('button.ibub-nav').filter({ hasText: /^Pack/ }).click()
    } else {
      await bar.getByRole('button', { name: /^Filters\b/ }).click()
      await page.getByRole('dialog', { name: /Filters/ }).locator('button.ibub-nav').filter({ hasText: /^Pack/ }).click()
    }
  }
  await list.waitFor({ state: 'visible' })
  return list
}

/** Shuts whatever the icon toolbar has open (a chip's list, the More popover, or the Filters sheet). */
export async function closeIconMenus(page) {
  await page.keyboard.press('Escape')
  const sheet = page.getByRole('dialog', { name: /Filters/ })
  await page.waitForTimeout(200)
  if (await sheet.isVisible()) {
    const done = sheet.getByRole('button', { name: /^(Done|Show)/ })
    if (await done.count()) await done.click()
    await sheet.waitFor({ state: 'hidden' })
  }
}

/** Resolves once the window's scrollY has held still for 5 frames in a row (smooth scrolling has finished). */
async function pageScrollSettled(page) {
  await page.evaluate(() => new Promise((resolve) => {
    let last = window.scrollY
    let still = 0
    const tick = () => {
      still = window.scrollY === last ? still + 1 : 0
      last = window.scrollY
      if (still >= 5) resolve()
      else requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }))
}

/**
 * Chooses an option in one of the icon library's chips (Style, Type, Pack, Corners, Sort): the chip on a wide
 * screen, a row under More on a tablet, a row in the Filters sheet on a phone. `option` is a RegExp or the start
 * of the option's label.
 */
export async function chooseIconFacet(page, facet, option) {
  const re = option instanceof RegExp ? option : new RegExp(`^${String(option).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i')
  const list = page.getByRole('listbox', { name: facet === 'Pack' ? 'Icon pack' : facet })
  const bar = page.locator('.ibub')
  await bar.waitFor({ state: 'visible' })
  const chip = bar.getByRole('button', { name: new RegExp(`^${facet}\\b`) })
  if (await chip.isVisible()) {
    await pageScrollSettled(page)
    // Open the chip and wait for what opening means: aria-expanded and the list on screen. A click that lands while
    // the page is still moving, or while the results re-render, can leave the chip focused with its list shut, so
    // look at the state first and click only a closed chip (a second click on an open one would close it).
    await expect(async () => {
      if ((await chip.getAttribute('aria-expanded')) !== 'true') await chip.click({ timeout: 2_000 })
      await expect(chip).toHaveAttribute('aria-expanded', 'true', { timeout: 1_500 })
      await expect(list).toBeVisible({ timeout: 1_500 })
    }).toPass({ intervals: [100, 250, 500], timeout: 15_000 })
    // The list can close or re-render between "it was open" and the option click (the results below are
    // re-rendering), which leaves the option unfound until the click times out. Pick through the same
    // reopen-and-retry loop: each pass checks the chip is open and the option is on screen before clicking.
    await expect(async () => {
      if ((await chip.getAttribute('aria-expanded')) !== 'true') await chip.click({ timeout: 2_000 })
      await list.getByRole('option', { name: re }).first().click({ timeout: 2_000 })
    }).toPass({ intervals: [100, 250, 500], timeout: 15_000 })
    return
  }
  const more = bar.getByRole('button', { name: /^More\b/ })
  const via = (await more.isVisible()) ? more : bar.getByRole('button', { name: /^Filters\b/ })
  await via.click()
  const host = (await more.isVisible()) ? page.getByRole('group', { name: 'More filters' }) : page.getByRole('dialog', { name: /Filters/ })
  // In the phone sheet Style, Type, Corners and Sort are pills in a group; only Pack is a row that opens a list.
  if (!(await more.isVisible()) && facet !== 'Pack') {
    await host.getByRole('group', { name: facet, exact: true }).getByRole('button', { name: re }).first().click()
  } else {
    await host.locator('button.ibub-nav').filter({ hasText: new RegExp(`^${facet}`) }).click()
    await list.getByRole('option', { name: re }).first().click()
  }
  if (await host.getByRole('button', { name: /^(Done|Show)/ }).count()) {
    await host.getByRole('button', { name: /^(Done|Show)/ }).click()
    await host.waitFor({ state: 'hidden' })
  } else {
    await page.keyboard.press('Escape')
  }
}

/**
 * On a phone the Tint controls, chart and contrast notes live in the "Controls"
 * bottom sheet, opened from a pill under the preview. At desktop widths the pill
 * is not rendered and the panel is already on the page, so this does nothing.
 */
// Tint: the scale is the page. Each step is a .tn-c carrying its colour as --c, and
// the person's own step holds the hex field, the step chooser and the pencil.
export const tintCells = (page) => page.locator('.tn-scale .tn-c')
export const tintYours = (page) => page.locator('.tn-scale .tn-yours')
export const tintHexField = (page) => page.getByRole('textbox', { name: /^Your colour, step \d+$/ })
export const tintStepButton = (page) => page.getByRole('button', { name: /^Your colour is step \d+\. Change step/ })
/** A radio in Steps, Curve or Spacing. */
export const tintOption = (page, group, option) => page.getByRole('radiogroup', { name: group, exact: true }).getByRole('radio', { name: option, exact: true })

/** The main scale on screen, light to dark, as upper-case hexes. */
export async function tintRamp(page) {
  await tintCells(page).first().waitFor()
  return tintCells(page).evaluateAll((els) => els.map((el) => el.style.getPropertyValue('--c').trim().toUpperCase()))
}

// Below 768 px the sliders, Steps, Curve and Spacing sit in the Adjust sheet. No-op
// at 768 and wider; idempotent (does not press a sheet that is already open).
export async function openTintControls(page) {
  await page.locator('.tn-scale').waitFor()
  const adjust = page.locator('#tn-adjust')
  if (await adjust.isVisible()) await adjust.click()
  await page.getByRole('slider', { name: 'Lightness' }).waitFor()
}

export async function closeTintControls(page) {
  const close = page.locator('.tn .tf-panel .tf-done')
  if (!(await close.isVisible())) return
  await close.click()
  await close.waitFor({ state: 'hidden' })
  // The sheet hands focus back to Adjust a moment after it shuts; wait, or it lands on whatever is used next.
  await expect(page.locator('#tn-adjust')).toBeFocused()
}

/** A row of today's Copy or save menu. */
export async function tintExport(page, item) {
  await page.getByRole('button', { name: 'Copy or save' }).click()
  await page.getByRole('menuitem', { name: item, exact: true }).click()
}

// Gradient (GRD-17): below 768 px the controls panel and code well sit in a bottom sheet opened by
// the "Controls" pill. No-op at 768 and wider; idempotent (does not toggle an open sheet shut).
export async function openGradientControls(page) {
  await page.locator('.grd').first().waitFor()
  const pill = page.locator('.grd-sheet-pill')
  if (!(await pill.isVisible())) return
  if ((await pill.getAttribute('aria-expanded')) !== 'true') await pill.click()
  await page.locator('.grd-sheet').waitFor()
}

// The counterpart: the sheet is a modal that makes the toolbar, the angle and interpolation bar and the
// Random settings tray inert, so a test that presses one of those closes the sheet first. A no-op when
// there is no sheet (768 and wider, or already closed).
export async function closeGradientControls(page) {
  const sheet = page.locator('.grd-sheet')
  if (!(await sheet.count())) return
  await page.locator('.grd-sheet-x').click()
  await sheet.waitFor({ state: 'detached' })
}

// Runs `fn` with the Gradient Controls sheet closed (the toolbar, the type and angle bar, the Random tray and the
// preset menu are inert behind the open sheet), then reopens the sheet if it was open. Both halves are no-ops
// where there is no sheet (768 and wider).
export async function outsideGradientControls(page, fn) {
  const wasOpen = (await page.locator('.grd-sheet').count()) > 0
  await closeGradientControls(page)
  const out = await fn()
  if (wasOpen) await openGradientControls(page)
  return out
}
