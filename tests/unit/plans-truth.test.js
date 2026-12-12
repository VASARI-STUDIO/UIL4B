// THE PRICING PAGE MUST NOT ADVERTISE A CAPABILITY THE PRODUCT DOES NOT HAVE.
//
// This page has now shipped a false claim twice, and both times the mechanism
// was identical: a capability was DESCRIBED in copy instead of DERIVED from the
// thing that implements it, and prose does not go stale loudly.
//
//   1. It advertised 1,000 AI actions a day against a provider tier metered per
//      project rather than per user. Fixed by importing AI_LIMITS.
//   2. It sold "full design JSON" as a Pro benefit — on /plans twice, on
//      /checkout at the moment money changes hands, in the upgrade modal and in
//      Settings — while `json` in the export table has never carried
//      `live: true`. It renders a "Soon" badge over a disabled button, and
//      ExportPanel's runExport() has no branch that could build one. Somebody
//      could have paid $48 for a file the product cannot make.
//
// The second one is the reason src/config/exportFormats.js exists: the page now
// reads the same array that renders the buttons. That makes the claim derivable,
// and this file is what makes it CHECKED.
//
// WHAT THIS GUARDS, in both directions:
//   · no format may be sold as a Pro benefit unless it is built AND gated;
//   · no unbuilt format may appear as a benefit anywhere on a paid surface;
//   · the page may not go back to typing numbers it should be importing.
//
// The rendered half of this — that the DOM a visitor actually receives obeys the
// same rule — is tests/user-sim/54-plans-truth.spec.js. Both halves exist
// because a source-text assertion cannot see a component that stopped
// rendering, and a DOM assertion cannot see a claim that only appears when
// signed in.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {
  EXPORT_FORMATS,
  assertFormatsCoherent,
  freeFormats,
  liveFormats,
  proOnlyFormats,
  unbuiltFormats,
} from '../../src/config/exportFormats.js'
import { EXPORT_TYPES } from '../../src/config/dialogExport.js'
import * as PLAN_CONFIG from '../../src/config/plans.js'
const { FREE_SAVE_LIMITS } = PLAN_CONFIG

const read = (p) => fs.readFileSync(path.join(process.cwd(), p), 'utf8')
const stripComments = (src) => src
  .replace(/\/\*[\s\S]*?\*\//g, ' ')
  .replace(/\{\/\*[\s\S]*?\*\/\}/g, ' ')
  .replace(/^\s*\/\/.*$/gm, ' ')

const PLANS = read('src/pages/Pricing.jsx')
const CHECKOUT = read('src/pages/Checkout.jsx')
const PLAN_FACTS_SRC = read('src/config/planFacts.js')
const PLANS_AND_FACTS = `${PLANS}
${PLAN_FACTS_SRC}`
const MODAL = read('src/components/ProUpgradeModal.jsx')
const SETTINGS = read('src/pages/Settings.jsx')
const RUNNER = read('src/hooks/useExportRunner.js')
// The one module every paid surface's benefit lines come from. It is itself a paid surface.
const PLAN_FACTS = read('src/config/planFacts.js')

// Every surface that sells Pro. A claim is only dangerous where money is being
// asked for, so these are the files the format rules apply to.
const PAID_SURFACES = [
  ['Pricing.jsx', PLANS],
  ['Checkout.jsx', CHECKOUT],
  ['ProUpgradeModal.jsx', MODAL],
  ['Settings.jsx', SETTINGS],
  ['planFacts.js', PLAN_FACTS],
]

test('the export table is internally coherent — nothing is Pro without being built', () => {
  // The invariant everything else rests on. A format flagged `pro` but not
  // `live` is a paid promise of a file that cannot be produced, which is
  // exactly what "full design JSON" was in prose form.
  assert.ok(assertFormatsCoherent(EXPORT_FORMATS))

  // And the helper actually refuses that shape, rather than returning true for
  // anything handed to it.
  assert.throws(
    () => assertFormatsCoherent([{ id: 'ghost', name: 'Ghost export', pro: true }]),
    /paid promise/,
    'assertFormatsCoherent accepts a Pro format that is not live',
  )
})

test('the table still describes a real offer — the arithmetic is not vacuous', () => {
  // Guards against the cheap way to make every other test in this file pass:
  // emptying the array, or marking everything live. Both would be green
  // otherwise, and both would be wrong.
  assert.ok(EXPORT_FORMATS.length >= 5, 'the export table has been gutted')
  assert.ok(freeFormats().length > 0, 'no format is available on Free — the page sells nothing honestly')
  assert.ok(proOnlyFormats().length > 0, 'no format is Pro-gated — then Pro must stop claiming an export benefit')
  assert.ok(unbuiltFormats().length > 0,
    'nothing is unbuilt any more — good news, but this suite is now testing an empty set: '
    + 'delete the unbuilt assertions deliberately rather than letting them pass vacuously')
  assert.equal(liveFormats().length, freeFormats().length + proOnlyFormats().length)
})

// The regions of a file that SELL — the benefit lists a buyer reads as "this is
// what I get". Scoped deliberately: /plans also NAMES the unbuilt formats in
// order to disclose them, which is the opposite of selling them, so a file-wide
// ban would forbid the honest disclosure. Checking the whole file for a nearby
// "Soon" is not good enough either — once the page discloses anything, every
// sale elsewhere in it would pass. The benefit list is the thing to check.
function sellingRegions(src) {
  const code = stripComments(src)
  const regions = []
  // Plan feature lists, in Settings' upgrade panel.
  for (const m of code.matchAll(/<ul className="sub-tier-list">([\s\S]*?)<\/ul>/g)) regions.push(m[1])
  // /plans (src/pages/Pricing.jsx, the design's Pricing screen) renders its
  // two cards from FREE_POINTS and PRO_POINTS — PRO_POINTS is caught by the
  // PRO_ pattern below, FREE_POINTS here.
  for (const m of code.matchAll(/const FREE_[A-Z_]+ = \[([\s\S]*?)\]/g)) regions.push(m[1])
  // The flat benefit arrays: Checkout's FEATURES and the upgrade modal's.
  for (const m of code.matchAll(/const [A-Z_]*FEATURES[A-Z_]* = \[([\s\S]*?)\]/g)) regions.push(m[1])
  for (const m of code.matchAll(/const PRO_[A-Z_]+ = \[([\s\S]*?)\]/g)) regions.push(m[1])
  // The frozen lists in config/planFacts.js.
  for (const m of code.matchAll(/const (?:PRO|FREE)_[A-Z_]+ = Object\.freeze\(\[([\s\S]*?)\]\)/g)) regions.push(m[1])
  // The comparison table's rows, which proValue(live) builds for either themes switch.
  for (const m of code.matchAll(/const proValue = \([^)]*\) => Object\.freeze\(\[([\s\S]*?)\]\)\r?\nexport const PRO_VALUE/g)) regions.push(m[1])
  // A surface that takes its lines from planFacts sells what planFacts says, so
  // its regions are planFacts' regions — read, not assumed.
  if (src !== PLAN_FACTS && /from '\.\.\/config\/planFacts'/.test(src)) regions.push(...sellingRegions(PLAN_FACTS))
  return regions
}

