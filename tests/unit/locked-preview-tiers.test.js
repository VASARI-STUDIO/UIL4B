// Three rungs, not two — and the cap that makes the third one real.
//
// The tiers: signed-out visitors get the first few items in the galleries,
// signed-in users get ten, and paid users get everything. tests/unit/locked-library-tease
// .test.js already proves the OLD half of this gate: that a locked row's payload
// never reaches a preview, and that only an exact `true` opens it. This file
// proves the new half, and the new half is where the danger is:
//
//   A COUNT IS NOT A GATE IF THE USER OWNS THE ORDER. That is the exact defect
//   this repo has already paid for once — the prompt library locked everything
//   past the twelfth of the FILTERED list, so typing a phrase only a locked
//   prompt contained brought it back at index 0, unlocked. A tier cap is a
//   count, so shipping one without pinning WHAT it counts down would rebuild
//   that bug with a nicer name.
//
// So the assertions below are about three things and nothing else:
//   1. the numbers are the agreed ones, and the ladder only ever climbs on an
//      exact `true`;
//   2. the cap is applied to the CANONICAL library, inside the splitter, before
//      any control on the page can reach the data;
//   3. what the pages then SAY about the withheld rows is arithmetic on the
//      split, never a literal — a wall that lies about its own size is the
//      cheapest possible way to lose trust.
//
// Source assertions strip comments first, because a comment that still names an
// old shape would let a test pass on prose.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {
  splitLockedLibrary,
  accountTierGain,
  galleryLimit,
  galleryTier,
  freeOpens,
  tierSentence,
  GALLERY_TIER_LIMITS,
} from '../../src/utils/lockedPreview.js'
import { LIBRARY_PALETTES } from '../../api/_lib/library/paletteLibrary.js'
import { GALLERY_GRADIENTS } from '../../api/_lib/library/gradientGallery.js'
import { COMMUNITY_PROMPTS } from '../../api/_lib/library/communityPrompts.js'
import { BRAND_PALETTES } from '../../api/_lib/library/brandPalettes.js'
import { LIBRARY_TOTALS } from '../../src/data/libraryTotals.js'
import { GALLERY_GATE_COPY, libraryGateCopy } from '../../src/data/galleryGateCopy.js'
import { stripJs as stripComments } from '../helpers/strip-comments.js'
import { standinPalettes, standinGradients, STANDIN_COLOURS } from '../../src/utils/gateStandins.js'

const read = (rel) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8')

const PAGES = {
  palettes: 'src/pages/PaletteGallery.jsx',
  gradients: 'src/pages/GradientGallery.jsx',
  prompts: 'src/pages/PromptLibrary.jsx',
}

// The three gated libraries and the predicate each one gates on. `isOpen` is
// copied from the page deliberately rather than imported: if a page changes its
// predicate, these expectations should stop matching and be re-decided, not
// follow along silently.
const LIBRARIES = [
  { name: 'palettes', items: LIBRARY_PALETTES, isOpen: (p) => p.pro !== true },
  { name: 'gradients', items: GALLERY_GRADIENTS, isOpen: () => true },
  { name: 'prompts', items: COMMUNITY_PROMPTS, isOpen: (p) => p.free === true },
]

const preview = (item) => ({ id: item.id, label: item.name, slots: 3 })

// ── 0. The fixtures discriminate ────────────────────────────────────────────

test('every gated library is bigger than the caps, or these assertions are vacuous', () => {
  // The caps are 12 and 40 now, and the prompt library (20 rows, 10 flagged free) is
  // smaller than both, so the guard applies only to libraries that are bigger than
  // the caps. Palettes and gradients must still be bigger: they are the positive
  // controls, and if either shrinks below a cap the test fails rather than going quiet.
  const bigger = []
  for (const { name, items, isOpen } of LIBRARIES) {
    const eligible = items.filter(isOpen).length
    if (items.length <= GALLERY_TIER_LIMITS.free || eligible <= GALLERY_TIER_LIMITS.anonymous) continue
    bigger.push(name)
    assert.ok(items.length > GALLERY_TIER_LIMITS.free, `${name} is no bigger than the free cap`)
    assert.ok(eligible > GALLERY_TIER_LIMITS.anonymous, `${name} would not feel the anonymous cap`)
  }
  assert.ok(bigger.includes('palettes') && bigger.includes('gradients'),
    `palettes and gradients must exceed the caps for the cap assertions to mean anything (checked: ${bigger})`)
})

// ── 1. The numbers, and the ladder ──────────────────────────────────────────

