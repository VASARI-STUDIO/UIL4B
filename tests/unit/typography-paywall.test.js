// What Pro means for the typography tools, pinned.
//
// The model, [typography-paywall-model]: browsing
// is free, saving is Pro. Anyone may browse fonts, pair them and build a scale
// without an account; what costs money is KEEPING a type system. This option
// was chosen because it matches how the colour tools already work, which makes
// consistency with them the requirement rather than a nice-to-have.
//
// So this file guards BOTH halves, and the free half is the one more likely to
// rot. A gate is easy to add and nothing fails when someone adds one too many —
// the product just gets quietly worse, and the thing that sells the tools is
// the browse experience. Every assertion below that says "this is NOT gated" is
// load-bearing.
//
// THE THREE FAILURES THIS EXISTS TO PREVENT:
//
//   1. Gating the catalogue. It is Google Fonts — public by construction — so a
//      gate over it withholds nothing and costs the browse experience. Mobbin
//      has the counter-example in Polywork's "Font Pack 2 · Premium".
//   2. Gating export. Free in colour ("Copy CSS variables" is an ungated item
//      in the very menu the colour save gate lives in) and already SOLD as free
//      on the pricing page. A gate here would contradict a live promise.
//   3. A gate that only looks like one. Twice now: brand hexes rendered as
//      readable text behind a lock, and a prompt library that counted positions
//      in a FILTERED list so the search box walked through it. The rule from
//      utils/lockedPreview.js is that the check belongs where the data is
//      produced. Here that means the at-cap branch renders NO save control —
//      absent, not disabled and not hidden by CSS.
//
// ── WHAT CHANGED, AND WHY ──────────────────────────────────────
//
// The innermost layer of the gate — ProjectContext.saveProject refusing a save
// at the cap — used to be one regex: `if (current.length >= projectLimit) {`
// followed within 160 characters by `throw new Error`. That proved the source
// contained a comparison and a throw. It could not tell `>=` from `>` (a
// fourth project on a three-project plan), could not see whether
// duplicateProject answers to the same cap, could not see whether the limit
// came from the plan or from a constant, and would have stayed green on a
// throw that fired for Pro too.
//
// So the provider is now EXECUTED. ProjectContext.jsx cannot be imported by
// node --test (extensionless relative imports, React, the Firestore SDK), so
// its JSX is compiled by the same oxc transform Vite uses for the app, its
// eight imports are replaced by stubs (a React small enough to run one render:
// state slots, refs, memo, callbacks, and effects that do NOT run — the sync
// and the auto-created default project are other files' concerns), and the
// context value the Provider hands its children is read straight off the
// element it returns. The store is a localStorage the test can seed and read
// back. Same harness shape as modal-contract.test.js.
//
// WHAT STAYS A SOURCE ASSERTION, and why:
//   · Tests 1–3 sweep FontGallery, FontMatcher and TypeScale for the ABSENCE
//     of a gate (no isPro, no useSubscription, no openProModal). An absence has
//     no behavioural equivalent short of rendering every page in every plan
//     state, and .jsx cannot be loaded here anyway; the thing guarded is that
//     the pages do not contain a second scheme.
//   · Tests 4–7 and 9–11 read the shape of SaveTypeSystem.jsx and global.css.
//     The wall's real behaviour — one input and one save button under the cap,
//     none at all at it, nothing merely hidden — is rendered through the real
//     stylesheet and measured by tests/user-sim/51-typography-paywall.spec.js
//     ("under the cap the save works; at the cap there is nothing to reveal",
//     "no save control anywhere is merely hidden"). These are the fast
//     structural layer over the same rule, and the wiring lines (the gate ids,
//     the `free: true` login prompt, commit() re-resolving the quota) are
//     source by nature.
//   · Pricing.jsx copy: the page copy is the artefact.
import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { transformWithOxc } from 'vite'
import { FREE_SAVE_LIMITS } from '../../src/config/plans.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'
import { projectSnapshot } from '../../src/utils/designPatch.js'
import { clearAtSignOut, signOutMark } from '../../src/utils/signOutClear.js'
import { createUnsentTracker } from '../../src/utils/unsentTracker.js'
import * as projectSync from '../../src/utils/projectSync.js'
import * as syncStatus from '../../src/utils/syncStatus.js'
import { countUnknownError } from '../../src/utils/projectCount.js'
import { sharedStore, deleteWithTombstone, changeExisting, notSavedError } from '../../src/utils/sharedStore.js'
import { stripCss } from '../helpers/strip-comments.js'
// Reads the WHOLE app stylesheet, not global.css alone. The rules this file
// asserts on were split out of global.css into src/styles/deferred/*.css; a test that keeps reading one file after a lift like that does
// not go red, it goes VACUOUS. See tests/unit/appStylesheets.js.
import { ALL_CSS } from './appStylesheets.js'

const read = (p) => fs.readFileSync(path.join(process.cwd(), p), 'utf8')