test('the selling regions this test scopes to actually exist', () => {
  // Without this, a rename of `sub-tier-list` or `FEATURES` would empty every
  // region and the central guard below would pass by having nothing to read —
  // the precise way a scoped assertion rots into a no-op.
  for (const [name, src] of PAID_SURFACES) {
    const regions = sellingRegions(src)
    assert.ok(regions.length > 0,
      `${name} exposes no recognisable benefit list — sellingRegions() has gone blind and the guard below is vacuous`)
    assert.ok(regions.join('').trim().length > 40, `${name}'s benefit list parsed empty`)
  }

  // /plans sells TWO tiers, so it must yield at least two regions. Mutation
  // testing caught this: renaming only ONE of the two `sub-tier-list` lists
  // left the suite green, because a single surviving region satisfied
  // `length > 0` while claims in the renamed list had become invisible.
  // Partial blindness is the realistic failure, not total blindness.
  assert.ok(sellingRegions(PLANS).length >= 2,
    'Pricing.jsx yields fewer than two benefit lists — it sells two tiers, so one of them is no longer being read')

  // And the parser must actually be reaching the export claims, not just some
  // arbitrary list. At least one region has to name a real format.
  const known = EXPORT_FORMATS.map((f) => f.name)
  const plansRegions = sellingRegions(PLANS).join('')
  assert.ok(known.some((n) => plansRegions.includes(n)) || /listNames|PRO_EXPORTS|FREE_EXPORTS|PRO_EXPORT_NAMES|FREE_EXPORT_NAMES|proDocumentsLine|STYLE_GUIDE_EXPORT_NAMES/.test(plansRegions),
    'no export claim is visible inside the parsed benefit lists — the format guard is reading the wrong region')
})

test('no paid surface sells a format that is not built', () => {
  // THE CENTRAL GUARD. An unbuilt format's name must never appear in a benefit
  // list on a surface that asks for money. This is the assertion that would
  // have caught "full design JSON" on the checkout page.
  for (const format of unbuiltFormats()) {
    for (const [name, src] of PAID_SURFACES) {
      for (const region of sellingRegions(src)) {
        assert.ok(!region.includes(format.name),
          `${name} lists the unbuilt format "${format.name}" as a benefit — `
          + 'nobody can receive it on any plan; that is the "full design JSON" defect returning',
        )
      }
    }
  }
})

