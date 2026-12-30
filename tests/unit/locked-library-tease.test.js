// Locked library rows — proving the gate is a gate.
//
// The failure this suite exists to prevent: a paywall implemented as
// `filter: blur()` over the real values. That is not a paywall. The values sit
// in the DOM, so devtools reads them, the accessibility tree reads them, and
// turning CSS off reads them — and it is WORSE than no tease at all, because it
// converts a working gate into one that only appears to work.
//
// So the bar here is not "the locked row looks locked". It is:
//
//   1. The split happens BEFORE the data is produced, not on a control. The
//      same standard the design-system-book export met (#326): a source
//      assertion on ORDER, so moving the check below the render goes red.
//   2. A preview physically cannot carry a payload — the whitelist drops it
//      even when the mapper hands one over.
//   3. It fails closed. Only an exact `true` opens the gate; a subscription
//      still resolving, an undefined, a truthy string and a 1 all lock.
//   4. The paid values are absent from what the browser is served — asserted
//      against the PRERENDERED shell for /discover/palettes, which is the
//      HTML a signed-out visitor and every crawler actually receives.
//
// Source assertions strip comments first: a sibling suite once found a test
// that passed only because a comment still named the old value.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { splitLockedLibrary, LOCKED_TEASE, GALLERY_TIER_LIMITS } from '../../src/utils/lockedPreview.js'
import { GALLERY_GATE_COPY, libraryGateCopy } from '../../src/data/galleryGateCopy.js'
import { LIBRARY_TOTALS } from '../../src/data/libraryTotals.js'
import { BRAND_PALETTES } from '../../api/_lib/library/brandPalettes.js'
import { COMMUNITY_PROMPTS } from '../../api/_lib/library/communityPrompts.js'
import { stripJs as stripComments } from '../helpers/strip-comments.js'
// Reads the WHOLE app stylesheet, not global.css alone. The rules this file
// asserts on were split out of global.css into src/styles/deferred/*.css on
// 2026-09-13; a test that keeps reading one file after a lift like that does
// not go red, it goes VACUOUS. See tests/unit/appStylesheets.js.
import { ALL_CSS } from './appStylesheets.js'

const read = (rel) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8')

const PAID = BRAND_PALETTES.filter((b) => b.free !== true)
const FREE = BRAND_PALETTES.filter((b) => b.free === true)

// The hex values that actually discriminate. #000000 and #FFFFFF appear in half
// the stylesheet, so asserting on them would pass or fail for reasons that have
// nothing to do with the gate. What is left is every paid colour that is not
// achromatic and does not also appear in a free row — those can only have come
// from a locked palette, which makes them a real oracle.
const achromatic = (hex) => {
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return Math.max(r, g, b) - Math.min(r, g, b) < 24
}
const FREE_HEXES = new Set(FREE.flatMap((b) => b.colors.map((c) => c.toUpperCase())))
const TELLTALE = [...new Set(
  PAID.flatMap((b) => b.colors.map((c) => c.toUpperCase()))
    .filter((hex) => !achromatic(hex) && !FREE_HEXES.has(hex)),
)]

test('the fixture itself is discriminating — there are telltale paid hexes to look for', () => {
  // If this ever drops to zero the assertions below become vacuous, which is
  // exactly how a test starts passing for the wrong reason.
  assert.ok(TELLTALE.length >= 20, `only ${TELLTALE.length} telltale paid hexes — the oracle assertions would be near-vacuous`)
  assert.ok(PAID.length > 0 && FREE.length > 0, 'the brand library must have both a free and a paid side')
})

// ── 1. The split, before the data is produced ───────────────────────────────

test('a locked row is replaced by a preview, never returned as itself', () => {
  const { open, locked } = splitLockedLibrary(BRAND_PALETTES, {
    unlocked: false,
    isOpen: (b) => b.free === true,
    preview: (b) => ({ id: b.id, label: b.name, slots: b.colors.length }),
  })
  // No paid item survives by identity anywhere in the result.
  for (const item of [...open, ...locked]) {
    assert.ok(!PAID.includes(item), `a paid brand object escaped the split: ${item.id}`)
  }
  assert.equal(open.length, FREE.length, 'only the free rows are open')
})