test('the tier limits are the ones the founder set: a signed-out cap of 12, 40, everything', () => {
  // The free and Pro rungs are pinned as literals on purpose. These are a
  // PRICING decision, not an implementation detail, so changing one has to be a
  // deliberate edit to a test that says so. The signed-out cap is read from
  // GALLERY_TIER_LIMITS everywhere else in this file, so it is asserted here
  // only as a whole number the ladder climbs from.
  assert.ok(Number.isInteger(GALLERY_TIER_LIMITS.anonymous) && GALLERY_TIER_LIMITS.anonymous > 0,
    'a signed-out visitor gets a few, as a whole number')
  assert.equal(GALLERY_TIER_LIMITS.anonymous, 12, 'a signed-out visitor gets twelve')
  assert.equal(GALLERY_TIER_LIMITS.free, 40, 'a free account gets forty')
  assert.equal(GALLERY_TIER_LIMITS.pro, Infinity, 'a paid account gets all of it')
  assert.ok(GALLERY_TIER_LIMITS.anonymous < GALLERY_TIER_LIMITS.free,
    'the ladder must climb — an account that opens no more than no account is not a rung')
})

test('the ladder only ever climbs on an exact true', () => {
  // undefined is the case that matters: it is what BOTH lookups return while
  // they are still resolving, and a gate that opens during a load is a gate
  // anyone can win by being fast.
  for (const value of [undefined, null, false, 0, 1, 'true', 'yes', {}, []]) {
    assert.equal(galleryTier({ isPro: value, signedIn: value }), 'anonymous',
      `isPro/signedIn ${JSON.stringify(value)} climbed a rung it had not earned`)
  }
  assert.equal(galleryTier({ isPro: false, signedIn: true }), 'free')
  assert.equal(galleryTier({ isPro: true, signedIn: false }), 'pro', 'entitlement outranks the session')
  assert.equal(galleryTier({}), 'anonymous', 'no answer at all is the bottom rung')
  assert.equal(galleryTier(), 'anonymous', 'not even an argument is the bottom rung')
})

test('an unknown tier gets the tightest cap, not the loosest', () => {
  // A typo or a rung somebody adds and forgets to wire must show LESS.
  for (const tier of ['team', 'trial', '', undefined, null]) {
    assert.equal(galleryLimit(tier), GALLERY_TIER_LIMITS.anonymous, `galleryLimit(${tier}) opened too much`)
  }
  assert.equal(galleryLimit('pro'), Infinity)
  assert.equal(galleryLimit('free'), 40)
})

// ── 2. The cap, applied where the data is produced ──────────────────────────

test('each rung opens exactly min(cap, eligible) rows of each library', () => {
  for (const { name, items, isOpen } of LIBRARIES) {
    const eligible = items.filter(isOpen).length
    for (const tier of ['anonymous', 'free', 'pro']) {
      const { open, remaining } = splitLockedLibrary(items, {
        unlocked: tier === 'pro',
        isOpen,
        preview,
        limit: galleryLimit(tier),
      })
      const expected = tier === 'pro' ? items.length : Math.min(galleryLimit(tier), eligible)
      assert.equal(open.length, expected, `${name} at the ${tier} rung opened ${open.length}, expected ${expected}`)
      assert.equal(remaining, items.length - open.length,
        `${name} at the ${tier} rung mis-states how many rows are withheld`)
    }
  }
})

test('the cap counts down the list it was given, from the top', () => {
  // The open set is the FIRST n eligible rows of the caller's array. That is
  // what makes "hand in the canonical library" a meaningful instruction: the
  // answer is a property of the data file's order, which an author controls,
  // and not of any control a reader can press.
  const { open } = splitLockedLibrary(LIBRARY_PALETTES, {
    unlocked: false,
    isOpen: (p) => p.pro !== true,
    preview,
    limit: 3,
  })
  assert.deepEqual(
    open.map((p) => p.id),
    LIBRARY_PALETTES.filter((p) => p.pro !== true).slice(0, 3).map((p) => p.id),
    'the cap did not take the first three eligible rows in library order',
  )
})

test('WHICH list the cap is given decides the answer — the reason the source assertion below exists', () => {
  // The Prompt Library's Sort control, simulated at the splitter. "Newest"
  // reverses the library; if that reversed array were what the gate saw, three
  // DIFFERENT prompts would fall open, and a visitor could collect six out of a
  // three-prompt allowance by toggling one control.
  //
  // This is the fixture for the source assertion further down: it establishes
  // that handing over a view instead of the library is a real disclosure and
  // not a stylistic preference. Sorting the OPEN set afterwards, which is what
  // the page now does, cannot reach the boundary at all.
  const gate = { unlocked: false, isOpen: (p) => p.free === true, preview, limit: 3 }
  const ids = (list) => list.map((p) => p.id).sort()
  const canonical = splitLockedLibrary(COMMUNITY_PROMPTS, gate).open
  const reversed = splitLockedLibrary([...COMMUNITY_PROMPTS].reverse(), gate).open
  assert.equal(canonical.length, 3, 'the cap did not bite — the rest of this test is vacuous')
  assert.notDeepEqual(ids(reversed), ids(canonical),
    'reordering the input did not change the open set, so this suite cannot see the defect it was written for')
  // And the harmless half: re-ordering what the gate RETURNED moves nothing.
  const popular = [...canonical].sort((a, b) => (b.saves || 0) - (a.saves || 0))
  assert.deepEqual(ids(popular), ids(canonical), 'sorting the open set changed which prompts are open')
})