test('…and the built ones are the only export benefits claimed', () => {
  // The other direction: a benefit list naming an export format must name one
  // that exists. Catches a typo'd or invented format name, which reads exactly
  // like a real claim to a buyer.
  const known = new Set(EXPORT_FORMATS.map((f) => f.name))
  for (const [name, src] of PAID_SURFACES) {
    for (const region of sellingRegions(src)) {
      for (const m of region.matchAll(/([A-Z][A-Za-z0-9 ]*?(?:tokens|theme|bundle))\b/g)) {
        const claimed = m[1].trim()
        assert.ok(known.has(claimed),
          `${name} claims an export format "${claimed}" that is not in the export table at all`)
      }
    }
  }
})

test('the specific claim that shipped — "design JSON" — is gone from every paid surface', () => {
  // Named rather than left to the general rule above, because this exact string
  // was live on four surfaces including the checkout page, and a regression
  // should say so by name instead of reporting a generic format mismatch.
  for (const [name, src] of PAID_SURFACES) {
    const code = stripComments(src)
    assert.ok(!/design JSON/i.test(code),
      `${name} sells "design JSON" again — there is still no JSON export; `
      + 'see src/config/exportFormats.js, where `json` carries no live flag',
    )
  }
})

test('Pricing.jsx derives its figures instead of typing them', () => {
  // The page's own rule, enforced. Each of these must be IMPORTED, because each
  // one has a module that also drives the behaviour it describes.
  for (const symbol of ['AI_LIMITS', 'FREE_SAVE_LIMITS', 'COLOUR_SYSTEMS']) {
    assert.match(PLANS, new RegExp(`import[^\\n]*\\b${symbol}\\b`),
      `Pricing.jsx no longer imports ${symbol} — a typed figure has replaced a derived one`)
  }
  // The comparison rows live in planFacts' PRO_VALUE, so the library totals are read there.
  assert.match(PLAN_FACTS_SRC, /import \{ LIBRARY_TOTALS \} from '\.\.\/data\/libraryTotals\.js'/,
    'planFacts.js no longer imports the generated library totals')
  assert.match(PLANS, /\bPRO_VALUE\b/, 'the comparison no longer reads PRO_VALUE')
  assert.match(PLANS, /from '\.\.\/config\/exportFormats'/,
    'Pricing.jsx no longer reads the export table, so its export claims are prose again')

  const code = stripComments(PLANS)

  // The AI numbers must not be spelled out. These are the values that shipped
  // wrong once; a literal reappearing is the regression.
  for (const literal of ['1,000', '1000 AI']) {
    assert.ok(!code.includes(literal), `Pricing.jsx contains the literal ${literal}`)
  }

  // The counts the page quotes must come from .length, never from a digit. If
  // someone hard-codes "7 of 37" and the arrays change, the page lies silently.
  assert.ok(!/\b7 of 37\b/.test(code), 'Pricing.jsx hard-codes the brand palette split')
  assert.ok(!/\b2 of 8\b/.test(code), 'Pricing.jsx hard-codes the colour system split')
  assert.match(stripComments(PLAN_FACTS_SRC), /LIBRARY_TOTALS\.brandPalettes/, 'the brand total is not derived from the generated totals')
  assert.match(code, /SYSTEMS_TOTAL|COLOUR_SYSTEMS\.length/, 'the colour system total is not derived')
})

test('the export dialog and the pricing page read ONE table', () => {
  // The whole arrangement collapses if the export engine re-declares its own list —
  // the page would then be derived from an array nobody renders. This is the
  // wiring, and it is asserted at the call site rather than on the helper.
  assert.match(RUNNER, /import \{[^}]*\bEXPORT_FORMATS\b[^}]*\} from '\.\.\/config\/exportFormats'/,
    'useExportRunner no longer imports the shared table')
  assert.ok(!/const (FORMATS|EXPORT_FORMATS) = /.test(RUNNER),
    'useExportRunner has re-declared its own format list; the pricing page is now derived from a dead array')

  // …and the engine must still gate on the same flag the dialog badges with.
  const code = stripComments(RUNNER)
  assert.match(code, /const fmt = EXPORT_FORMATS\.find\(\(f\) => f\.id === format\)/,
    'the export entitlement gate no longer reads the shared table')
  assert.match(code, /Boolean\(fmt\.pro\)/, 'the export entitlement gate no longer reads the shared table')
  assert.match(code, /needsPro && !isPro/, 'the export entitlement gate no longer reads the shared table')

  // The dialog's rows (src/config/dialogExport.js) only group ids; every one must be a
  // format of the shared table, or the dialog offers a file the table has never heard of.
  const known = new Set(EXPORT_FORMATS.map(f => f.id))
  for (const t of EXPORT_TYPES) for (const c of t.categories) for (const id of c.files) {
    assert.ok(known.has(id), `the dialog offers "${id}", which is not in the shared format table`)
  }
})