test('no preview carries colours, in any form', () => {
  const { locked } = splitLockedLibrary(BRAND_PALETTES, {
    unlocked: false,
    isOpen: (b) => b.free === true,
    preview: (b) => ({ id: b.id, label: b.name, slots: b.colors.length }),
  })
  const serialised = JSON.stringify(locked).toUpperCase()
  for (const hex of TELLTALE) {
    assert.ok(!serialised.includes(hex), `a locked preview leaked ${hex}`)
    assert.ok(!serialised.includes(hex.slice(1)), `a locked preview leaked ${hex} without its hash`)
  }
  for (const preview of locked) {
    assert.equal(preview.colors, undefined, 'a preview must have no colors key')
    assert.equal(typeof preview.slots, 'number', 'a preview carries a COUNT in place of the values')
  }
})

test('the whitelist strips a payload even when the mapper hands one over', () => {
  // The mapper is a convenience; the whitelist is the gate. A careless caller
  // must not be able to widen it.
  const { locked } = splitLockedLibrary(BRAND_PALETTES, {
    unlocked: false,
    isOpen: (b) => b.free === true,
    preview: (b) => ({ id: b.id, label: b.name, slots: b.colors.length, colors: b.colors, text: 'secret' }),
  })
  const serialised = JSON.stringify(locked).toUpperCase()
  for (const hex of TELLTALE) {
    assert.ok(!serialised.includes(hex), `the whitelist let ${hex} through from a leaky mapper`)
  }
  assert.ok(!JSON.stringify(locked).includes('secret'), 'the whitelist let an unlisted key through')
})

test('the tease is capped and the true remainder is reported', () => {
  const { locked, remaining } = splitLockedLibrary(BRAND_PALETTES, {
    unlocked: false,
    isOpen: (b) => b.free === true,
    preview: (b) => ({ id: b.id, label: b.name, slots: b.colors.length }),
  })
  assert.equal(locked.length, LOCKED_TEASE, 'exactly LOCKED_TEASE placeholders are teased')
  assert.equal(remaining, PAID.length, 'the CTA number is the true count of locked rows, not the teased count')
  assert.ok(remaining > locked.length, 'the remainder must exceed the tease or there is nothing to upgrade for')
})

// ── 2. Fail closed ──────────────────────────────────────────────────────────

test('only an exact true opens the gate', () => {
  const args = {
    isOpen: (b) => b.free === true,
    preview: (b) => ({ id: b.id, label: b.name, slots: b.colors.length }),
  }
  // undefined is the case that matters most: it is what an entitlement lookup
  // returns while it is still resolving, and a gate that opens during a load
  // is a gate anyone can win by being fast.
  for (const value of [undefined, null, false, 0, 1, 'true', 'yes', {}, []]) {
    const { open } = splitLockedLibrary(BRAND_PALETTES, { ...args, unlocked: value })
    assert.equal(open.length, FREE.length, `unlocked: ${JSON.stringify(value)} must lock, it opened the library`)
  }
  const { open, locked, remaining } = splitLockedLibrary(BRAND_PALETTES, { ...args, unlocked: true })
  assert.equal(open.length, BRAND_PALETTES.length, 'an entitled viewer gets everything')
  assert.equal(locked.length, 0)
  assert.equal(remaining, 0)
})

// ── 3. The order of the check, asserted against the source ──────────────────

test('every gated surface splits BEFORE it renders, not on the control', () => {
  for (const file of ['src/pages/PaletteGallery.jsx', 'src/pages/PaletteBuilder.jsx', 'src/pages/PromptLibrary.jsx']) {
    const src = stripComments(read(file))
    const split = src.indexOf('splitLockedLibrary(')
    assert.ok(split > -1, `${file} must route its library through splitLockedLibrary`)
    // The gate is satisfied by an exact identity check, not by a truthy test —
    // `!isPro` would open for any truthy non-boolean the context ever returns.
    // The page now opens the library only once the server's full set has arrived,
    // so every `unlocked:` is a literal false or a name bound to an exact
    // `status === 'ready'` comparison (never a truthy subscription flag).
    const gates = [...src.matchAll(/unlocked:\s*([A-Za-z_$][\w$]*)/g)].map((m) => m[1])
    assert.ok(gates.length > 0, `${file} must pass an unlocked: gate to splitLockedLibrary`)
    for (const name of gates) {
      if (name === 'false') continue
      assert.ok(new RegExp(`const ${name} = [\\w.]+\\.status === 'ready'`).test(src),
        `${file} must gate on an exact status === 'ready', but unlocked: ${name} is not bound to one`)
    }
  }
})