test('the flag still dominates: no cap, however wide, opens a locked row', () => {
  // The cap narrows the free tier and can never widen it. A prompt that never
  // declared `free: true` is locked at every rung below Pro, which is the
  // fail-closed default the data file relies on.
  const { open } = splitLockedLibrary(COMMUNITY_PROMPTS, {
    unlocked: false,
    isOpen: (p) => p.free === true,
    preview,
    limit: 9999,
  })
  assert.ok(open.length > 0, 'nothing opened — this assertion would be vacuous')
  assert.ok(open.every((p) => p.free === true), 'a cap wide enough to reach them opened flag-locked prompts')
  assert.equal(open.length, COMMUNITY_PROMPTS.filter((p) => p.free === true).length)
})

test('a cap that arrives broken shows nothing, not everything', () => {
  // Same reflex as `unlocked`: a limit that is null, unparseable or negative is
  // an unanswered question, and an unanswered question locks. Infinity is the
  // only way to ask for no cap at all, and it is the default.
  for (const limit of [null, NaN, -1, -50, 'ten', {}]) {
    const { open, remaining } = splitLockedLibrary(LIBRARY_PALETTES, {
      unlocked: false,
      isOpen: (p) => p.pro !== true,
      preview,
      limit,
    })
    assert.equal(open.length, 0, `limit ${JSON.stringify(limit)} opened ${open.length} rows`)
    assert.equal(remaining, LIBRARY_PALETTES.length, 'a closed gate must still count the whole library')
  }
})

test('with no limit the splitter behaves exactly as the two-tier callers expect', () => {
  // PaletteBuilder's brands panel and any other flag-only gate pass no `limit`.
  // They must be untouched by this change: every free brand open, every paid
  // one withheld.
  const { open, remaining } = splitLockedLibrary(BRAND_PALETTES, {
    unlocked: false,
    isOpen: (b) => b.free === true,
    preview: (b) => ({ id: b.id, label: b.name, slots: b.colors.length }),
  })
  const free = BRAND_PALETTES.filter((b) => b.free === true)
  assert.equal(open.length, free.length, 'the default limit narrowed a caller that asked for no cap')
  assert.equal(remaining, BRAND_PALETTES.length - free.length)
  // The free brand set (seven rows) is now smaller than both caps, so it cannot tell
  // "no cap" from a cap on its own; the wide library below carries that check.
  // Checked again on a library BIGGER than the free cap, which is the only way
  // to tell "no cap" apart from "the free cap": the brand list has seven free
  // rows, so a default of forty would look identical there and this test would
  // pass on a module that had silently started metering every caller.
  const wide = splitLockedLibrary(LIBRARY_PALETTES, {
    unlocked: false,
    isOpen: (p) => p.pro !== true,
    preview,
  })
  const eligible = LIBRARY_PALETTES.filter((p) => p.pro !== true).length
  assert.ok(eligible > GALLERY_TIER_LIMITS.free, 'the palette library no longer exceeds the free cap')
  assert.equal(wide.open.length, eligible, 'a caller that passed no limit was capped anyway')
})

// ── 3. The rows the cap withholds are withheld like any other ───────────────

test('a row the CAP withholds leaks no more than a row the flag withholds', () => {
  // The overflow is teased from the same sanitiser. A careless mapper handing
  // over the payload must be stripped here too — the cap must not become a
  // second, softer class of locked row.
  const { locked } = splitLockedLibrary(LIBRARY_PALETTES, {
    unlocked: false,
    isOpen: (p) => p.pro !== true,
    preview: (p) => ({ id: p.id, label: p.name, slots: p.colors.length, colors: p.colors, text: 'secret' }),
    limit: 3,
  })
  assert.ok(locked.length > 0, 'nothing was teased — this assertion would be vacuous')
  const serialised = JSON.stringify(locked).toUpperCase()
  // The teased rows here are the CAPPED ones — free-tier palettes, not paid
  // brands — so their own hexes are the oracle.
  const withheld = LIBRARY_PALETTES.filter((p) => p.pro !== true).slice(3, 6)
  for (const palette of withheld) {
    for (const hex of palette.colors) {
      assert.ok(!serialised.includes(hex.toUpperCase()), `a capped preview leaked ${hex}`)
      assert.ok(!serialised.includes(hex.toUpperCase().slice(1)), `a capped preview leaked ${hex} without its hash`)
    }
  }
  assert.ok(!JSON.stringify(locked).includes('secret'), 'the whitelist let an unlisted key through under a cap')
})

test('the tease is drawn from the next rows, so it reads as the library continuing', () => {
  const { locked } = splitLockedLibrary(LIBRARY_PALETTES, {
    unlocked: false,
    isOpen: (p) => p.pro !== true,
    preview: (p) => ({ id: p.id, label: p.name, slots: p.colors.length }),
    limit: 10,
  })
  const next = LIBRARY_PALETTES.filter((p) => p.pro !== true).slice(10, 13).map((p) => p.id)
  assert.deepEqual(locked.map((p) => p.id), next,
    'the placeholders are not the rows immediately past the cap')
})