test('Pro is only sold on export benefits that exist', () => {
  // Whatever Pro claims about export, at least one gated-and-built format must
  // back it. If proOnlyFormats() ever empties, the Pro card must lose the line
  // rather than keep an empty promise — so the assertion is on the pairing, not
  // on the sentence.
  const claimsExportBenefit = /no “Made with UI ?L4B” line|watermark-free|credit line/i.test(stripComments(PLANS))
  if (claimsExportBenefit) {
    assert.ok(freeFormats().length > 0,
      'Pro claims a cleaner version of an export that no free user can produce')
  }
  for (const format of proOnlyFormats()) {
    assert.ok(format.live, `${format.id} is sold as Pro but is not live`)
  }
})

test('the free tier limits quoted on the page are the ones the product enforces', () => {
  // Cross-checks the two mirrors rather than trusting either. plan-limits.test.js
  // already pins src/config/plans.js against api/_lib/plans.js; this pins the
  // PAGE to the config, which is the hop that was never checked.
  assert.equal(typeof FREE_SAVE_LIMITS.projects, 'number')
  assert.ok(FREE_SAVE_LIMITS.projects > 0, 'a cap of zero is not a tier this page can describe')

  // The page's plan lines live in src/config/planFacts.js, so
  // the page is read together with the module it quotes.
  const code = stripComments(PLANS_AND_FACTS)

  // The design's Pricing screen states the cap itself ("3 saved projects",
  // and the comparison's Saved projects row) rather than the legacy page's
  // "your Nth project". The cap must be read from the config in both places,
  // never typed.
  const capReads = (code.match(/FREE_SAVE_LIMITS\.projects/g) || []).length
  assert.ok(capReads >= 2,
    `the free project cap is read from FREE_SAVE_LIMITS ${capReads} time(s); the plan card and the comparison both quote it`)
  assert.ok(!/\b\d+ saved projects\b/.test(code), 'the free project cap is typed as a digit')

  // A typed ordinal paywall position ("your 4th project") is the thing that
  // actually goes stale when the cap moves, so it stays banned outright.
  const ordinal = /\b\d+(?:st|nd|rd|th) project\b/.exec(code)
  assert.equal(ordinal, null,
    `Pricing.jsx hard-codes the paywall position as "${ordinal && ordinal[0]}" — `
    + 'it must be computed from FREE_SAVE_LIMITS.projects, or it will contradict the cap the product enforces')
})


// ── The design's Pricing screen: the design's lines, with the facts put in ──────────
//
// /plans reproduces "UIL4B - Spectrum.dc.html". The design's copy carries claims the product does not make;
// each was replaced by the real value, and these keep them out.
test('/plans does not ship the design’s untrue claims', () => {
  const code = stripComments(PLANS)
  const banned = [
    [/no card/i, 'the retired "no card" payment reassurance'],
    [/version history/i, 'version history does not exist'],
    [/OKLCH colour engine|OKLCH controls/i, 'there is no OKLCH engine; Pro opens colour systems'],
    [/saved kits|unlimited kits/i, 'the limit is on projects, not "kits"'],
    [/in two clicks/i, 'the design’s cancel answer describes a flow that does not exist'],
    [/every export format/i, 'Free does not get every export format'],
  ]
  for (const [pattern, why] of banned) {
    assert.ok(!pattern.test(code), `Pricing.jsx matches ${pattern}: ${why}`)
  }
})