// Comments in this codebase discuss gates at length. Stripping them is what
// separates "the file mentions isPro" from "the file branches on isPro".
const stripComments = (src) => src
  .replace(/\/\*[\s\S]*?\*\//g, ' ')
  .replace(/^\s*\/\/.*$/gm, ' ')

const GALLERY = read('src/pages/FontGallery.jsx')
const MATCHER = read('src/pages/FontMatcher.jsx')
const SCALE = read('src/pages/TypeScale.jsx')
// The view and the connected hook are two files; the assertions below read both.
const SAVE = `${read('src/components/SaveTypeSystem.jsx')}\n${read('src/hooks/useSaveTypeSystem.js')}`
const CSS = ALL_CSS
const PLANS = read('src/pages/Pricing.jsx')

const TOOLS = [
  ['FontGallery', GALLERY],
  ['FontMatcher', MATCHER],
  ['TypeScale', SCALE],
]

// CSS comments are prose, not rules. This file's own stylesheet comment names
// the forbidden rule verbatim ("there is deliberately no `.svt-wall
// .svt-row{display:none}`") so that a later reader knows why it is absent, and
// a scanner that reads comments would report that sentence as the very defect
// it warns against. Strip them first.

// The two arms of the at-cap ternary in SaveTypeSystemMenu, read whole.
//
// Split on the delimiters rather than on a lazy regex: `([\s\S]*?)\)` stops at
// the first close paren it meets, which is inside the arm, so the arm comes
// back truncated and every assertion over it becomes a coin toss.
function atCapArms(src) {
  const OPEN = '{quota.atLimit ? ('
  const MID = '\n      ) : ('
  const END = '\n      )}'
  const open = src.indexOf(OPEN)
  if (open === -1) return null
  const mid = src.indexOf(MID, open)
  if (mid === -1) return null
  const end = src.indexOf(END, mid)
  if (end === -1) return null
  return {
    atLimit: src.slice(open + OPEN.length, mid),
    under: src.slice(mid + MID.length, end),
  }
}

// ── Loading ProjectContext.jsx ──────────────────────────────────────────────

const CTX_PATH = 'src/contexts/ProjectContext.jsx'
const { code: ctxCompiled } = await transformWithOxc(read(CTX_PATH), CTX_PATH, {
  lang: 'jsx',
  jsx: { runtime: 'classic', pragma: 'h', pragmaFrag: 'Fragment' },
})

const ALICE = { uid: 'alice-uid', email: 'Alice@Example.com' }   // mixed case on purpose
const ALICE_KEY = 'alice@example.com'                             // the key the store uses
const FREE = { id: 'free', limits: { projects: FREE_SAVE_LIMITS.projects } }
const PRO = { id: 'pro', limits: { projects: Infinity } }

const project = (i) => ({
  id: `p${i}`, name: `Project ${i}`, design: { ...DEFAULT_DESIGN },
  createdAt: '2026-09-01T00:00:00.000Z', updatedAt: '2026-09-01T00:00:00.000Z',
})
const projects = (n) => Array.from({ length: n }, (_, i) => project(i + 1))

/**
 * Execute the provider once, as React would for one render, and hand back the
 * context value it gives its children plus the store and the activation log.
 *
 * `live: { pull }` runs it as a mounted component instead: effects run (with their cleanups) when
 * their dependencies change, state changes re-render, and the account's read is `pull(uid)`.
 * Timers are the global ones, so a test fakes them with `mock.timers`.
 */
function loadProjectContext({ user = ALICE, plan = FREE, saved = [], read = true, live = null } = {}) {
  let out = ctxCompiled

  const rewrite = (re, to, what) => {
    assert.match(out, re,
      `this harness could not find ${what} in the compiled ${CTX_PATH}. The file was refactored; `
      + 'update the rewrite so this test keeps executing the real source. Do NOT delete the '
      + 'test — it is the innermost layer of the save cap, and the regex it replaced could not '
      + 'tell >= from >.')
    out = out.replace(re, to)
  }

  const IMPORT = /^import\s[\s\S]*?\sfrom\s+["'][^"']+["'];?\r?\n/m
  let imports = 0
  while (IMPORT.test(out)) { rewrite(IMPORT, '', `import #${imports + 1}`); imports += 1 }
  assert.ok(imports >= 5, `${CTX_PATH} has ${imports} imports; the harness expected its React and utils block`)
  assert.ok(!/^\s*import\s/m.test(out), `${CTX_PATH} still has an import the harness did not strip`)

  rewrite(/^export \{ DEFAULT_DESIGN \};?\r?\n/m, '', 'the DEFAULT_DESIGN re-export')
  rewrite(/^export function ProjectProvider/m, 'function ProjectProvider', 'the provider export')
  rewrite(/^export const useProject/m, 'const useProject', 'the hook export')
  assert.ok(!/^\s*export\s/m.test(out), `${CTX_PATH} still has an export the harness did not strip`)

  // `read` is whether the account's own list has been read on this device. The harness runs one
  // render and models no pull, so the state that records the read is seeded here.
  rewrite(
    /(const \[countedUid, setCountedUid\] = useState\()null\)/,
    `$1${JSON.stringify(read ? user?.uid ?? null : null)})`,
    'the state that records the account\'s list was read',
  )

  const store = new Map()
  if (user) store.set('vs-projects', JSON.stringify({ [ALICE_KEY]: saved }))
  const activations = []
  // `full` makes the browser refuse every write; `listeners` is what the provider put on the window.
  const disk = { full: false }
  const listeners = new Map()
  const written = []

  // A React small enough to run one render of one provider.
  const slots = []
  const effectSlots = new Set()
  let cursor = 0
  let dirty = false
  let queued = []
  let lastValue = null
  const auth = { user }
  const reports = { failures: [], ok: 0, notices: [] }
  const notModelled = (name) => () => { throw new Error(`${name} is not modelled by this harness`) }
  const depsChanged = (a, b) => !a || !b || a.length !== b.length || a.some((x, k) => !Object.is(x, b[k]))
  const memo = (fn, deps) => {
    const i = cursor++
    const slot = slots[i]
    if (slot && !depsChanged(slot.deps, deps)) return slot.value
    const value = fn()
    slots[i] = { deps, value }
    return value
  }
  const sandbox = {
    console,
    setTimeout: (...args) => globalThis.setTimeout(...args),
    clearTimeout: (...args) => globalThis.clearTimeout(...args),
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => {
        if (disk.full) throw new Error('QuotaExceededError')
        store.set(k, String(v))
      },
      removeItem: (k) => store.delete(k),
    },
    createContext: () => ({ Provider: 'ProjectContext.Provider' }),
    useContext: () => null,
    useState: (init) => {
      const i = cursor++
      if (slots.length <= i) slots[i] = typeof init === 'function' ? init() : init
      const set = (next) => {
        const value = typeof next === 'function' ? next(slots[i]) : next
        if (!Object.is(value, slots[i])) dirty = true
        slots[i] = value
      }
      return [slots[i], set]
    },
    useCallback: live ? (fn, deps) => memo(() => fn, deps) : (fn) => fn,
    useMemo: live ? memo : (fn) => fn(),
    useRef: live ? (v) => { const i = cursor++; return (slots[i] ??= { current: v }) } : (v) => ({ current: v }),
    useEffect: live
      ? (fn, deps) => {
        const i = cursor++
        if (slots[i] && !depsChanged(slots[i].deps, deps)) return
        queued.push({ i, fn, deps })
      }
      : () => {},
    h: (type, props, ...children) => ({ type, props, children }),
    trackActivation: (...args) => activations.push(args),
    loadFirestore: notModelled('loadFirestore'),
    mergeProjects: notModelled('mergeProjects'),
    projectListsEqual: notModelled('projectListsEqual'),
    stampParts: notModelled('stampParts'),
    nextStamp: notModelled('nextStamp'),
    deleteStamp: notModelled('deleteStamp'),
    designTime: projectSync.designTime,
    pruneTombstones: (t) => t,
    readRemoteProjects: notModelled('readRemoteProjects'),
    pullRemoteProjects: notModelled('pullRemoteProjects'),
    writeRemoteProjects: notModelled('writeRemoteProjects'),
    syncFailureMessage: notModelled('syncFailureMessage'),
    classifyError: notModelled('classifyError'),
    reportSyncFailure() {}, reportSyncNotice() {}, reportSyncOk() {}, clearSyncEntry() {},
    useAuth: () => ({ user: auth.user }),
    useSubscription: () => ({ plan }),
    DEFAULT_DESIGN,
    // The real snapshot/patch merge saveProject calls; pure, so it runs as-is.
    projectSnapshot,
    // The real tracker (DOM-free); the provider makes one on its first render.
    createUnsentTracker,
    countUnknownError,
    // The real store (DOM-free), reading this harness's storage.
    sharedStore: (key, _storage, options) => sharedStore(key, () => sandbox.localStorage, options),
    deleteWithTombstone, changeExisting, notSavedError,
    signOutMark: () => signOutMark(sandbox.localStorage),
  }
  if (live) {
    Object.assign(sandbox, {
      // The merge and the failure wording are the real ones; only the network read is the test's.
      mergeProjects: projectSync.mergeProjects,
      projectListsEqual: projectSync.projectListsEqual,
      stampParts: projectSync.stampParts,
      nextStamp: projectSync.nextStamp,
      deleteStamp: projectSync.deleteStamp,
      designTime: projectSync.designTime,
      pruneTombstones: projectSync.pruneTombstones,
      syncFailureMessage: projectSync.syncFailureMessage,
      classifyError: projectSync.classifyError,
      loadFirestore: async () => ({}),
      pullRemoteProjects: (_fs, uid, opts) => opts.step(live.pull(uid)),
      writeRemoteProjects: async (_fs, uid, { list }) => { written.push(list); return live.write ? live.write(uid, list) : { ok: true } },
      reportSyncFailure: (channel, message, retry) => reports.failures.push({ channel, message, retry }),
      reportSyncOk: () => { reports.ok += 1 },
      reportSyncNotice: (channel, message) => reports.notices.push({ channel, message }),
      // `status: true` shows messages by the real rules (utils/syncStatus).
      ...(live.status ? syncStatus : null),
      onAccountApplied: () => () => {},
      window: {
        addEventListener: (type, fn) => listeners.set(type, (listeners.get(type) || new Set()).add(fn)),
        removeEventListener: (type, fn) => listeners.get(type)?.delete(fn),
      },
      registerAccountFlush: () => () => {},
      registerUnsentCheck: () => () => {},
      registerUnstoredCheck: () => () => {},
      editKey: (design) => JSON.stringify(design),
      stampEdited() {}, markSession() {},
      SESSION_AUTH: 'auth',
      PARKED_KEY: 'vs-parked', PARKED_SHELF_KEY: 'vs-parked-shelf',
      readParked: () => null,
      readShelf: () => [],
    })
  }

  const body = `(function(){\n${out}\n;return { ProjectProvider };\n})()`
  const { ProjectProvider } = vm.runInNewContext(body, sandbox, { filename: CTX_PATH })

  /** One render. The Provider element's `value` prop IS the context. */
  const render = () => {
    cursor = 0
    queued = []
    const element = ProjectProvider({ children: null })
    assert.equal(element.type, 'ProjectContext.Provider', 'the provider no longer renders its context Provider')
    lastValue = element.props.value
    if (live) {
      const run = queued
      queued = []
      for (const { i } of run) slots[i]?.cleanup?.()
      for (const { i, deps } of run) { slots[i] = { deps, cleanup: undefined }; effectSlots.add(i) }
      for (const { i, fn } of run) {
        const cleanup = fn()
        slots[i].cleanup = typeof cleanup === 'function' ? cleanup : undefined
      }
    }
    return lastValue
  }

  const stored = () => JSON.parse(store.get('vs-projects') || '{}')[ALICE_KEY] || []
  const harness = { render, stored, activations }
  if (live) {
    const ticks = async () => { for (let k = 0; k < 25; k += 1) await Promise.resolve() }
    /** Let pending promises finish and re-render until no state is left changing. */
    const settle = async () => {
      await ticks()
      for (let n = 0; n < 25 && dirty; n += 1) { dirty = false; render(); await ticks() }
    }
    Object.assign(harness, {
      reports,
      settle,
      store,
      disk,
      written,
      listening: (type) => listeners.get(type)?.size || 0,
      /** Fire a window event at the provider and let it finish. */
      async fire(type, event) {
        for (const fn of [...(listeners.get(type) || [])]) fn(event)
        dirty = true
        await settle()
      },
      /** The context as of the last render. */
      ctx: () => lastValue,
      /** Sign in as `next`, or out with null, and re-render. */
      async setUser(next) { auth.user = next; dirty = true; await settle() },
      unmount() { for (const i of effectSlots) slots[i]?.cleanup?.() },
    })
  }
  return harness
}