test('eligible is a fact about the library and never a row', () => {
  const { eligible } = splitLockedLibrary(COMMUNITY_PROMPTS, {
    unlocked: false,
    isOpen: (p) => p.free === true,
    preview,
    limit: 3,
  })
  assert.equal(eligible, COMMUNITY_PROMPTS.filter((p) => p.free === true).length,
    'eligible must count every row that passes the flag, cap or no cap')
  assert.equal(typeof eligible, 'number', 'eligible is a count, not a list')
})

// ── 4. The honest number on the signed-out wall ─────────────────────────────

test('accountTierGain says how many more an ACCOUNT opens, never how many Pro opens', () => {
  // The untruth this prevents: a signed-out visitor told "another 98 with Pro"
  // when seven of those arrive with a free account that costs nothing.
  assert.equal(accountTierGain({ tier: 'anonymous', eligible: 71, shown: 3 }), 37)
  assert.equal(accountTierGain({ tier: 'anonymous', eligible: 71, shown: 12 }), 28)
  assert.equal(accountTierGain({ tier: 'anonymous', eligible: 20, shown: 12 }), 8)
  // Never more than exists. A library with five eligible rows cannot promise
  // seven more.
  assert.equal(accountTierGain({ tier: 'anonymous', eligible: 5, shown: 3 }), 2)
  assert.equal(accountTierGain({ tier: 'anonymous', eligible: 3, shown: 3 }), 0)
  // Never negative, whatever arithmetic arrives.
  assert.equal(accountTierGain({ tier: 'anonymous', eligible: 2, shown: 9 }), 0)
  // Zero above the bottom rung: from there the next step is Pro, and the Pro
  // wall states the true remaining count itself. Asserted with a gap the
  // arithmetic alone would fill — `shown: 3` at the free rung — because
  // `shown: 10` returns zero either way, so it cannot tell a rung check from a
  // coincidence.
  assert.equal(accountTierGain({ tier: 'free', eligible: 71, shown: 3 }), 0,
    'a signed-in viewer was offered an account they already have')
  assert.equal(accountTierGain({ tier: 'free', eligible: 71, shown: 10 }), 0)
  assert.equal(accountTierGain({ tier: 'pro', eligible: 71, shown: 101 }), 0)
  assert.equal(accountTierGain(), 0, 'no answer at all promises nothing')
})

test('the three libraries add up at every rung', () => {
  // The arithmetic each wall prints, checked against the data: what is shown,
  // plus what an account adds, plus what only Pro opens, is the whole library.
  for (const { name, items, isOpen } of LIBRARIES) {
    const eligible = items.filter(isOpen).length
    const { open, remaining } = splitLockedLibrary(items, {
      unlocked: false, isOpen, preview, limit: GALLERY_TIER_LIMITS.anonymous,
    })
    const adds = accountTierGain({ tier: 'anonymous', eligible, shown: open.length })
    assert.equal(open.length + adds, Math.min(GALLERY_TIER_LIMITS.free, eligible),
      `${name}: what a signed-out visitor is promised does not equal what the free rung actually opens`)
    assert.equal(open.length + remaining, items.length, `${name}: the counts do not sum to the library`)
  }
})

// ── 5. The pages are wired to it, and their counts are derived ──────────────