test('/plans derives the numbers inside the sub-line', () => {
  // "Pro lifts AI from 5 to 30 generations a day, opens all eight colour
  // systems…" — every number is read from the config that enforces it. The line
  // quotes the two ends of the daily limit rather than a multiple, because
  // "six times" is true of the daily ceiling and false of the monthly one
  // (300 against 40).
  const code = stripComments(PLANS)
  const sub = /const HERO_LEAD =\s*`([^`]*)`/.exec(code)
  assert.ok(sub, 'the sub-line constant was not found')
  assert.match(sub[1], /AI from \$\{AI\.free\.daily\} to \$\{AI\.pro\.daily\} generations a day/,
    'the AI ends of the sub-line are typed rather than read from AI_LIMITS')
  assert.match(sub[1], /\$\{numberWord\(COLOUR_SYSTEMS\.length\)\} colour systems/, 'the colour-system count in the sub-line is typed')
  assert.ok(!/\btimes\b/.test(sub[1]), 'the sub-line claims a multiple, which the monthly ceiling does not bear out')
  assert.ok(!/\d/.test(sub[1].replace(/\$\{[^}]*\}/g, '').replace(/UI ?L4B/g, '')), 'the sub-line types a digit the config owns')
  assert.ok(!/\bsix times\b|\beight colour systems\b/.test(code), 'the page types a number the config owns')
  assert.match(code, /const AI = AI_LIMITS\b/, 'the sub-line no longer reads AI_LIMITS')
  // The numbers the line prints are the numbers the AI gate enforces, and they
  // are real ceilings: Pro above Free, on the day and on the month.
  const { AI_LIMITS } = PLAN_CONFIG
  assert.ok(AI_LIMITS.pro.daily > AI_LIMITS.free.daily, 'Pro’s daily AI ceiling is not above Free’s')
  assert.ok(AI_LIMITS.pro.monthly > AI_LIMITS.free.monthly, 'Pro’s monthly AI ceiling is not above Free’s')
})

test('/plans offers only the cadences checkout accepts, from the one ladder', () => {
  const code = stripComments(PLANS)
  // The toggle's cadences come from planFacts' BILLING_OPTIONS, which is the
  // purchasable ladder; the page must read that, not build its own.
  assert.match(code, /\bBILLING_OPTIONS\b/, 'the billing toggle no longer reads BILLING_OPTIONS')
  assert.match(stripComments(PLAN_FACTS_SRC), /PLAN_LADDER\.filter\(\(p\) => p\.checkoutPlan\)/,
    'the billing toggle is no longer the purchasable ladder — a cadence with no checkout could be offered')
  assert.ok(!/'quarterly'/.test(code), 'Pricing.jsx names quarterly directly')
  // The prices are the live service's, never typed.
  assert.match(code, /useProPrice\(\)/, 'the live price hook is gone')
  // ($0 is the Free plan's price by definition, not a Stripe amount.)
  assert.ok(!/\$(?:[1-9]|0\.)/.test(code.replace(/\$\{/g, '')), 'Pricing.jsx types a Pro dollar amount')
})


test('Tailwind and the contrast pairs files are built and free, so they are not Pro claims and not on the way', () => {
  for (const id of ['tailwind', 'contrast', 'contrast-json']) {
    const f = EXPORT_FORMATS.find((x) => x.id === id)
    assert.equal(f?.live, true, `${id} is live`)
    assert.notEqual(f.pro, true, `${id} is free`)
    assert.ok(freeFormats().some((x) => x.id === id), `${id} is in the free list /plans derives`)
    assert.ok(!unbuiltFormats().some((x) => x.id === id), `${id} is not named as on the way`)
  }
  // The semantic sheet is a live Pro document and not a free one, and its PDF is a variant, not a second row.
  assert.ok(!freeFormats().some((x) => x.id.startsWith('semantic-sheet')), 'the semantic sheet is not free')
  assert.ok(!proOnlyFormats().some((x) => x.id === 'semantic-sheet-pdf'), 'the sheet PDF is not a plan row of its own')
  assert.deepEqual(unbuiltFormats().map((f) => f.id), ['assets'], 'only the asset bundle is still unbuilt: the export dialog has no asset-bundle option')
  // The formats the export dialog ships (Pro: design system book, brand guidelines, app-ready bundle; the rest Free).
  // Pro documents are now six: the book, the brand guidelines, the app-ready bundle, the semantic sheet
  // (its PDF is a variant of the PNG), and one representative of each of the two variant groups
  // (Tailwind v3 with SCSS and Tokens Studio, Swift with Android XML and Compose), which /plans counts as one row each.
  assert.deepEqual(proOnlyFormats().map((f) => f.id), ['book', 'guidelines', 'tailwind-v3', 'ios-swift', 'semantic-sheet', 'app-bundle'], 'the Pro format list no longer matches what the dialog ships')
  assert.deepEqual(freeFormats().map((f) => f.id), ['kit', 'html', 'md', 'png', 'jpeg', 'css', 'json', 'tailwind', 'contrast', 'contrast-json'], 'the Free format list no longer matches what the dialog ships')
})


// ── PRO_VALUE: every row is quoted from the module that enforces it ─────────────
import { PRO_VALUE, PRO_POINTS, PAID_PACK_GROUPS } from '../../src/config/planFacts.js'
import { LIBRARY_TOTALS } from '../../src/data/libraryTotals.js'
import { GALLERY_TIER_LIMITS } from '../../src/utils/lockedPreview.js'
import { LIBRARY_RULES } from '../../src/utils/libraryRules.js'
import { ICON_PACK_TIERS } from '../../src/data/iconPackTiers.js'
import { ICON_SIZE_PRESETS, CUSTOM_SIZE_MIN, CUSTOM_SIZE_MAX } from '../../src/utils/iconSize.js'
import { LINE_STYLES } from '../../src/utils/iconLineStyle.js'
import { COLOUR_SYSTEMS } from '../../src/config/colourSystems.js'
import { buildCodeFile, CODE_FILES } from '../../src/utils/codeFiles.js'
import { COMMUNITY_PROMPT_ROWS } from '../../src/data/communityPrompts.js'
import { LIBRARY_PALETTE_ROWS } from '../../src/data/paletteLibrary.js'
import { LIBRARY_GRADIENT_ROWS } from '../../src/data/gradientLibrary.js'
import { PROMPT_LIBRARY_OPEN } from '../../src/data/toolTree.js'

const valueRow = (label) => PRO_VALUE.flatMap((g) => g.rows).find((r) => r.label === label)

test('PRO_VALUE rows quote the limits the product enforces', () => {
  const { AI_LIMITS } = PLAN_CONFIG
  assert.equal(valueRow('AI generations').free, `${AI_LIMITS.free.daily} a day, ${AI_LIMITS.free.monthly} a month`)
  assert.equal(valueRow('AI generations').pro, `${AI_LIMITS.pro.daily} a day, ${AI_LIMITS.pro.monthly} a month`)
  assert.equal(valueRow('Colour systems').free, `${COLOUR_SYSTEMS.filter((s) => s.free).length} of ${COLOUR_SYSTEMS.length}`)
  assert.equal(valueRow('Brand palettes').free, `${LIBRARY_TOTALS.freeBrandPalettes} of ${LIBRARY_TOTALS.brandPalettes}`)
  assert.equal(valueRow('Icon export size').free, `${ICON_SIZE_PRESETS.slice(0, -1).join(', ')} and ${ICON_SIZE_PRESETS.at(-1)}px`)
  assert.equal(valueRow('Icon export size').pro, `Any size from ${CUSTOM_SIZE_MIN} to ${CUSTOM_SIZE_MAX}px`)
  assert.equal(valueRow('Saved projects').free, String(FREE_SAVE_LIMITS.projects))
  assert.equal(valueRow('Icon line styles').pro, `Plus ${LINE_STYLES.filter((s) => s.pro).map((s) => s.name).join(' and ')}`)
  const libs = valueRow(PROMPT_LIBRARY_OPEN ? 'Palette, gradient and prompt libraries' : 'Palette and gradient libraries')
  assert.match(libs.free, new RegExp(`First ${GALLERY_TIER_LIMITS.free} of each, ${GALLERY_TIER_LIMITS.anonymous} when signed out`))
  assert.match(libs.pro, PROMPT_LIBRARY_OPEN
    ? new RegExp(`${LIBRARY_TOTALS.palettes} palettes, ${LIBRARY_TOTALS.gradients} gradients and ${LIBRARY_TOTALS.prompts} prompts`)
    : new RegExp(`${LIBRARY_TOTALS.palettes} palettes and ${LIBRARY_TOTALS.gradients} gradients$`))
})

test('"first N of each" is true: every library has at least N rows a Free account may open', () => {
  const cap = GALLERY_TIER_LIMITS.free
  const open = (rows, isOpen) => rows.filter(isOpen).length
  assert.ok(open(LIBRARY_PALETTE_ROWS, LIBRARY_RULES.palettes.isOpen) >= cap, 'fewer open palettes than the Free cap')
  assert.ok(open(LIBRARY_GRADIENT_ROWS, LIBRARY_RULES.gradients.isOpen) >= cap, 'fewer open gradients than the Free cap')
  assert.ok(open(COMMUNITY_PROMPT_ROWS, LIBRARY_RULES.prompts.isOpen) >= cap, 'fewer free prompts than the Free cap')
  assert.ok(GALLERY_TIER_LIMITS.anonymous < cap && cap < LIBRARY_TOTALS.prompts, 'the tier caps no longer widen up to Pro')
})

test('every paid icon pack has a group the plan lines name', () => {
  const paid = Object.entries(ICON_PACK_TIERS).filter(([, t]) => t.tier === 'paid')
  assert.ok(paid.length > 0)
  for (const [prefix, t] of paid) assert.ok(PAID_PACK_GROUPS.includes(t.group), `${prefix} has no paid-pack group`)
  const line = PRO_POINTS.find((l) => /icons, in any size and line style/.test(l))
  assert.ok(line, 'the icon tick is gone')
  for (const g of PAID_PACK_GROUPS) assert.ok(paid.some(([, t]) => t.group === g), `no paid pack in the "${g}" group`)
})

test('the "Made with UI L4B" line is claimed only for the free files that carry one', async () => {
  const design = { palette: { colors: ['#1F4B8E', '#F4F1EA', '#1B2433'] } }
  for (const id of Object.keys(CODE_FILES)) {
    const f = EXPORT_FORMATS.find((x) => x.id === id)
    // The credit is a Free-plan line (creditedFormats), so a Pro file is not part of the claim.
    if (f.pro) continue
    const text = await buildCodeFile(id, design, { projectName: 'Lumen', watermark: true })
    assert.equal(text.includes('Made with UI L4B'), f.credit !== false, `${id}: exportFormats.js says ${f.credit !== false ? 'credited' : 'no credit'}, the file disagrees`)
  }
})

// ── Export themes: no plan line sells them until they export ─────────────────
import { EXPORT_THEMES_LIVE, EXPORT_THEME_EXPORTS, EXPORT_THEMES, freeThemes, themeExports } from '../../src/config/exportFormats.js'
import { FREE_POINTS, FREE_LINES, PRO_ROWS, PLANS_LEAD, THEME_FACTS } from '../../src/config/planFacts.js'

test('while the themes are off, no plan line mentions them; the Pro export lines are the panel\'s own', () => {
  const lines = [...FREE_POINTS, ...PRO_POINTS, ...FREE_LINES, ...PRO_ROWS.flatMap((r) => [r.title, r.sub, r.phoneSub]), PLANS_LEAD].join(' | ')
  if (EXPORT_THEMES_LIVE) {
    assert.match(lines, /export themes/, 'the themes are on but no plan line names them')
    return
  }
  for (const word of [/export themes?/i, /Presentation, Ticket/, /brand book/i, /Standards and Specification/]) {
    assert.ok(!word.test(lines), `a plan line sells the export themes before they export: ${word}`)
  }
  for (const f of proOnlyFormats().filter((x) => x.group === 'book' || x.group === 'guidelines')) {
    assert.ok(PRO_POINTS.at(-1).includes(f.name), `Pro no longer names ${f.name}`)
  }
})

test('what the theme lines promise is what the theme data gates', () => {
  // The route table's free pair is hidden, so no line counts it: planFacts' count is the offered Free themes (none). The UI kit is free in
  // the themes that give it away (Standards, for now); the rest is Pro.
  assert.equal(freeThemes().filter((t) => !t.hidden).length, THEME_FACTS.freeCount)
  assert.equal(THEME_FACTS.freeCount, 0)
  for (const t of EXPORT_THEMES) {
    for (const e of themeExports(t.id)) {
      const free = (t.tier === 'free' && e.id === 'brand-guidelines') || Boolean(t.freeExports?.includes(e.id))
      assert.equal(e.pro, !free, `${t.id}/${e.id}: the gate disagrees with the tier and the theme's free exports`)
    }
  }
  assert.deepEqual(EXPORT_THEME_EXPORTS.filter((e) => !e.proOnly).map((e) => e.id), ['brand-guidelines', 'ui-kit'], 'only the guidelines and the UI kit can be free')
})