// ── The free half ───────────────────────────────────────────────────────────

test('1 · no typography tool gates its own catalogue, controls or previews', () => {
  // The entitlement checks live in ONE component. A tool that grows its own
  // isPro branch has started a second scheme, which is the thing the
  // "it matches the colour tools" reasoning rules out.
  for (const [name, src] of TOOLS) {
    const code = stripComments(src)
    assert.ok(!/\bisPro\b/.test(code),
      `${name} branches on isPro — the typography gate is the shared save slot, not a per-tool check`)
    assert.ok(!/useSubscription\s*\(/.test(code),
      `${name} reads the subscription directly; SaveTypeSystem is the only place that should`)
    assert.ok(!/splitLockedLibrary/.test(code),
      `${name} strips a locked library — the font catalogue is public and browsing it is free`)
  }
})

test('2 · the font gallery raises no paywall at all', () => {
  // Browsing is the whole free tier. The gallery is browse-only: it hands off
  // to Font Pair and Type Scale, and neither the hand-off nor the dossier is a
  // save. Nothing here should be able to raise an upgrade modal.
  const code = stripComments(GALLERY)
  assert.ok(!/openProModal/.test(code), 'FontGallery raises a Pro modal')
  assert.ok(!/useProModal/.test(code), 'FontGallery imports the Pro modal')
  assert.ok(!/SaveTypeSystem/.test(code), 'FontGallery mounts the save gate; it is a browse surface')
})

test('3 · every export and copy action stays ungated', () => {
  // Pricing.jsx sells "Unlimited palettes, font pairings, type scales, gradients
  // and exports" in the FREE column, and the comparison table repeats it. A
  // gate on any of these would make the pricing page false.
  const pairs = [
    ['FontMatcher', MATCHER, ['copyImport', 'cssExport']],
    ['TypeScale', SCALE, ['currentExport', 'importUrl']],
  ]
  for (const [name, src, exports_] of pairs) {
    const code = stripComments(src)
    for (const symbol of exports_) {
      assert.ok(code.includes(symbol), `${name} no longer builds ${symbol} — the export path changed`)
    }
    // An onClick that copies must not be wrapped in an entitlement test. There
    // is no isPro in these files at all (test 1), so the only way to gate a
    // copy would be to import the modal — which is equally banned here.
    assert.ok(!/openProModal/.test(code),
      `${name} can raise an upgrade modal; every copy and export on it is meant to be free`)
  }
  // And the promise it has to keep.
  //
  // ── CHANGED, and the reason matters more than the strings ───────
  //
  // These two assertions used to pin the words "…, gradients and exports" and
  // "…, type scales and exports". Both sentences were removed from /plans in
  // the pricing-page overhaul, because "and exports" was READ as all nine
  // export formats when four of them are not built and one is Pro-gated. The
  // page was overstating the free tier.
  //
  // What is pinned here instead is the PROPERTY those sentences existed to
  // guarantee, which has not changed and must not: on Free, using these tools
  // is UNLIMITED AND UNMETERED. That is the whole justification for the
  // typography tools having no gate on copy or export, which is what the rest
  // of this test enforces. The quantity promise is intact; only the claim about
  // which FORMATS you get was removed, and formats are not what this test is
  // about.
  //
  // Written as two halves rather than one long literal so a future copy edit
  // fails on the half it actually broke.
  //
  // ── ON /plans ───────────────────────────────────────────────────────────────
  // /plans is the design's Pricing screen. Its Free card is the design's five-line
  // list, and the design's "All thirteen tools, unmetered" lost "unmetered" because Alt
  // Text is one of the thirteen and IS metered. The property survives in the
  // page's answer to "What counts as one generation?", which says it in full:
  // everything but an AI generation is unmetered, type scales by name.
  assert.match(PLANS, /editing palettes, building type scales, exporting a brand kit and everything else in the toolkit are unmetered/,
    'the pricing page no longer promises unmetered use of the palette and typography tools — '
    + 'if that promise is really gone, the ungated copy/export assertions above must be reconsidered too')
  // (The legacy comparison row "Palettes, font pairings, type scales and
  // gradients · Unlimited" went with the legacy table; the design's comparison
  // has no such row, and the promise is pinned once, above, where it is said.)

  // The export promise is now format-specific and is guarded separately, by
  // tests/unit/plans-truth.test.js, against src/config/exportFormats.js — the
  // array that renders the buttons. It is deliberately NOT restated here: this
  // file is about the typography paywall, and a copy of that rule living in two
  // places is how the two drift apart.
  // The ledger states it on its "Same on both plans" row, so it is a claim about
  // both plans at once: Pro does not get more exports, Free does not get fewer.
  assert.match(PLANS, /const SAME_ON_BOTH = `[^`]*CSS from every colour and type tool, plus images of your palettes, tints and status colours, as often as you like/,
    'the page no longer states that the NUMBER of exports is unlimited on Free — '
    + 'that is the half of the export promise this test depends on')
})