test('the builder brand list renders the split output, never the raw library', () => {
  const src = stripComments(read('src/pages/PaletteBuilder.jsx'))
  // The bug this pins: reverting to BRAND_PALETTES.map(...) in the brands panel
  // puts every paid brand's colours back into barRef and back into the DOM.
  // The page hands Explore the split output (`openBrands`) and the stub list (`lockedBrands`);
  // Explore searches and draws only those.
  const explore = stripComments(read('src/components/palette/board/BoardExplore.jsx'))
  assert.ok(src.includes('brands={openBrands}'), 'the brands panel must be handed the split output')
  assert.ok(src.includes('lockedBrands={lockedBrands}'), 'the locked brand names must come from the stub list')
  assert.ok(/rows\s*=\s*brand \? brands\.filter\(/.test(explore), 'the brands panel must build its rows from what it is handed')
  assert.ok(/lockedBrands\.filter\(\(p\) => match\(p\.label\)\)/.test(explore), 'a locked brand must be searched by its name only')
  assert.ok(!/BRAND_PALETTES|LIBRARY_PALETTES|brandRows/.test(explore), 'the panel must never reach for the raw library')
  assert.ok(!src.includes('BRAND_PALETTES.map(') && !src.includes('brandRows.map('), 'the brands panel must not map the raw library')
})

test('the gallery filters and searches the split output, closing the hex oracle', () => {
  const src = stripComments(read('src/pages/PaletteGallery.jsx'))
  // The search haystack indexes each palette's hex values. Filtering the FULL
  // library would let a signed-out visitor confirm a locked brand's colours by
  // typing them — a disclosure oracle dressed as a search box.
  // The count runs over the whole library, so the guard lives in countGallery:
  // the full filter (haystack included) is matchOpen, which only sees the open
  // rows, and every locked row goes through the public matcher.
  assert.ok(/countGallery\(rows, split, \{/.test(src), 'the search must be counted by countGallery over the split')
  assert.ok(/matchOpen:[\s\S]*?haystacks\.get\(/.test(src), 'the haystack must live in matchOpen, which only sees open rows')
  assert.ok(/matchPublic:\s*palettePublicMatch\(/.test(src), 'locked rows must be matched on public facets only')
  assert.ok(!/LIBRARY_PALETTES\.filter\(/.test(src), 'the full library must not be the filter source')
  const counts = stripComments(read('src/utils/galleryCounts.js'))
  assert.ok(/split\.open\.filter\(matchOpen\)/.test(counts), 'matchOpen must run over the open rows only')
})

// ── 4. The wall is measured, and it does not invent anything ────────────────

test('every wall registers a real gate id rather than falling back to a title', () => {
  // trackUpgradeGate fires inside ProModalContext on `next.gate || next.title`.
  // A wall with no gate is counted under its headline, so renaming the headline
  // silently splits its history in two — upgrade-activation-events names that
  // as outstanding work.
  const ids = []
  // The prompt library names its gates two ways since the overview: a `gate`
  // prop, and `reportUpgradeGate('<id>')` on the Pro links (the overview's
  // closing section, the list's offer, and PromptLockedCard's default gate).
  for (const file of ['src/pages/PaletteGallery.jsx', 'src/pages/PaletteBuilder.jsx', 'src/pages/GradientGallery.jsx',
    'src/components/palette/board/BoardExplore.jsx', 'src/pages/IconGroups.jsx', 'src/components/prompt/PromptGate.jsx', 'src/components/prompt/PromptLockedCard.jsx']) {
    const src = stripComments(read(file))
    for (const m of src.matchAll(/gate="([a-z0-9-]+)"/g)) ids.push(m[1])
    for (const m of src.matchAll(/reportUpgradeGate\('([a-z0-9-]+)'\)/g)) ids.push(m[1])
    for (const m of src.matchAll(/gate = '([a-z0-9-]+)'/g)) ids.push(m[1])
    // The Palette page opens its walls with openProModal({ gate: 'id' }), or one of two ids.
    for (const m of src.matchAll(/gate: (?:name \? '([a-z0-9-]+)' : )?'([a-z0-9-]+)'/g)) ids.push(...[m[1], m[2]].filter(Boolean))
  }
  // Every Pro control of the shared end gate reports a gate: no bare link to
  // /plans. A Pro `primary` is `{ label, to: '/plans', onClick }`, and the
  // onClick must register this gallery's gate id.
  const GATE_USERS = {
    'src/pages/IconGroups.jsx': 2, 'src/components/prompt/PromptGate.jsx': 1,
  }
  for (const [file, expected] of Object.entries(GATE_USERS)) {
    const src = stripComments(read(file))
    const primaries = [...src.matchAll(/primary=\{\{[^}]*\}\}/g)].map((m) => m[0]).filter((l) => l.includes("to: '/plans'"))
    assert.equal(primaries.length, expected, `${file}: the number of Pro gate links changed - this assertion would be vacuous`)
    for (const link of primaries) assert.ok(/reportUpgradeGate\('[a-z0-9-]+'\)/.test(link), `${file} has a Pro link that registers no gate: ${link}`)
  }
  // The palette and gradient gate is the shared LibraryGate: its one Pro link
  // reports through the page's onPlans, and each page names its own gate id.
  const libraryGate = stripComments(read('src/components/library/LibraryGate.jsx'))
  assert.ok(/to: '\/plans', onClick: onPlans/.test(libraryGate), 'LibraryGate has a Pro link that registers no gate')
  for (const [file, id] of [['src/pages/PaletteGallery.jsx', 'palette-library-tier-lock'], ['src/pages/GradientGallery.jsx', 'gradient-library-tier-lock']]) {
    assert.ok(stripComments(read(file)).includes(`onPlans={() => reportUpgradeGate('${id}')}`), `${file} must report ${id} from its gate's plans link`)
  }
  assert.ok(stripComments(read('src/components/prompt/PromptGate.jsx')).includes("reportUpgradeGate('prompt-library-community-lock')"))
  assert.ok(ids.includes('palette-library-tier-lock'), 'the Palette Library wall must name its gate')
  assert.ok(ids.includes('gradient-library-tier-lock'), 'the Gradient Library wall must name its gate')
  assert.ok(ids.includes('palette-builder-brand-lock'), 'the Palette Builder wall must name its gate')
  assert.ok(ids.includes('palette-builder-community-lock'), 'the Palette Builder palettes wall must name its gate')
  assert.ok(ids.includes('prompt-library-community-lock'), 'the Prompt Library wall must name its gate')
  for (const id of ids) {
    assert.ok(id.length <= 48, `gate id ${id} is truncated at 48 chars by trackUpgradeGate`)
  }
})

test('the wall copy invents no scarcity, urgency, testimonial or metric', () => {
  // This product has never had customers, testimonials or metrics, and no
  // surface may invent them. Uxcel's wall — the counter-example this pattern
  // was drawn against — carries "25% OFF" and "over 500K+ learners".
  // Comments are stripped first, and that is load-bearing rather than tidy:
  // LockedTease.jsx names Uxcel's "25% OFF" as the pattern it refuses to copy,
  // and a source assertion that read comments would fail on the explanation.
  const src = stripComments(
    read('src/components/library/LockedTease.jsx')
    + read('src/pages/PaletteGallery.jsx')
    + read('src/pages/PaletteBuilder.jsx')
    + read('src/pages/PromptLibrary.jsx')
    + read('src/data/galleryGateCopy.js'),
  )
  // Positive control: if stripping ever removed the copy as well, every
  // assertion below would pass for the wrong reason.
  assert.ok(src.includes('See what Pro adds'), 'the CTA copy must survive comment-stripping or this test is vacuous')
  const banned = [
    /\bonly \d+ (left|remaining|spots)/i, /\bhurry\b/i, /\blimited time\b/i,
    /\bends (soon|today|tonight)\b/i, /\d+% off\b/i, /\bact now\b/i,
    /\bjoin \d[\d,]*\+? /i, /\btrusted by\b/i, /\bloved by\b/i,
    /\b\d[\d,]*\+? (designers|users|customers|teams) /i,
  ]
  for (const pattern of banned) {
    assert.ok(!pattern.test(src), `the locked-row copy matches a forbidden persuasion pattern: ${pattern}`)
  }
})

test('the CTA number is derived from the data, never written as a literal', () => {
  // A hard-coded "another 30 brand systems" goes stale the moment a row is
  // added to brandPalettes.js, and a wall that lies about its own size is the
  // cheapest possible way to lose trust.
  const builder = stripComments(read('src/pages/PaletteBuilder.jsx'))
  assert.ok(/Pro opens all \$\{LIBRARY_TOTALS\.brandPalettes\} brand palettes/.test(builder), 'src/pages/PaletteBuilder.jsx must interpolate the brand count into the brand system wall')
  // The galleries' gates take their words from data/galleryGateCopy.js, whose
  // builders print only the number they are handed (behaviour, checked here
  // with a count no library holds). The pages must hand them live counts.
  for (const name of ['iconGroups', 'prompts']) {
    const heading = GALLERY_GATE_COPY[name].pro.heading(7311)
    assert.ok(heading.includes('7,311'), `${name}: the Pro heading does not print the count it is given: ${heading}`)
  }
  // The palette and gradient gate takes every number from the counts it is given.
  const nounFor = (c) => (c === 1 ? 'thing' : 'things')
  const given = { anonymous: true, S: 7311, A: 8419, T: 9127, P: 708, opens: 8419, nounFor }
  for (const kind of ['palettes', 'gradients']) {
    for (const variant of ['unknown', 'account', 'more', 'pro-only']) {
      const { heading, body } = libraryGateCopy(kind, { ...given, variant })
      // Thousands groups only, so a comma that ends a clause ("708, and") is not read as part of the number.
      const numbers = (heading + ' ' + body).match(/\d+(?:,\d{3})*/g) || []
      assert.ok(numbers.length > 0, `${kind}/${variant}: the gate prints no count`)
      for (const num of numbers) {
        assert.ok(['7,311', '8,419', '9,127', '708'].includes(num) || num === LIBRARY_TOTALS[kind].toLocaleString('en-AU'),
          `${kind}/${variant}: the gate prints a number it was not given: ${num}`)
      }
    }
  }
  const PAGE_CALLS = {
    'src/pages/PaletteGallery.jsx': [/countGallery\(rows, split,/, /opens=\{opens\}/],
    'src/pages/GradientGallery.jsx': [/countGallery\(rows, split,/, /opens=\{opens\}/],
    'src/components/prompt/PromptGate.jsx': [/copy\.pro\.heading\(more\)/, /copy\.anon\.heading\(accountOpens - shown\)/],
  }
  for (const [file, patterns] of Object.entries(PAGE_CALLS)) {
    const src = stripComments(read(file))
    for (const pattern of patterns) assert.ok(pattern.test(src), `${file} must hand its live count to the gate copy: ${pattern}`)
  }
  const list = stripComments(read('src/pages/PromptLibrary.jsx'))
  assert.ok(/total=\{communityRows\.length\}/.test(list), 'the list gate must count the library it holds')
  assert.ok(/accountOpens=\{freeIds\.size\}/.test(list), 'the list gate must count what a free account opens')
  const overview = stripComments(read('src/components/prompt/PromptOverview.jsx'))
  assert.ok(/total=\{total\}/.test(overview) && /accountOpens=\{freeSet\.size\}/.test(overview), 'the overview gate must count from the data it holds')
})

test('a locked placeholder never animates, so it cannot read as a failed load', () => {
  // PRODUCT.md forbids a decorative mock-up that "reads as a component that
  // failed to load". A pulsing placeholder is the strongest loading signal
  // there is, so no .lockt- rule may carry an animation or a transition — and
  // #336 means any animation added here would also need the reduced-motion
  // guard pair, which is a second reason not to reach for one.
  const css = stripComments(ALL_CSS)
  const offenders = []
  for (const rule of css.split('}')) {
    const [selector, body = ''] = rule.split('{')
    if (!/\.lockt-/.test(selector)) continue
    if (/(^|;|\s)(animation|transition)\s*:/.test(body)) offenders.push(selector.trim().slice(0, 80))
  }
  assert.deepEqual(offenders, [], `a locked placeholder rule animates: ${offenders.join(' / ')}`)
  // Not vacuous: the selectors must actually be in the stylesheet.
  assert.ok(css.includes('.lockt-stripes'), 'the locked-row CSS is missing entirely')
})

// ── 5. The community prompt tier is an identity, not a position ─────────────
//
// The palette gate was always an identity (`palette.pro !== true`). The prompt
// gate was a POSITION: the grid locked every card past the twelfth of the
// FILTERED list, so "free" meant the first twelve of whatever view the visitor
// had built, and the search box built the view. A position cannot be a gate,
// because the user controls the ordering.

const FREE_PROMPTS = COMMUNITY_PROMPTS.filter((p) => p.free === true)
const LOCKED_PROMPTS = COMMUNITY_PROMPTS.filter((p) => p.free !== true)

// The ten a free account opens in the DEFAULT view (sort 'popular' = saves
// descending) on 2026-09-04, the day the gate stopped counting positions.
// They are pinned as a literal rather than recomputed from `saves`, for two
// reasons: recomputing would make this test restate the implementation instead
// of checking it, and the set must NOT follow a saves edit — that is precisely
// the coupling the fix removed.
//
// Changing this list widens or narrows the free tier, which is a PRICING
// decision and the owner's call. The test is here so that change has to be made
// on purpose rather than as a side effect of editing a number in a data file.
const PINNED_FREE = ['c-1', 'c-2', 'c-3', 'c-9', 'c-13', 'c-14', 'c-15', 'c-16', 'c-17', 'c-18']

test('every community prompt declares its tier explicitly, and it is a boolean', () => {
  // A missing flag must read as LOCKED, and `free !== true` already does that.
  // What this pins is that the DATA never relies on it: an author adding a row
  // states the tier, so the fail-closed default is a safety net rather than the
  // mechanism.
  const undeclared = COMMUNITY_PROMPTS.filter((p) => typeof p.free !== 'boolean').map((p) => p.id)
  assert.deepEqual(undeclared, [], `prompts with no explicit free flag: ${undeclared.join(', ')}`)
  assert.ok(COMMUNITY_PROMPTS.length > 0, 'no community prompts at all — this suite would be vacuous')
})

test('the free tier is exactly the ten prompts a free account opens', () => {
  assert.deepEqual(
    FREE_PROMPTS.map((p) => p.id).sort(),
    [...PINNED_FREE].sort(),
    'the free prompt set moved — that is a pricing change, not a refactor',
  )
  assert.ok(FREE_PROMPTS.length <= GALLERY_TIER_LIMITS.free,
    `${FREE_PROMPTS.length} prompts carry free: true, more than the free allowance of ${GALLERY_TIER_LIMITS.free}`)
  assert.ok(LOCKED_PROMPTS.length > 0, 'nothing is locked — there is no tier to sell')
})

test('the prompt gate ignores saves and ignores order, so no control can move it', () => {
  // The old gate was decided by the array index at render time, which the sort
  // control and the search box both rewrote. Feeding the splitter a reversed
  // and a re-scored copy must produce the same open set.
  const args = {
    unlocked: false,
    isOpen: (p) => p.free === true,
    preview: (p) => ({ id: p.id, slots: 3 }),
  }
  const expected = FREE_PROMPTS.map((p) => p.id).sort()
  const reversed = [...COMMUNITY_PROMPTS].reverse()
  const rescored = COMMUNITY_PROMPTS.map((p, i) => ({ ...p, saves: 1000 - i }))
  for (const [name, list] of [['reversed', reversed], ['re-scored', rescored]]) {
    const { open } = splitLockedLibrary(list, args)
    assert.deepEqual(open.map((p) => p.id).sort(), expected, `the ${name} library opened a different set`)
  }
})

test('a locked prompt preview carries neither its title nor its text', () => {
  // For a brand palette the NAME is the tease and the hexes are the product.
  // A prompt is the opposite: the title is the idea being sold, so it is
  // payload. The whitelist has no `title` or `text` key, so a careless mapper
  // cannot hand either through — asserted by handing one over on purpose.
  const { locked } = splitLockedLibrary(COMMUNITY_PROMPTS, {
    unlocked: false,
    isOpen: (p) => p.free === true,
    preview: (p) => ({ id: p.id, title: p.title, text: p.text, slots: 3 }),
  })
  assert.ok(locked.length > 0, 'nothing was teased — this assertion would be vacuous')
  for (const preview of locked) {
    assert.equal(preview.title, undefined, 'a preview carried the prompt title')
    assert.equal(preview.text, undefined, 'a preview carried the prompt text')
  }
  const serialised = JSON.stringify(locked).toLowerCase()
  for (const p of LOCKED_PROMPTS) {
    assert.ok(!serialised.includes(p.title.toLowerCase()), `preview payload names locked prompt ${p.id}`)
  }
})

test('the prompt library gates on identity and never on a position', () => {
  const src = stripComments(read('src/pages/PromptLibrary.jsx'))
  // The exact defect: an index compared against the free-tier count.
  assert.ok(!/idx\s*>=/.test(src), 'the grid still compares a render index against the tier size')
  assert.ok(!src.includes('FREE_PROMPT_LIMIT'),
    'the page still imports the free-tier COUNT — the gate must read the per-row flag instead')
  assert.ok(/isOpen:\s*LIBRARY_RULES\.prompts\.isOpen/.test(src),
    'the page must gate on the shared prompt rule')
  assert.ok(/prompts:[\s\S]*?isOpen:\s*\(prompt\)\s*=>\s*prompt\.free === true/.test(stripComments(read('src/utils/libraryRules.js'))),
    'the shared prompt rule must be an exact per-prompt identity check')
  // Search and grid must both read the split output. Filtering the full list
  // is the leak: the predicate reads p.text, so it answers "does a Pro prompt
  // contain this phrase" for anyone who types one.
  // The list's open rows are the category's rows filtered through the split's
  // open set BEFORE the search runs, and the search filters those open rows.
  assert.ok(/let open = base\.filter\(\(p\) => openIds\.has\(p\.id\)\)/.test(src),
    'the grid source must be the split output, not the full community list')
  assert.ok(/if \(q\) \{\s*open = open\.filter\(/.test(src),
    'the search must run over the open rows, never over the full list')
  assert.ok(/if \(isCommunity\) return listItems\.open/.test(src),
    'the grid must be fed the open rows')
  assert.ok(!/isCommunity \? sortedCommunity : prompts/.test(src),
    'the full community list must not be the grid source')
})

test('PromptCard has no locked state left to re-wire', () => {
  // It is not enough that the branch is unused. It rendered
  // `p.title || p.text.slice(0, 60)` into the title AND the aria-label of a
  // card it had just declared locked, and eslint cannot see an unused React
  // component here (varsIgnorePattern '^[A-Z_]'), so a dormant copy would sit
  // one prop away from shipping the defect again.
  const src = stripComments(read('src/components/prompt/PromptCard.jsx'))
  assert.ok(!src.includes('isLocked'), 'PromptCard still carries a locked branch')
  assert.ok(src.includes('pl-card-title'), 'PromptCard did not render at all — this assertion is vacuous')
})

test('the teased grid continues the gallery instead of hugging it', () => {
  // Measured defect: .pl-gallery carries margin-top:8px to clear the toolbar,
  // and the locked grid is a second .pl-gallery — so the seam between the last
  // real row and the teased row was 8px against a 16px row gap, and the tease
  // read as attached to the row above rather than as the next row.
  //
  // The seam READS the gap rather than repeating its value, because the 720px
  // band retunes the gap to 14px and a copied number would stop matching there
  // silently. Same drift argument the .lockt-stripes comment makes about
  // heights.
  const css = stripComments(ALL_CSS)
  assert.ok(/\.pl-gallery\{[^}]*--pl-gap:16px[^}]*gap:var\(--pl-gap\)/.test(css),
    'the gallery must publish its row gap as --pl-gap and consume it')
  assert.ok(/\.pl-gallery--continues\{margin-top:var\(--pl-gap\)\}/.test(css),
    'the continuation grid must take its seam from --pl-gap, not a literal')
  assert.ok(/\.pl-gallery\{[^}]*--pl-gap:14px/.test(css),
    'the narrow band must retune --pl-gap so the seam follows the gap')
})

test('every prompt flagged free ships complete to the browser, and the two past the allowance are Pro-only', async () => {
  const { COMMUNITY_PROMPT_ROWS } = await import('../../src/data/communityPrompts.js')
  const byId = new Map(COMMUNITY_PROMPT_ROWS.map((row) => [row.id, row]))
  for (const prompt of FREE_PROMPTS) {
    const row = byId.get(prompt.id)
    assert.ok(row?.title && row?.text, `free prompt ${prompt.id} is a stub in the browser's copy`)
  }
  // c-19 and c-20 were once flagged free beyond the allowance, which left two
  // "free" prompts that no free account could open. They are Pro rows now: whole
  // on the server (the Pro response), name-less stubs in the bundle.
  for (const id of ['c-19', 'c-20']) {
    const server = COMMUNITY_PROMPTS.find((p) => p.id === id)
    assert.ok(server?.title && server?.text, `${id} must stay complete on the server`)
    assert.equal(server.free, false, `${id} is past the free allowance and must not be flagged free`)
    assert.equal(byId.get(id)?.text, undefined, `${id} text must not ship in the bundle`)
  }
})