test('the themes are not sold as formats: no theme export is a Pro format in the table', () => {
  const formatNames = new Set(EXPORT_FORMATS.map((f) => f.name))
  for (const e of EXPORT_THEME_EXPORTS.filter((x) => x.proOnly)) assert.ok(!formatNames.has(e.name), `${e.name} is in the format table without being built`)
})


// ── The comparison table tells the truth about the UI kit and the themes ─────
import { proValue, sameExportNames } from '../../src/config/planFacts.js'
import { documentFormats } from '../../src/config/exportFormats.js'
import { PICKER_THEMES } from '../../src/config/exportThemePicker.js'
import { FREE_KIT } from '../../src/data/exportThemes.js'

const exportsGroup = (live) => proValue(live).find((g) => g.group === 'Exports').rows

test('with the themes live, the Exports group has a themes row: Free previews all and exports the UI kit in its free themes, Pro gets every theme', () => {
  const row = exportsGroup(true).find((r) => r.label === 'Export themes')
  assert.ok(row, 'the comparison table has no export-themes row')
  assert.ok(row.free.startsWith(`Preview all ${PICKER_THEMES.length}`), row.free)
  // Toolbook is the free kit, so the row names its whole book and the UI kit in Standards, and no hidden theme.
  assert.equal(FREE_KIT, '45-uil4b')
  assert.equal(row.free, `Preview all ${PICKER_THEMES.length}. The full Toolbook brand kit. The UI kit in Standards`)
  assert.ok(!/guidelines/i.test(row.free), row.free)
  assert.equal(exportsGroup(true).find((r) => r.label === 'Brand guidelines (presentation)').free, 'Included in Toolbook')
  assert.ok(row.free.endsWith('The UI kit in Standards'), row.free)
  for (const t of freeThemes()) assert.ok(!row.free.includes(t.name), `${t.name} is hidden, but the row names it`)
  assert.ok(row.pro.startsWith(`All ${PICKER_THEMES.length}`), row.pro)
  // The row prints numerals, never number words.
  // That covers the export count in the Pro cell as well as the theme counts.
  assert.ok(!/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/i.test(`${row.free} ${row.pro}`), 'a count in the row is spelled as a word')
})