test('4 · the tools that build a type system offer a way to keep it', () => {
  // Before this change typography had NO save path — the tools wrote to the
  // working kit and stopped — so "saving is Pro" gated nothing. The affordance
  // existing is half the decision.
  assert.match(MATCHER, /^import SaveTypeSystem from '\.\.\/components\/SaveTypeSystem'$/m,
    'FontMatcher does not mount the save gate')
  // Word-boundaried on purpose: /<SaveTypeSystem/ alone is a PREFIX match and
  // stays green against <SaveTypeSystemRemoved, <SaveTypeSystemStub or any
  // other rename that takes the real control off the page.
  assert.match(MATCHER, /<SaveTypeSystem[\s/>]/, 'FontMatcher imports the save gate but never renders it')
  // Type Scale keeps its save in the tool toolbar: the hook draws no markup, so
  // the page must call it, put a trigger in the toolbar items and mount the panel.
  assert.match(SCALE, /^import \{ useSaveTypeSystemToolbar \} from '\.\.\/hooks\/useSaveTypeSystem'$/m,
    'TypeScale does not use the save gate')
  assert.match(SCALE, /useSaveTypeSystemToolbar\((?:\{|saveOptions\))/, 'TypeScale imports the save gate but never calls it')
  // On phones the same options mount the save control in the dock.
  assert.match(SCALE, /<SaveTypeSystem \{\.\.\.saveOptions\} \/>/, 'TypeScale has no save control in the phone dock')
  assert.match(SCALE, /onClick=\{save\.trigger\}/, 'TypeScale has no toolbar button wired to the save gate')
  assert.match(SCALE, /<SaveTypeSystemPanel[\s/>]/, 'TypeScale never mounts the save menu')
  // Distinct gate ids, so P-001's funnel can say WHICH surface converted rather
  // than reporting one merged number for both tools.
  const ids = [
    /gate="([a-z-]+)"/.exec(MATCHER)?.[1],
    /gate: '([a-z-]+)'/.exec(SCALE)?.[1],
  ]
  assert.deepEqual(ids, ['type-save-font-pair', 'type-save-type-scale'])
})

// ── The gate itself ─────────────────────────────────────────────────────────

test('5 · at the cap there is no save control to reveal', () => {
  // THE ASSERTION THIS FILE EXISTS FOR. The wall must REPLACE the save
  // controls, not sit beside them hidden. Structurally: `quota.atLimit` selects
  // between two arms of one ternary, the wall in the true arm and the input in
  // the false arm — so no render can produce both. Rendered and counted for
  // real in tests/user-sim/51-typography-paywall.spec.js.
  const arms = atCapArms(SAVE)
  assert.ok(arms, 'the at-cap branch is no longer a single ternary on quota.atLimit')

  assert.match(arms.atLimit, /data-testid="type-save-wall"/, 'the at-cap arm does not render the wall')
  assert.ok(!/<input/.test(arms.atLimit), 'the at-cap arm renders an input')
  assert.ok(!/svt-save/.test(arms.atLimit), 'the at-cap arm renders a save button')

  assert.match(arms.under, /<input/, 'the under-cap arm has lost its name field')
  assert.match(arms.under, /svt-save/, 'the under-cap arm has lost its save button')
})

test('6 · the save control is never merely disabled', () => {
  // A disabled button is a client-side suggestion: the handler is still bound,
  // the element is still in the tree, and one attribute removal in devtools
  // brings it back. The gate is absence.
  const code = stripComments(SAVE)
  assert.ok(!/className="[^"]*svt-save[^"]*"[^>]*disabled/.test(code),
    'the save button carries a disabled attribute instead of being absent at the cap')
  assert.ok(!/aria-disabled/.test(code), 'the save gate uses aria-disabled rather than absence')
})

test('7 · no stylesheet rule can hide or reveal a save control', () => {
  // The brand-palette leak was CSS over real values. A rule of the shape
  // `.svt-wall .svt-save{display:none}` would move the gate back into the
  // stylesheet, where it is one toggle from being no gate at all.
  const rules = stripCss(CSS).match(/\.svt-(?:save|input|row)[^{]*\{[^}]*\}/g) || []
  for (const rule of rules) {
    assert.ok(!/display\s*:\s*none/.test(rule), `a stylesheet rule hides a save control: ${rule}`)
    assert.ok(!/visibility\s*:\s*hidden/.test(rule), `a stylesheet rule hides a save control: ${rule}`)
  }
  // And the component's own CSS must exist at all, or the menu ships unstyled.
  assert.match(CSS, /\.svt-menu\{/)
  assert.match(CSS, /\.svt-wall\{/)
})

test('8 · the refusal is re-resolved at commit, not trusted from the render', () => {
  // Belt and braces. The render decides what to DRAW; commit() decides what to
  // DO. If someone later reintroduces a disabled-but-present button, this is
  // the layer that still refuses. A wiring line, so a source assertion.
  const code = stripComments(SAVE)
  assert.match(code, /projectQuota\(projects\.length, projectLimit\)\.atLimit/,
    'commit() no longer re-resolves the quota before saving')
})

// ── The innermost layer, EXECUTED ───────────────────────────────────────────

test('8a · the harness really runs the provider, so nothing below is vacuous', () => {
  const { render } = loadProjectContext({ saved: projects(1) })
  const value = render()
  assert.equal(typeof value.saveProject, 'function', 'the context value has no saveProject')
  assert.equal(value.canSaveProjects, true, 'a signed-in user cannot save at all')
  assert.equal(value.projectLimit, FREE_SAVE_LIMITS.projects, 'the free limit is not the one src/config/plans.js quotes')
  assert.equal(value.projects.length, 1, 'the provider did not read the seeded store')
})

test('8b · ProjectContext.saveProject refuses at the cap, and says how many the plan allows', () => {
  // The colour tools already have this layer; without it the typography wall
  // is a suggestion. `>=` rather than `>`: at exactly the limit there is no
  // slot, and the regex this replaced could not tell the two apart.
  const LIMIT = FREE_SAVE_LIMITS.projects
  const { render, stored, activations } = loadProjectContext({ saved: projects(LIMIT) })
  const value = render()
  assert.equal(value.atProjectLimit, true, 'a full free account does not report itself at the limit')
  assert.throws(() => value.saveProject('One more'),
    new RegExp(`Your ${LIMIT} projects are saved\\.`),
    'a save at the cap went through, or the refusal does not say what the cap is')
  assert.equal(stored().length, LIMIT, 'the refused save still wrote a project')
  assert.deepEqual(activations, [], 'a refused save counted as an activation')
})

test('8c · under the cap the save goes through, is kept, and is the activation moment', () => {
  const LIMIT = FREE_SAVE_LIMITS.projects
  const { render, stored, activations } = loadProjectContext({ saved: projects(LIMIT - 1) })
  const value = render()
  assert.equal(value.atProjectLimit, false)
  const id = value.saveProject('  Editorial system  ')
  assert.ok(id, 'a save under the cap returned no id')
  const kept = stored()
  assert.equal(kept.length, LIMIT, 'the save was not written through to the store')
  assert.equal(kept.at(-1).id, id)
  assert.equal(kept.at(-1).name, 'Editorial system', 'the name is not trimmed')
  assert.deepEqual(activations, [['project', 'save']], 'a genuine first save did not fire the activation event')

  // The slot the save just took is the last one: the very next save refuses.
  assert.throws(() => render().saveProject('And another'), new RegExp(`Your ${LIMIT} projects are saved\\.`))
})

test('8d · a blank project is a container, not work — no activation', () => {
  const { render, activations } = loadProjectContext({ saved: [] })
  render().saveProject('', { blank: true })
  assert.deepEqual(activations, [], 'creating an empty shell was counted as the first real win')
})

test('8d2 · before the account\'s list is read, a device with no copy refuses a new project and writes nothing', () => {
  const { render, stored, activations } = loadProjectContext({ saved: [], read: false })
  let thrown
  try { render().saveProject('Fourth kit') } catch (error) { thrown = error }
  assert.ok(thrown, 'a save went through with the account\'s count unknown')
  assert.equal(thrown.code, 'projects-unknown')
  assert.match(thrown.message, /Still checking your projects/)
  assert.deepEqual(stored(), [], 'a refused save wrote a project')
  assert.deepEqual(activations, [], 'a refused save counted as a first win')
})

test('8d3 · before the account\'s list is read, a device holding a copy counts against that copy', () => {
  const LIMIT = FREE_SAVE_LIMITS.projects
  const room = loadProjectContext({ saved: projects(1), read: false })
  assert.ok(room.render().saveProject('Second kit'), 'a device holding a copy of the account was made to wait')
  assert.equal(room.stored().length, 2)
  const full = loadProjectContext({ saved: projects(LIMIT), read: false })
  assert.throws(() => full.render().saveProject('Fourth kit'), new RegExp(`Your ${LIMIT} projects are saved\\.`))
  assert.equal(full.stored().length, LIMIT, 'nothing is removed or added')
})

// The tests below mount the provider (loadProjectContext's `live`), so the pull effect and the
// effect that resets the read state on sign-out really run.
const PULL_TIMEOUT_MS = 15000
const never = () => new Promise(() => {})
const emptyAccount = () => Promise.resolve({ list: [], tombstones: {}, stored: new Map(), migration: null })

/** Run `body` with timers faked and the mounted provider torn down afterwards. */
async function withMounted(options, body) {
  mock.timers.enable({ apis: ['setTimeout'] })
  const mounted = loadProjectContext({ read: false, ...options })
  try {
    mounted.render()
    await mounted.settle()
    await body(mounted)
  } finally {
    mounted.unmount()
    mock.timers.reset()
  }
}

test('8d4 · signing out and back in as the same account on an empty device makes the count unknown again until the read lands', async () => {
  let reads = 0
  let landSecondRead
  const pull = () => {
    reads += 1
    if (reads === 1) return emptyAccount()
    return new Promise((resolve) => { landSecondRead = () => resolve({ list: projects(1), tombstones: {}, stored: new Map(), migration: null }) })
  }
  await withMounted({ live: { pull }, saved: [] }, async (m) => {
    assert.equal(m.ctx().projectCountKnown, true, 'the first read of the account did not make its count known')
    assert.equal(m.ctx().projectsLoading, false)

    await m.setUser(null)
    await m.setUser(ALICE)
    assert.equal(reads, 2, 'signing back in did not read the account again')
    assert.equal(m.ctx().projectsLoading, true, 'the second sign-in still counted as read')
    assert.equal(m.ctx().projectCountKnown, false, 'the count from the previous sign-in survived the sign-out')
    assert.equal(m.ctx().projectCountPending, true)
    let thrown
    try { m.ctx().saveProject('Fourth kit') } catch (error) { thrown = error }
    assert.equal(thrown?.code, 'projects-unknown', 'a new project was saved before the account was read again')
    assert.deepEqual(m.stored(), [], 'a refused save wrote a project')

    landSecondRead()
    await m.settle()
    assert.equal(m.ctx().projectCountKnown, true)
    assert.equal(m.ctx().projectsLoading, false)
    assert.deepEqual(m.stored().map((p) => p.id), ['p1'], 'the account\'s project was not merged in')
  })
})

test('8d5 · an account read that never answers fails after 15 seconds, and not before', async () => {
  await withMounted({ live: { pull: never }, saved: [] }, async (m) => {
    assert.equal(m.ctx().projectsLoading, true)
    mock.timers.tick(PULL_TIMEOUT_MS - 1)
    await m.settle()
    assert.equal(m.ctx().projectsLoading, true, 'the read gave up before 15 seconds')
    assert.deepEqual(m.reports.failures, [])

    mock.timers.tick(1)
    await m.settle()
    assert.equal(m.ctx().projectsLoading, false, 'a stalled read never reached the failed state')
    assert.equal(m.ctx().projectCountKnown, false, 'a failed read made the count known')
    assert.equal(m.reports.failures.length, 1, 'the stalled read did not report its failure')
    assert.equal(m.reports.failures[0].channel, 'projects')
    assert.equal(m.reports.ok, 0)
    let thrown
    try { m.ctx().saveProject('Fourth kit') } catch (error) { thrown = error }
    assert.equal(thrown?.code, 'projects-unknown')
    assert.match(thrown.message, /couldn’t be checked/, 'the save said it was still checking after the read had failed')
  })
})

test('8d6 · a stalled read that is left by signing out reports nothing when it times out', async () => {
  await withMounted({ live: { pull: never }, saved: [] }, async (m) => {
    await m.setUser(null)
    mock.timers.tick(PULL_TIMEOUT_MS)
    await m.settle()
    assert.deepEqual(m.reports.failures, [], 'a read abandoned at sign-out put a failure on screen')
    assert.equal(m.reports.ok, 0)
  })
})

test('8e · duplicating is a new save and answers to the same cap', () => {
  // A duplicate button that quietly created a fourth project on a
  // three-project plan would be the cap leaking, and the cap is what Pro sells.
  const LIMIT = FREE_SAVE_LIMITS.projects
  const full = loadProjectContext({ saved: projects(LIMIT) })
  assert.throws(() => full.render().duplicateProject('p1'), new RegExp(`Your ${LIMIT} projects are saved\\.`),
    'duplicate at the cap created a project')
  assert.equal(full.stored().length, LIMIT)

  const room = loadProjectContext({ saved: projects(LIMIT - 1) })
  const id = room.render().duplicateProject('p1')
  const kept = room.stored()
  assert.equal(kept.length, LIMIT, 'the duplicate was not written through')
  assert.equal(kept.at(-1).id, id)
  assert.equal(kept.at(-1).name, 'Project 1 copy')
  assert.notEqual(id, 'p1', 'the copy reused the source id')
})

test('8f · Pro has no cap, and the limit comes from the plan rather than the context', () => {
  // The number lives in SubscriptionContext (mirrored from src/config/plans.js).
  // If the provider ever grew its own constant, changing the plan would stop
  // changing the cap — so the plan is varied here and the cap has to follow.
  const pro = loadProjectContext({ plan: PRO, saved: projects(10) })
  const value = pro.render()
  assert.equal(value.projectLimit, Infinity)
  assert.equal(value.atProjectLimit, false, 'a Pro account with ten projects reports itself capped')
  assert.ok(value.saveProject('Eleventh'), 'Pro was refused a save')
  assert.equal(pro.stored().length, 11)

  const wider = loadProjectContext({ plan: { id: 'free', limits: { projects: 5 } }, saved: projects(3) })
  const w = wider.render()
  assert.equal(w.projectLimit, 5, 'the cap ignored the plan')
  assert.equal(w.atProjectLimit, false, 'three of five reports itself at the limit — the cap is hard-coded to three')
  assert.ok(w.saveProject('Fourth'))

  const unlimited = loadProjectContext({ plan: { id: 'free' }, saved: projects(3) })
  assert.equal(unlimited.render().projectLimit, Infinity, 'a plan with no limits block is treated as capped')
})

test('9 · saving needs an account, not a subscription', () => {
  // The colour tools are explicit that saving is FREE and only needs somewhere
  // to save to (PaletteBuilder: requireLogin('save this palette', { free: true });
  // IconLibrary: "Saving is FREE - it just needs an account"). A signed-out
  // visitor who clicks Save must meet a login prompt, never a paywall.
  const code = stripComments(SAVE)
  // The options are matched as a SET rather than as one exact literal. This
  // read `{ free: true }` character for character and went red
  // for a change that strengthened the very thing it was protecting: adding
  // `signup: true`, so a visitor with no account meets the create-account form
  // instead of "Log in to continue" at the moment they first try to keep their
  // work. What matters is which flags are on, not the order they are written.
  const opts = /requireLogin\(`save \$\{label\}`, \{([^}]*)\}\)/.exec(code)?.[1]
  assert.ok(opts, 'the save trigger no longer opens a login prompt for `save ${label}`')
  assert.match(opts, /free:\s*true/,
    'the save trigger no longer opens the FREE login prompt')
  assert.match(opts, /signup:\s*true/,
    'the save trigger greets somebody with no account with "Log in to continue" — '
    + 'this branch only runs for a visitor who cannot save, so signed out means no account')
  // The Pro modal is reachable only from the cap, never from being signed out.
  const triggerBody = /const trigger = useCallback\(async \(\) => \{([\s\S]*?)\}, \[/.exec(code)?.[1]
  assert.ok(triggerBody, 'the save trigger changed shape')
  assert.ok(!/openProModal|raiseWall/.test(triggerBody),
    'clicking Save while signed out raises the paywall instead of the login prompt')

  // And the innermost layer agrees, EXECUTED: signed out, the context refuses
  // with a sign-in message — on the Pro plan as much as on Free — and reports
  // that saving is not available at all rather than that the cap is reached.
  for (const plan of [FREE, PRO]) {
    const value = loadProjectContext({ user: null, plan }).render()
    assert.equal(value.canSaveProjects, false, `${plan.id}: signed out reports it can save`)
    assert.equal(value.projects.length, 0)
    assert.throws(() => value.saveProject('Anything'), /Sign in/,
      `${plan.id}: a signed-out save was refused for the wrong reason, or not refused`)
  }
})

test('10 · the allowance stays quiet until it is worth knowing', () => {
  // P-003: the free tier is a foot in the door, and a counter that starts on
  // the first project turns it into a meter. projectQuota owns that judgement
  // and is pinned exhaustively in project-quota.test.js; this only checks the
  // view actually defers to it rather than always rendering the count.
  const code = stripComments(SAVE)
  assert.match(code, /\{quota\.shouldTell && \(/,
    'the allowance line is no longer conditioned on quota.shouldTell')
})

test('11 · the wall says the work is safe, and offers a free way out', () => {
  // The same two jobs Projects.jsx does at the cap. A wall that only sells is
  // how a paid edge reads as the product breaking.
  assert.match(SAVE, /Your \{quota\.used\} /)
  assert.doesNotMatch(SAVE, /used all/, 'the wall blames the person for the limit')
  assert.match(SAVE, /free a slot/, 'the wall offers no route that does not involve paying')
  // The overwrite list must survive INTO the wall: at the cap the new slot is
  // withheld, the work is not.
  const arms = atCapArms(SAVE)
  assert.ok(arms, 'the at-cap branch changed shape')
  const afterTernary = SAVE.slice(SAVE.indexOf('{recent.length > 0 &&'))
  assert.ok(!/recent\.length/.test(arms.atLimit),
    'the overwrite list moved inside the at-cap arm; it must be common to both')
  assert.match(afterTernary, /svt-item/, 'the overwrite list is gone')
})

const account = (list) => ({ list, tombstones: {}, stored: new Map(), migration: null })
const offline = () => Promise.reject(Object.assign(new Error('offline'), { code: 'unavailable' }))
const names = (list) => Array.from(list, (p) => p.name)

test('12a · a project another tab saves shows in this one', async () => {
  await withMounted({ live: { pull: never }, saved: projects(1) }, async (m) => {
    m.store.set('vs-projects', JSON.stringify({ [ALICE_KEY]: projects(2) }))
    await m.fire('storage', { key: 'vs-projects', newValue: m.store.get('vs-projects') })
    assert.deepEqual(names(m.ctx().projects), ['Project 1', 'Project 2'])
  })
})

test('12b · a read retried from the notice and finished after sign-out writes nothing', async () => {
  let reads = 0
  let land
  const pull = () => {
    reads += 1
    if (reads === 1) return offline()
    return new Promise((resolve) => { land = () => resolve(account(projects(2))) })
  }
  await withMounted({ live: { pull }, saved: [] }, async (m) => {
    m.reports.failures[0].retry()
    await m.settle()
    await m.setUser(null)
    m.store.delete('vs-projects')
    land()
    await m.settle()
    assert.equal(m.store.has('vs-projects'), false, 'the signed-out account was written back to this browser')
    assert.equal(m.reports.ok, 0)
  })
})

test('12c · edits made before the first read go up once the browser is back online', async () => {
  let reads = 0
  const pull = () => { reads += 1; return reads === 1 ? offline() : Promise.resolve(account([])) }
  await withMounted({ live: { pull }, saved: projects(1) }, async (m) => {
    m.ctx().renameProject('p1', 'Renamed offline')
    await m.settle()
    await m.fire('online')
    mock.timers.tick(1200)
    await m.settle()
    assert.deepEqual(names(m.written.at(-1) || []), ['Renamed offline'])

    await m.fire('online')
    assert.equal(reads, 2, 'an account already read was read again')
    m.unmount()
    assert.equal(m.listening('online'), 0, 'the online listener was left behind')
  })
})

test('12d · the failure message does not claim a refused write is saved', async () => {
  await withMounted({ live: { pull: offline }, saved: projects(1) }, async (m) => {
    assert.match(m.reports.failures[0].message, /Everything is still saved on this device/)
    m.disk.full = true
    m.ctx().renameProject('p1', 'Only in this tab')
    await m.settle()
    m.reports.failures[0].retry()
    await m.settle()
    const { message } = m.reports.failures.at(-1)
    assert.doesNotMatch(message, /Everything is still saved/)
    assert.match(message, /Some changes couldn’t be saved in this browser\. Keep this tab open until they reach your account\./)
  })
})

test('12e · signing out drops refused changes when nothing was ever stored', async () => {
  await withMounted({ live: { pull: () => Promise.resolve(account([])) }, saved: [] }, async (m) => {
    m.store.delete('vs-projects')
    m.disk.full = true
    m.ctx().saveProject('Held only')
    await m.settle()
    assert.deepEqual(names(m.ctx().projects), ['Held only'])
    await m.setUser(null)
    m.disk.full = false
    await m.setUser(ALICE)
    assert.deepEqual(names(m.ctx().projects), [], 'the refused change outlived the sign-out')
  })
})

// SaveRefusal reads the count out of the refusal, so the two have to agree for
// any count: one project, and an account holding more than its plan allows.
test('8g · a refused save still reads as the cap for one project and for more than the limit', () => {
  const src = fs.readFileSync(new URL('../../src/components/SaveRefusal.jsx', import.meta.url), 'utf8')
  const found = src.match(/message\.match\(\/(.+?)\/\)/)
  assert.ok(found, 'SaveRefusal no longer reads the count from the message')
  const reads = new RegExp(found[1])
  const over = FREE_SAVE_LIMITS.projects + 2
  for (const [limit, held, words] of [
    [1, 1, 'Your 1 project is saved.'],
    [FREE_SAVE_LIMITS.projects, over, `Your ${over} projects are saved.`],
  ]) {
    const { render } = loadProjectContext({ plan: { id: 'free', limits: { projects: limit } }, saved: projects(held) })
    let message = ''
    try { render().saveProject('One more') } catch (error) { message = error.message }
    assert.ok(message.startsWith(words), message)
    assert.equal(message.match(reads)?.[1], String(held), 'the replace option would not show')
  }
})

// ── What the answer to a save does here ──
const sayNow = () => syncStatus.getSyncState().first
const PUSHED_MS = 1500
/** The provider with one project, read and level with the account; `answer` is what the next saves say. */
async function withSaves(answer, body) {
  syncStatus.resetSyncStatus()
  const live = { status: true, pull: async () => account(projects(1)), write: async () => ({ ok: true }) }
  await withMounted({ live, saved: projects(1) }, async (m) => {
    const pass = async (ms) => { mock.timers.tick(ms); await m.settle(); await m.settle() }
    await pass(1300)
    await pass(PUSHED_MS)
    live.write = answer
    await body({ ...m, pass, live })
  })
  syncStatus.resetSyncStatus()
}
const gone = { list: [], tombstones: { p1: '2099-01-01T00:00:00.000Z' } }

test('13a · a project deleted elsewhere while this device was offline is named once the save gets through', async () => {
  await withSaves(async () => ({ ok: false, reason: 'offline' }), async (m) => {
    m.ctx().renameProject('p1', 'Wharf')
    await m.settle()
    await m.pass(PUSHED_MS)
    assert.equal(sayNow()?.level, 'error')
    m.live.write = async () => ({ ok: true, settled: gone })
    await m.fire('online', {})
    await m.pass(10)
    assert.deepEqual(names(m.ctx().projects), [])
    assert.equal(sayNow()?.level, 'notice')
    assert.match(sayNow().message, /Wharf/)
  })
})

for (const [device, saved] of [['with', projects(1)], ['without', null]]) {
  test(`12f · a read keeps its answer only for the visit that asked, on a device ${device} saved projects`, async () => {
    const answers = []
    const pull = () => new Promise((resolve) => { answers.push(() => resolve(account(projects(2)))) })
    await withMounted({ live: { pull }, saved: saved || [] }, async (m) => {
      const local = { getItem: (k) => m.store.get(k) ?? null, setItem: (k, v) => m.store.set(k, v), removeItem: (k) => m.store.delete(k) }
      if (!saved) m.store.delete('vs-projects')
      clearAtSignOut({ local, uid: ALICE.uid, workIsSafeToLose: true })
      answers[0]()
      await m.settle()
      assert.doesNotMatch(m.store.get('vs-projects') || '', /p1|p2/)
      await m.setUser(null)
      mock.timers.tick(5000)
      await m.settle()
      assert.equal(answers.length, 1, 'a signed-out tab read the account again')
      assert.doesNotMatch(m.store.get('vs-projects') || '', /p1|p2/)
    })
  })
}

test('12g · a tab that is still signed in reads its projects again', async () => {
  const answers = []
  const pull = () => new Promise((resolve) => { answers.push(() => resolve(account(projects(2)))) })
  await withMounted({ live: { pull }, saved: [] }, async (m) => {
    m.store.set('vs-signed-out', 'x')
    answers[0]()
    await m.settle()
    assert.equal(m.ctx().projectsLoading, true)
    mock.timers.tick(3000)
    await m.settle()
    assert.equal(answers.length, 2)
    answers[1]()
    await m.settle()
    assert.deepEqual(names(m.ctx().projects), ['Project 1', 'Project 2'])
    assert.equal(m.ctx().projectsLoading, false)
  })
})

test('12h · a read begun after the visit ended keeps nothing', async () => {
  let reads = 0
  const pull = () => { reads += 1; return reads === 1 ? offline() : Promise.resolve(account(projects(2))) }
  await withMounted({ live: { pull }, saved: [] }, async (m) => {
    m.store.set('vs-signed-out', 'x')
    m.store.delete('vs-projects')
    await m.fire('online', {})
    await m.settle()
    assert.equal(reads, 2)
    assert.doesNotMatch(m.store.get('vs-projects') || '', /p1|p2/)
  })
})

test('12i · an edit made while a tab waits to read again is kept and sent', async () => {
  const answers = []
  const pull = () => new Promise((resolve) => { answers.push(() => resolve(account(projects(1)))) })
  await withMounted({ live: { pull }, saved: projects(1) }, async (m) => {
    m.store.set('vs-signed-out', 'x')
    answers[0]()
    await m.settle()
    m.ctx().renameProject('p1', 'Wharf')
    await m.settle()
    mock.timers.tick(3000)
    await m.settle()
    for (const answer of answers.slice(1)) answer()
    await m.settle()
    mock.timers.tick(5000)
    await m.settle()
    assert.equal(m.ctx().projects[0].name, 'Wharf')
    assert.equal(m.written.at(-1)?.[0].name, 'Wharf')
  })
})

test('13b · a save answered after another tab signed out puts nothing back in this browser', async () => {
  let answer
  await withSaves((_uid, list) => new Promise((resolve) => { answer = () => resolve({ ok: true, settled: { list, tombstones: {} } }) }), async (m) => {
    m.ctx().renameProject('p1', 'Wharf')
    await m.settle()
    await m.pass(PUSHED_MS)
    for (const key of ['vs-projects', 'vs-project-tombstones']) {
      m.store.delete(key)
      await m.fire('storage', { key, newValue: null })
    }
    answer()
    await m.pass(10)
    assert.doesNotMatch(m.store.get('vs-projects') || '', /Wharf|p1/)
  })
})

test('13c · deleting a project whose own save is still on its way is not news from another device', async () => {
  let answer
  await withSaves((_uid, list) => new Promise((resolve) => { answer = () => resolve({ ok: true, settled: { list, tombstones: {} } }) }), async (m) => {
    m.ctx().renameProject('p1', 'Wharf')
    await m.settle()
    await m.pass(PUSHED_MS)
    m.ctx().deleteProject('p1')
    await m.settle()
    answer()
    await m.pass(10)
    assert.deepEqual(names(m.ctx().projects), [])
    assert.equal(sayNow(), null)
  })
})

test('13d · a message naming a project leaves with the account it is about', async () => {
  await withSaves(async () => ({ ok: true, settled: gone }), async (m) => {
    m.ctx().renameProject('p1', 'Wharf')
    await m.settle()
    await m.pass(PUSHED_MS)
    assert.match(sayNow()?.message || '', /Wharf/)
    await m.setUser(null)
    assert.equal(sayNow(), null)
  })
})

test('13e · news waits behind a failure and shows when that clears or is dismissed', () => {
  const { reportSyncNotice, reportSyncFailure, reportSyncOk, dismissSyncEntry, resetSyncStatus } = syncStatus
  for (const clear of [reportSyncOk, dismissSyncEntry]) {
    for (const order of [['news', 'failure'], ['failure', 'news']]) {
      resetSyncStatus()
      for (const what of order) (what === 'news' ? reportSyncNotice : reportSyncFailure)('projects', what)
      assert.equal(sayNow().message, 'failure')
      clear('projects')
      assert.deepEqual([sayNow().level, sayNow().message], ['notice', 'news'])
      dismissSyncEntry('projects')
      assert.equal(sayNow(), null)
    }
  }
})