test('every gated gallery derives its rung and passes that rung as the cap', () => {
  for (const [name, file] of Object.entries(PAGES)) {
    const src = stripComments(read(file))
    assert.ok(/galleryTier\(\{\s*isPro:\s*ready,\s*signedIn:/.test(src),
      `${name} must derive its rung from galleryTier(isPro: ready, signedIn)`)
    assert.ok(/limit:\s*galleryLimit\(tier\)/.test(src),
      `${name} must hand the rung's cap to splitLockedLibrary`)
    // The cap alone is not the gate. `unlocked` stays an exact identity check,
    // so Pro is answered before any counting happens.
    assert.ok(/const ready = pro\.status === 'ready'/.test(src), `${name} must derive ready from an exact status === 'ready'`)
    assert.ok(/unlocked:\s*ready\b/.test(src), `${name} must still gate on the server's full set having arrived`)
  }
})

test('the prompt gate is handed the library, not the view of it the reader built', () => {
  // THE REGRESSION THIS EXISTS FOR. Before the tier cap, this call was given
  // `sortedCommunity` — the list AFTER the Sort control had reordered it. A
  // flag-only gate did not care. A COUNTED gate would: flipping Sort to Newest
  // reverses the array, hands the cap a different first three, and three more
  // prompts fall open. The splitter must see COMMUNITY_PROMPTS, and the sort
  // must run on what it returned.
  const src = stripComments(read(PAGES.prompts))
  assert.ok(/const communityRows = pro\.items \?\? COMMUNITY_PROMPT_ROWS/.test(src),
    'the canonical rows must be the server list or the bundle whole list, in order')
  assert.ok(/splitLockedLibrary\(communityRows,/.test(src),
    'the splitter must be given the canonical prompt library')
  assert.ok(!/splitLockedLibrary\(sorted/.test(src),
    'the splitter is being given a sorted view — the Sort control can move the gate')
  // The sort now runs inside the list memo, over the split's open rows only
  // (`open = base.filter(openIds.has)`, then `[...open].sort(`). It must stay
  // after the split, and it must sort the open rows, never the canonical list.
  const split = src.indexOf('splitLockedLibrary(')
  const sort = src.indexOf('[...open].sort(')
  assert.ok(split > -1 && sort > -1, 'the page no longer splits then sorts — re-read this test')
  assert.ok(split < sort, 'the sort runs before the gate — the reader owns the boundary again')
  assert.ok(/let open = base\.filter\(\(p\) => openIds\.has\(p\.id\)\)/.test(src),
    'the list must take its open rows from the split (openIds), not from the unfiltered category')
  assert.ok(!/\[\.\.\.communityRows\]\.sort\(/.test(src), 'the canonical library is being sorted in place of the open rows')
})

test('the gradient gallery filters and searches the split output, closing its hex oracle', () => {
  // The gradient haystack indexes every stop's hex, so filtering the FULL
  // collection would let a signed-out visitor confirm a withheld gradient's
  // colours by typing them — and read its name out of the result.
  const src = stripComments(read(PAGES.gradients))
  // The count now runs over the whole library, so the guard moves into
  // countGallery: the full filter (hex haystack included) is its matchOpen, run
  // over split.open only, and every locked row goes through the public matcher.
  assert.ok(/countGallery\(rows, split, \{/.test(src), 'the search must be counted by countGallery over the split')
  assert.ok(/matchPublic:\s*gradientPublicMatch\(/.test(src), 'locked rows must be matched on public facets only')
  assert.ok(/matchOpen:[\s\S]*?s\.color/.test(src), 'the hex haystack must live in matchOpen, which only sees open rows')
  assert.ok(!/GALLERY_GRADIENTS\.filter\(/.test(src), 'the full collection must not be the filter source')
  const counts = stripComments(read('src/utils/galleryCounts.js'))
  assert.ok(/split\.open\.filter\(matchOpen\)/.test(counts), 'matchOpen must run over the open rows only')
  assert.ok(!/row\.stops/.test(counts), 'the public matcher must never read a locked row\'s stops')
})

test('no wall writes a tier number as a literal', () => {
  // Same rule the Pro walls already follow: a hard-coded "another 7" goes stale
  // the moment a row is added, and the cap makes these numbers move more often
  // than the library does.
  for (const [name, file] of Object.entries(PAGES)) {
    if (name === 'prompts') continue
    const src = stripComments(read(file))
    // The gate's words are built by libraryGateCopy (data/galleryGateCopy.js)
    // from the counts the page hands LibraryGate: countGallery over the whole
    // library, gateFor's answer, and what a free account opens.
    assert.ok(/freeOpens\(\{ eligible \}\)/.test(src), `${name}'s account gate must work out what a free account opens`)
    assert.ok(/countGallery\(/.test(src), `${name} must count the filter over the whole library`)
    assert.ok(/gateFor\(\{/.test(src), `${name} must ask gateFor whether a gate shows`)
    assert.ok(/<LibraryGate\b[\s\S]*?opens=\{opens\}/.test(src), `${name}'s gate must be handed the free account's reach`)
  }
  // The prompt library's walls are the overview's closing section and the
  // list's offer under the grid. Each states a count, and each count is
  // interpolated from the data the page holds.
  // Both close on PromptGate, which prints the counts it is handed.
  const overview = stripComments(read('src/components/prompt/PromptOverview.jsx'))
  const list = stripComments(read(PAGES.prompts))
  const gate = stripComments(read('src/components/prompt/PromptGate.jsx'))
  assert.ok(/shown=\{openCount\}/.test(overview) && /total=\{total\}/.test(overview) && /accountOpens=\{freeSet\.size\}/.test(overview),
    "the overview's gate must count from the data it holds")
  assert.ok(/shown=\{openCommunity\.length\}/.test(list) && /total=\{communityRows\.length\}/.test(list) && /accountOpens=\{freeIds\.size\}/.test(list),
    "the list's gate must count from the data it holds")
  assert.ok(/copy\.anon\.body\(shown, total, accountOpens\)/.test(gate) && /copy\.pro\.heading\(more\)/.test(gate) && /const more = total - shown/.test(gate),
    'PromptGate must print the counts it is handed')
  assert.ok(!/\b\d+ (more )?(community )?prompts? (open|with)/.test(overview + list + gate), 'a prompt gate writes its count as a literal')
})

test('the signed-out wall offers the free account, and the paid wall offers Pro', () => {
  // The rung mismatch this prevents: selling a purchase to somebody whose next
  // step costs nothing. `free: true` is what makes the dialog present an
  // account rather than a checkout — the same flag useExportGate passes.
  // Behaviour first: the copy every gate prints.
  for (const name of ['iconGroups', 'prompts']) {
    const { anon, pro } = GALLERY_GATE_COPY[name]
    assert.equal(anon.action, 'Create a free account', `${name}: the account rung does not offer the account`)
    assert.equal(anon.secondary, 'Log in', `${name}: the account rung lost its Log in`)
    assert.equal(pro.action, 'See what Pro adds', `${name}: the Pro rung lost its action`)
  }
  // Then the prompt gate: it renders both kinds of gate, opens the sign-in flow
  // for the account one and branches on the rung.
  const prompt = stripComments(read('src/components/prompt/PromptGate.jsx'))
  assert.ok(prompt.includes('kind="anon"') && prompt.includes('kind="pro"'), 'prompts does not render both rungs of the gate')
  assert.ok(prompt.includes('copy.anon.action') && prompt.includes('copy.pro.action'), "prompts' gate does not use the shared actions")
  assert.ok(/primary=\{\{ label: copy\.anon\.action, onClick: \(\) => requireLogin\('[a-z ]+', \{ free: true, signup: true \}\) \}\}/.test(prompt),
    "prompts' main button must open the create-account view")
  assert.ok(/secondary=\{\{ label: copy\.anon\.secondary, onClick: onLogin \}\}/.test(prompt), "prompts' small link must sign in")
  assert.ok(/tier === 'anonymous'/.test(prompt) || /anonymous =\s*tier === 'anonymous'/.test(prompt),
    'prompts does not branch on the rung, so one of its two gates is unreachable')
})

test('the palette and gradient gate sends a signed-out viewer to sign up and a free one to the plans', () => {
  // Behaviour: the copy the shared LibraryGate prints, for each case it can be in.
  const counts = { S: 4, A: 10, T: 40, P: 30, opens: 10, nounFor: (c) => (c === 1 ? 'palette' : 'palettes') }
  for (const kind of ['palettes', 'gradients']) {
    const account = libraryGateCopy(kind, { variant: 'account', anonymous: true, ...counts })
    assert.deepEqual(account.primary, { label: 'Create a free account', action: 'signup' }, `${kind}: signed out, the primary is not sign up`)
    assert.deepEqual(account.secondary, { label: 'Log in', action: 'login' }, `${kind}: signed out lost its Log in`)
    const free = libraryGateCopy(kind, { variant: 'more', anonymous: false, ...counts })
    assert.deepEqual(free.primary, { label: 'See what Pro adds', action: 'plans' }, `${kind}: a free account is not sent to the plans`)
    assert.equal(free.secondary, undefined, `${kind}: a free account was offered a second way on`)
    const unknown = libraryGateCopy(kind, { variant: 'unknown', anonymous: false, ...counts })
    assert.equal(unknown.primary.action, 'plans', `${kind}: an unanswerable filter must still end at the plans for a free account`)
  }
  // The component: plans actions link to /plans, the rung picks the gate kind.
  const gate = stripComments(read('src/components/library/LibraryGate.jsx'))
  assert.ok(/c\.action === 'plans'[\s\S]*?to: '\/plans'/.test(gate), 'a plans action must link to /plans')
  assert.ok(/gate\.anonymous \? 'anon' : 'free'/.test(gate), 'LibraryGate must branch on the rung')
  // The pages: each opens the sign-in flow for the account actions.
  for (const [name, file] of Object.entries(PAGES)) {
    if (name === 'prompts') continue
    const src = stripComments(read(file))
    assert.ok(/<LibraryGate\b/.test(src), `${name} does not render the shared gate`)
    assert.ok(/onSignup=\{\(\) => requireLogin\([^)]*signup: true/.test(src), `${name}'s gate must open the sign-up flow`)
    assert.ok(/onLogin=\{\(\) => requireLogin\(/.test(src), `${name}'s gate must open the sign-in flow`)
    assert.ok(/tier === 'anonymous'|anonymous = tier === 'anonymous'/.test(src), `${name} does not branch on the rung`)
  }
})

test('the Community tab counts what it will show, and only when nothing is withheld', () => {
  // A badge reading 20 over a grid of three is the one number on the page that
  // disagrees with the page. Its sibling tab counts the prompts you have. While
  // anything is locked neither number is right, so the badge stands down.
  const src = stripComments(read(PAGES.prompts))
  assert.ok(/lockedCount === 0 && <span className="pl-tab-count">\{openCommunity\.length\}/.test(src),
    'the Community tab count must be the open set, and only drawn when no row is locked')
})

test('freeOpens is the free cap, or fewer when the library holds fewer open rows', () => {
  assert.equal(freeOpens({ eligible: 71 }), GALLERY_TIER_LIMITS.free)
  assert.equal(freeOpens({ eligible: 4 }), 4)
  assert.equal(freeOpens({ eligible: 0 }), 0)
  assert.equal(freeOpens(), 0)
  assert.equal(freeOpens({ eligible: 'x' }), 0)
})

test('the tier sentence states the true numbers, taken from the helpers and the totals', () => {
  const total = LIBRARY_TOTALS.gradients
  const shown = GALLERY_TIER_LIMITS.anonymous
  const anon = tierSentence({ tier: 'anonymous', shown, total, eligible: total, noun: 'gradients' })
  assert.equal(anon,
    `Signed out, you see ${shown} of the ${total} gradients. A free account opens ${GALLERY_TIER_LIMITS.free}; Pro opens all ${total}.`)
  // A library with only four open rows promises four, not ten.
  assert.match(tierSentence({ tier: 'anonymous', shown, total: 9, eligible: 4, noun: 'palettes' }), /A free account opens 4;/)
  const free = tierSentence({ tier: 'free', shown: GALLERY_TIER_LIMITS.free, total, eligible: total, noun: 'gradients' })
  assert.equal(free, `Free covers ${GALLERY_TIER_LIMITS.free} of the ${total} gradients. Pro opens all of them.`)
  assert.equal(tierSentence({ tier: 'pro', shown: total, total, eligible: total, noun: 'gradients' }), '')
  assert.equal(tierSentence(), '')
})

test('the real libraries agree with LIBRARY_TOTALS, so the sentence is true for each', () => {
  assert.equal(LIBRARY_TOTALS.palettes, LIBRARY_PALETTES.length)
  assert.equal(LIBRARY_TOTALS.gradients, GALLERY_GRADIENTS.length)
  assert.equal(LIBRARY_TOTALS.prompts, COMMUNITY_PROMPTS.length)
  for (const { items, isOpen } of LIBRARIES) {
    const eligible = items.filter(isOpen).length
    const sentence = tierSentence({ tier: 'anonymous', shown: GALLERY_TIER_LIMITS.anonymous, total: items.length, eligible, noun: 'rows' })
    assert.ok(sentence.includes(`opens ${Math.min(GALLERY_TIER_LIMITS.free, eligible)};`), sentence)
    assert.ok(sentence.includes(`all ${items.length}.`), sentence)
  }
})

test('the pages build the closing lines and the walls from the helper, with no second set of numbers', () => {
  // The prompt library is split across the page, the overview and the list's
  // offer, and states its tier counts from the gate itself (galleryLimit and the
  // split's open rows). It is held to the same two rules below: no tier number
  // typed in, and a free-account action for a signed-out visitor.
  for (const file of [PAGES.prompts, 'src/components/prompt/PromptOverview.jsx', 'src/components/prompt/PromptGate.jsx']) {
    const src = stripComments(read(file))
    if (file.endsWith('PromptGate.jsx')) assert.ok(src.includes('copy.anon.action'), `${file} has no sign-in action for a signed-out visitor`)
    assert.ok(!/\b(of the|opens|shown) (3|10|20|100|101)\b/.test(src), `${file} writes a tier number as a literal`)
  }
  for (const [name, file] of Object.entries(PAGES)) {
    if (name === 'prompts') continue
    const src = stripComments(read(file))
    assert.ok(/tierSentence\(\{/.test(src), `${name} does not use the shared tier sentence`)
    assert.ok(!/A free account opens \$\{(browsable|openCommunity)/.test(src), `${name} still writes its own free-account arithmetic`)
    assert.ok(!/Free covers \$\{(browsable|openCommunity)\.length\} of the \$\{(rows|communityRows)\.length\}\. Pro opens all/.test(src),
      `${name} still writes its own closing-line arithmetic`)
    // The closing line offers the free account to a signed-out visitor.
    assert.ok(/action="Create your free account"/.test(src), `${name}'s closing line has no free-account action`)
    // No tier number is typed into the page: the caps live in lockedPreview.js.
    assert.ok(!/\b(of the|opens|shown) (3|10|20|100|101)\b/.test(src), `${name} writes a tier number as a literal`)
  }
})

test('the gallery heading shows the full total beside what is shown, never a bare partial count', () => {
  for (const name of ['palettes', 'gradients']) {
    const src = stripComments(read(PAGES[name]))
    // The heading's count is the matching total (counts.T) whenever the locked rows are known. counts.S, the rows
    // shown, is allowed only as the fallback while they are unknown, so a signed-in count never reads "4 shown".
    const head = /<DiscoverResultHead[\s\S]*?\bcount=\{([^\n]*)\}\s*\n/.exec(src)
    assert.ok(head, `${name}'s heading does not pass a count`)
    assert.ok(/\?\s*counts\.S\s*:\s*counts\.T\s*\)\s*$/.test(head[1].trim()) && /lockedUnknown/.test(head[1]),
      `${name}'s heading does not pass the library total: its count must be counts.T unless the locked rows are unknown (got ${head[1]})`)
  }
  const head = stripComments(read('src/components/discover/DiscoverResultHead.jsx'))
  assert.ok(/\$\{total\}[\s\S]*?· \$\{count\} shown/.test(head), 'the head must read "<total> <noun> · <count> shown"')
})

test('no placeholder is stamped with a price the row does not carry', () => {
  // LockedPaletteCard and LockedPromptCard hard-code a "Pro" pill. At the
  // anonymous rung the next rows are NOT Pro's — they come with a free account
  // — so those cards may not be rendered there. If that component ever takes a
  // tier-aware label, this test is the thing to come back and relax.
  //
  // It was relaxed for prompts, on exactly that condition: PromptLockedCard takes
  // a `kind` and prints "Opens with a free account" or "Opens with Pro" itself,
  // and both pages choose 'account' only for a signed-out viewer on a row a free
  // account opens.
  const locked = stripComments(read('src/components/prompt/PromptLockedCard.jsx'))
  assert.ok(locked.includes('Opens with a free account') && locked.includes('Opens with Pro'),
    'PromptLockedCard must name what each locked card opens with')
  assert.ok(/kind === 'account'/.test(locked), 'PromptLockedCard must branch on kind')
  for (const file of [PAGES.prompts, 'src/components/prompt/PromptOverview.jsx']) {
    const src = stripComments(read(file))
    assert.ok(/tier === 'anonymous' && (freeIds|freeSet)\.has\(p\.id\)\s*\?\s*'account'\s*:\s*'pro'/.test(src),
      `${file} must label a locked card 'account' only for a signed-out viewer on a row a free account opens`)
  }
  // The palette and gradient galleries no longer render those cards at all:
  // the rows under the gate are the gallery's own cards (GateFadeRows, drawn by
  // LibraryGate), real free-tier rows or neutral stand-ins, so no rung can see a
  // price on them.
  const libraryGate = stripComments(read('src/components/library/LibraryGate.jsx'))
  assert.ok(/<GateFadeRows\b/.test(libraryGate), 'LibraryGate renders no faded rows - this assertion is vacuous')
  assert.ok(!/Locked(Palette|Prompt)Card/.test(libraryGate), 'LibraryGate renders a locked card that is stamped "Pro" on a row a free account opens')
  for (const [name, file] of Object.entries(PAGES)) {
    if (name === 'prompts') continue
    const src = stripComments(read(file))
    assert.ok(/<LibraryGate\b/.test(src), `${name} renders no gate - this assertion is vacuous`)
    assert.ok(!/Locked(Palette|Prompt)Card/.test(src), `${name} renders a locked card that is stamped "Pro" on a row a free account opens`)
  }
  const fadeSrc = stripComments(read('src/components/library/GalleryEndGate.jsx'))
  const fadeCards = fadeSrc.slice(fadeSrc.indexOf('export function GateFadeRows'))
  assert.ok(fadeCards.length > 200, 'GateFadeRows not found - this assertion is vacuous')
  assert.ok(!/\bPro\b/.test(fadeCards), 'the faded rows carry the word Pro')
})

// ── The faded cards behind the end gate ─────────────────────────────────────
// To see these fail: drop the `eligible <= GALLERY_TIER_LIMITS.free` guard in
// splitLockedLibrary (a Pro-tier row joins `next`), or add a real Pro colour to
// the ramp in src/utils/gateStandins.js.

const paletteRule = { isOpen: (p) => p.pro !== true, preview: (p) => ({ id: p.id, label: p.name, slots: p.colors?.length ?? p.slots }) }

test('next is the real free-tier rows past the viewer\'s cap, and only for a signed-out viewer', () => {
  const free = LIBRARY_PALETTES.filter((p) => p.pro !== true).slice(0, GALLERY_TIER_LIMITS.free)
  const anon = splitLockedLibrary(LIBRARY_PALETTES, { unlocked: false, ...paletteRule, limit: GALLERY_TIER_LIMITS.anonymous })
  assert.deepEqual(anon.next.map((p) => p.id), free.slice(GALLERY_TIER_LIMITS.anonymous).map((p) => p.id))
  assert.ok(anon.next.length > 0 && anon.next.every((p) => p.pro !== true), 'a Pro palette is in next')
  const signedIn = splitLockedLibrary(LIBRARY_PALETTES, { unlocked: false, ...paletteRule, limit: GALLERY_TIER_LIMITS.free })
  assert.deepEqual(signedIn.next, [], 'a free viewer\'s next rung opens nothing in the free set')
  assert.deepEqual(splitLockedLibrary(LIBRARY_PALETTES, { unlocked: true, ...paletteRule }).next, [])
})

test('next never holds a stub', () => {
  const rows = LIBRARY_PALETTES.map((p, i) => (i < 5 ? p : { id: p.id, name: p.name, slots: p.colors.length }))
  const { next } = splitLockedLibrary(rows, { unlocked: false, ...paletteRule, limit: 3 })
  assert.deepEqual(next.map((p) => p.id), rows.slice(3, 5).map((p) => p.id))
})

test('the stand-ins carry no colour a Pro row holds', () => {
  const proHex = new Set()
  for (const p of LIBRARY_PALETTES) if (p.pro === true) p.colors.forEach((c) => proHex.add(c.toUpperCase()))
  const freeGradients = new Set(GALLERY_GRADIENTS.slice(0, GALLERY_TIER_LIMITS.free).map((g) => g.id))
  for (const g of GALLERY_GRADIENTS) if (!freeGradients.has(g.id)) g.stops.forEach((s) => proHex.add(s.color.toUpperCase()))
  const used = [...standinPalettes().flatMap((p) => p.colors), ...standinGradients().flatMap((g) => g.stops.map((s) => s.color))]
  assert.ok(used.length > 20 && STANDIN_COLOURS.length > 4, 'no stand-in colours - this assertion is vacuous')
  assert.deepEqual(used.filter((c) => proHex.has(c.toUpperCase())), [], 'a stand-in colour equals a Pro colour')
})