test('with the themes off, the table has no themes row and still lists every Pro format the dialog offers', () => {
  const rows = exportsGroup(false)
  assert.ok(!rows.some((r) => /theme/i.test(r.label)), 'a themes row shows before the themes export')
  // With the themes live a format whose theme export is free in some theme is told by the themes row, not as Pro-only.
  const THEME_OF_GROUP = { guidelines: 'brand-guidelines', book: 'brand-book', kit: 'ui-kit' }
  // With the themes live the free kit (Toolbook) makes the guidelines cell read "Included in Toolbook"; with them off it is Pro-only like the rest.
  const freeInSomeTheme = (f) => Boolean(THEME_OF_GROUP[f.group]) && EXPORT_THEMES.some((t) => themeExports(t.id).some((e) => e.id === THEME_OF_GROUP[f.group] && !e.pro))
  for (const live of [true, false]) {
    for (const f of documentFormats().filter((x) => x.live && x.pro && !(live && freeInSomeTheme(x)) && !(live && x.group === 'guidelines' && FREE_KIT))) {
      assert.ok(exportsGroup(live).some((r) => r.label === f.name && r.free === null && r.pro === 'Included'), `${f.name} is a Pro format the dialog still offers, missing with live=${live}`)
    }
    // With the themes live the guidelines are free in Toolbook alone: the cell says so, and Pro is Included.
    if (live) for (const f of documentFormats().filter((x) => x.live && x.pro && x.group === 'guidelines')) {
      assert.ok(exportsGroup(live).some((r) => r.label === f.name && r.free === 'Included in Toolbook' && r.pro === 'Included'), `${f.name} is not "Included in Toolbook" with live=${live}`)
    }
  }
})

test('"Same on both plans" does not name the UI kit while it differs by plan', () => {
  assert.ok(!/\bUI kit\b/.test(sameExportNames(true)), 'the UI kit is listed as the same on both plans')
  assert.ok(/\bUI kit\b/.test(sameExportNames(false)), 'with the themes off the UI kit is the same on both plans')
  assert.match(PLANS, /sameExportNames\(\)/, 'Pricing.jsx no longer reads the same-on-both names from planFacts')
})
// ── The homepage plans section sells only what the plan lists say ────────────
test('the homepage plans section reads its lines from planFacts and its amounts from plansPrices', () => {
  const lists = stripComments(read('src/components/home/PlanLists.jsx'))
  const section = stripComments(read('src/components/home/HomePlans.jsx'))
  assert.match(lists, /from '\.\.\/\.\.\/config\/planFacts'/)
  assert.match(lists, /\bfreeLines\b/)
  assert.match(lists, /\bproRows\b/)
  assert.match(lists, /\bFREE_EXCLUSION_FULL\b/)
  assert.doesNotMatch(section, /\bplansLead\b/, 'the homepage plans section shows the /plans lead under its heading again')
  assert.match(section, /\bplanPriceFacts\b/)
  assert.match(section, /usePrices\(\{ enabled: near \}\)/, 'the prices are not held back until the section is near')
  // The figure of two Pro pages is true only once the themes export.
  assert.match(section, /\{live && <PlanFigure \/>\}/, 'the figure shows without the themes switch')
  assert.match(section, /themeById/, 'the figure\'s alt text is not read from the theme data')
})

test('the Exports rows name the two colour-format groups once each, as Pro only, and not their variants', () => {
  for (const live of [true, false]) {
    const rows = exportsGroup(live)
    for (const label of ['Framework colours (Tailwind v3, SCSS, Tokens Studio)', 'Native colours (Swift, Android XML, Compose)']) {
      const matches = rows.filter((r) => r.label === label)
      assert.equal(matches.length, 1, `${label} should be one row (live=${live})`)
      assert.equal(matches[0].free, null, `${label} is not free`)
      assert.equal(matches[0].pro, 'Included')
    }
    const variants = EXPORT_FORMATS.filter((f) => ['tailwind-v3', 'ios-swift'].includes(f.variantOf))
    assert.deepEqual(variants.map((f) => f.id), ['scss', 'tokens-studio', 'android-xml', 'android-compose'])
    for (const f of variants) assert.ok(!rows.some((r) => r.label === f.name), `${f.name} has a row of its own (live=${live})`)
  }
})
