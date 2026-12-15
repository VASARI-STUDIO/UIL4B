import {
  CREATE_GROUPS,
  categoryDestination,
  createTools,
  toolRoute,
} from '../../data/toolTree.js'
import { AI_LIMITS, FREE_SAVE_LIMITS } from '../../config/plans.js'
import { COLOUR_SYSTEMS } from '../../config/colourSystems.js'
import { EXPORT_THEMES, freeFormats, proOnlyFormats, unbuiltFormats } from '../../config/exportFormats.js'
import { freeEditionKitNames } from '../../config/exportThemePicker.js'
import {
  cheapestPerMonth,
  purchasablePlans,
  resolvePlanLadder,
  savingsVsMonthly,
} from '../../config/planLadder.js'
import { ICON_PACK_FREE, ICON_PACK_TOTAL } from '../../data/iconPackCounts.js'
import { LIBRARY_TOTALS } from '../../data/libraryTotals.js'

// ═════════════════════════════════════════════════════════════════════════════
// EVERY NUMBER AND EVERY CAPABILITY CLAIM THE SPECTRUM PAGE MAKES, DERIVED.
// ═════════════════════════════════════════════════════════════════════════════
//
// "UIL4B - Spectrum.dc.html" is a MOCK. It is visually and structurally the
// source of truth for this page and it is worth nothing at all as a source of
// facts — it carries invented prices, an invented plan ladder, invented proof
// numbers and a handful of exports the product cannot build. The same trap the
// V2 design project walked into. So the rule for this page is the rule
// Plans.jsx states at the top of its own constants block:
//
//     If you are about to type a number or a capability into this file: don't.
//     Import it, or delete the claim.
//
// This module is where that import happens once, so Spectrum.jsx reads like a
// layout and `tests/unit/spectrum-truth.test.js` can check every claim against
// the module that decides it rather than against a screenshot.
//
// WHAT THE DESIGN CLAIMED AND WHAT IS ACTUALLY TRUE — each of these is a defect
// that would have shipped by copying the prototype:
//
//   MOCK                                  TRUTH (and its owner)
//   ───────────────────────────────────── ──────────────────────────────────────
//   "$4 / month", "was $4"                $7 monthly · $48 yearly, i.e. $4 a
//                                         month on the yearly cadence.
//                                         planLadder.js#approvedTotal
//   Offered billing cadences             Monthly and Yearly, derived from
//                                         planLadder.js. Quarterly is absent
//                                         from the offered ladder.
//   "Cancel Pro any time" · "Cancel? From  Cancelling works from the Stripe
//   the dashboard, in two clicks"          portal, at the end of the paid
//                                         period. "In two clicks" is not a
//                                         path anyone has counted, so it stays
//                                         out (spectrum-truth.test.js).
//   "138 kits exported · 27 designers ·   Fabricated. Removed entirely; nothing
//   4 studios · 9,176 palettes"            replaces it. See PROOF below.
//   "Copy as CSS, JSON, Tailwind or        CSS, JSON and Tailwind are `Soon` in
//   OKLCH" as an EXPORT                    exportFormats.js. Per-tool COPY is
//                                         real; the panel export is not.
//   "PDF · Figma · React · Tokens" chips  Two of those four do not exist.
//   "90 days of version history"          Nothing in this repo stores version
//                                         history. Claim deleted.
//   "Thirteen tools"                      True, and now counted rather than
//                                         typed — see TOOL_COUNT.
//   "1,240 ICONS · 48 PALETTES"           Counted off the real arrays.

/* ── The toolkit ──────────────────────────────────────────────────────────── */

const ALL_TOOLS = createTools()

// LIVE, AND NOT BETA.
//
// Count listed, live, non-beta tools. Hidden tools and beta output are
// excluded from the total; shipping a non-beta tool updates it automatically.
export const LIVE_TOOLS = ALL_TOOLS.filter((t) => !t.soon && !t.beta)
export const TOOL_COUNT = LIVE_TOOLS.length

const NUMBER_WORDS = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen',
  'seventeen', 'eighteen', 'nineteen', 'twenty',
]
/** Spelled out for prose, digits past twenty. "Thirteen tools", not "13 tools". */
export function numberWord(n, { capital = false } = {}) {
  const word = NUMBER_WORDS[n] || String(n)
  return capital ? word.charAt(0).toUpperCase() + word.slice(1) : word
}

/* ── The bench ────────────────────────────────────────────────────────────────
 *
 * The design's bench is four mock tool windows in a sticky scroll with a
 * numbered rail beside them. The panels are MOCKS OF OUR OWN TOOLS, so the
 * structure survives intact and only the contents change: each panel is one
 * Create category, in the tree's own order, showing that category's real tools
 * and opening at the route `categoryDestination()` gives.
 *
 * A category with nothing live is ABSENT rather than shown empty — UI Component
 * Builder has two tools and both are Soon, and a bench panel for a bench that is
 * not there is the "Soon badge over a disabled button" defect in a bigger frame.
 * Read off the flag, so shipping the group adds its panel.
 *
 * `glyph` names a NavIcon id, not a new drawing: the icon beside a category here
 * and the icon beside the same category in the nav mega-menu are one asset.
 */
export const BENCH = CREATE_GROUPS
  .map((group) => ({
    id: group.id,
    label: group.label,
    glyph: group.id,
    to: categoryDestination(group.id),
    tools: group.tools.filter((t) => !t.soon && !t.hidden),
  }))
  .filter((panel) => panel.tools.length > 0)
  .map((panel, i) => ({ ...panel, no: String(i + 1).padStart(2, '0') }))

/** A tool route by id, from the tree. Throws on an unknown id — the same
 *  contract Home.jsx relies on, so a renamed tool fails `npm run build`
 *  rather than shipping a dead link on the front door. */
export const route = toolRoute

/* ── What is in the library, counted ──────────────────────────────────────── */

export const LIBRARY_COUNTS = {
  palettes: LIBRARY_TOTALS.palettes,
  gradients: LIBRARY_TOTALS.gradients,
}

/* ── Plans ────────────────────────────────────────────────────────────────────
 *
 * DISPLAY-ONLY, AND DELIBERATELY. `resolvePlanLadder()` with no `prices`
 * argument returns the approved fallback prices and opens no request.
 * Home.jsx makes the same call for the same reason, stated in its own comment:
 * /plans is the one surface that quotes a live, currency-correct,
 * checkout-backed price, and the front door does not spend an LCP budget on a
 * fetch for a panel five screens down. This page is the front door.
 */
const RESOLVED = resolvePlanLadder()
/** Monthly and Yearly are the offered cadences. The purchasable filter keeps
 *  this list limited to plans with a checkout destination. */
export const LADDER = purchasablePlans(RESOLVED)
/** The honest headline figure: the cheapest per-month price among the tiers we
 *  will actually sell. planLadder.js: "Never typed into copy." */
export const CHEAPEST = cheapestPerMonth(RESOLVED)

export function ladderSaving(plan) {
  return savingsVsMonthly(plan, RESOLVED)
}

/** Each cadence's note, derived. A tier with a trial says so (`trialDays`
 *  mirrors what Stripe is told); one that beats monthly by a real margin says by
 *  how much; monthly states the thing a buyer would otherwise meet at the till.
 *  The same function Home.jsx computes, for the same reason. */
export function ladderNote(plan) {
  const bits = []
  const saving = ladderSaving(plan)
  if (saving) bits.push(`Save ${saving}%`)
  if (plan.trialDays) bits.push(`${plan.trialDays}-day free trial`)
  if (!bits.length) bits.push('No trial — bills immediately')
  return bits.join(' · ')
}

const SYSTEMS_TOTAL = COLOUR_SYSTEMS.length
const SYSTEMS_FREE = COLOUR_SYSTEMS.filter((s) => s.free)
const FREE_EXPORTS = freeFormats()
const PRO_EXPORTS = proOnlyFormats()
const UNBUILT_EXPORTS = unbuiltFormats()

// "Style guide (HTML)" → "HTML". Plans.jsx's own two helpers, because the two
// pages have to name the export offer identically or the visitor has met two
// different offers before they reach checkout.
const shortName = (f) => {
  const inParens = /\(([^)]+)\)\s*$/.exec(f.name)
  return inParens ? inParens[1] : f.name
}
const joinAnd = (items) => (items.length < 2
  ? items.join('')
  : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`)
export const listNames = (formats) => joinAnd(formats.map(shortName))

export const EXPORTS = {
  free: FREE_EXPORTS,
  pro: PRO_EXPORTS,
  unbuilt: UNBUILT_EXPORTS,
  freeNames: listNames(FREE_EXPORTS),
  proNames: joinAnd(PRO_EXPORTS.map((f) => f.name)),
  unbuiltNames: listNames(UNBUILT_EXPORTS),
}

/* ── The two plan cards ─────────────────────────────────────────────────────
 *
 * Every line is /plans's own claim about the same delta, read from the same
 * modules /plans reads. The design's Free list sold "Copy as CSS, JSON,
 * Tailwind or OKLCH" and its Pro list sold "90 days of version history"; the
 * first conflates the tools' per-tool Copy (real, unmetered) with the export
 * panel (three of those four formats are Soon), and the second names a feature
 * that does not exist anywhere in this repository.
 */
export const FREE_POINTS = [
  `All ${numberWord(TOOL_COUNT)} tools, most without an account`,
  `${AI_LIMITS.free.daily} AI generations a day, ${AI_LIMITS.free.monthly} a month`,
  'Every code copy, and one image download from each tool',
  `${FREE_SAVE_LIMITS.projects} saved projects, with ${FREE_SAVE_LIMITS.customIcons} icons in each`,
  `${SYSTEMS_FREE.length} colour systems (${SYSTEMS_FREE.map((s) => s.label).join(' and ')})`,
]

/** The one thing Free does NOT get, said out loud rather than left as a gap
 *  between two lists. Mobbin/Slash states a plan's exclusions in its own row
 *  rather than making the reader diff two columns:
 *  https://mobbin.com/sites/sections/23755ec5-0281-446a-b5b5-9433d63397c4
 *  On a page whose failure mode has twice been an overstated free tier, the
 *  exclusion is the more useful half. */
export { FREE_EXCLUSION } from '../../config/planFacts.js'

export const PRO_POINTS = [
  `${AI_LIMITS.pro.daily} AI generations a day, ${AI_LIMITS.pro.monthly} a month`,
  `All ${SYSTEMS_TOTAL} colour systems, plus HCT editing`,
  EXPORTS.proNames,
  'Unlimited saved projects and custom icons',
  'Style guides with no “Made with UI L4B” line',
]

export const COMPARE = [
  { group: 'THE TOOLS', label: `All ${numberWord(TOOL_COUNT)} tools`, free: 'Included', pro: 'Included' },
  { label: 'Where the work happens', free: 'Your browser', pro: 'Your browser' },
  { group: 'AI AND CONTROLS', label: 'AI generations', free: `${AI_LIMITS.free.daily} a day, ${AI_LIMITS.free.monthly} a month`, pro: `${AI_LIMITS.pro.daily} a day, ${AI_LIMITS.pro.monthly} a month` },
  { label: 'Colour systems', free: `${SYSTEMS_FREE.length} of ${SYSTEMS_TOTAL}`, pro: `All ${SYSTEMS_TOTAL}, plus HCT editing` },
  { group: 'YOUR WORK', label: 'Saved projects', free: String(FREE_SAVE_LIMITS.projects), pro: 'Unlimited' },
  { label: 'Icons per project', free: String(FREE_SAVE_LIMITS.customIcons), pro: 'Unlimited' },
  { label: 'Export formats', free: 'Every code copy, and one image download per tool', pro: 'Every format' },
  { label: 'Export mark', free: '“Made with UI L4B” line', pro: 'Removed' },
]

/* ── The reassurance row ──────────────────────────────────────────────────── */

// The design's three assurances, minus two: the cancellation chip (bringing it
// back is a homepage design call, not a fact fix) and a
// payment-reassurance tagline (tests/user-sim/62-retired-taglines.spec.js
// sweeps every prerendered route for it). The remaining two are true.
export const ASSURANCES = [
  { icon: 'lock', label: 'Image and video work happens in your browser' },
  { icon: 'check', label: `Most of the ${numberWord(TOOL_COUNT)} tools open without an account` },
]

/* ── The proof band ───────────────────────────────────────────────────────────
 *
 * THE DESIGN'S FOUR PROOF NUMBERS ARE GONE AND NOTHING COUNTS IN THEIR PLACE.
 *
 * "138 kits exported since we opened the toolkit · 27 designers building with it
 * every week · 4 studios using it on client work · 9,176 palettes generated"
 * under the heading "Don't just take it from us". None of those is measured
 * anywhere in this repository; the analytics this app has could not produce
 * three of them. They are placeholder proof, and shipping them on the front door
 * is the single most expensive sentence on this page.
 *
 * A three-up strip of countable figures is not a substitute either: it reads
 * as generic, which is why `.htools-facts` was deleted from this page.
 *
 * So the slot keeps its JOB — the last reassurance before the price — and
 * changes its EVIDENCE. Each row is a property of the product a visitor can
 * check in one click, in sentences this app already ships, with the tool that
 * proves it named beside it. It claims nothing about anyone else using it,
 * because we cannot yet say anything true about that.
 *
 * A REAL testimonial band belongs here the day there is a real testimonial.
 *
 * ON THE LANDING the band is rebuilt as drawn — heading, four count-up
 * figures, the rules above and below — with three library counts and the tool
 * count, each read off the array that decides it (PROOF_STATS below). Still no usage stats: the
 * product measures none, so every figure is about the toolkit itself. PROOF is
 * kept for any surface that still wants the three checkable rows.
 */
export const PROOF_STATS = [
  // live, non-beta tools in toolTree.js — the same count the bench states
  { value: TOOL_COUNT, label: 'tools, most open without an account' },
  // the true size of the library /discover/palettes renders
  { value: LIBRARY_TOTALS.palettes, label: 'palettes in the Discover library' },
  // the true size of the library /discover/gradients renders
  { value: LIBRARY_TOTALS.gradients, label: 'gradients in the Discover library' },
  // one row per pack in iconPackTiers.js, the Icon Library's own table (counted in iconPackCounts.js). The
  // label says how many of them the free plan opens, so the total does not
  // read as a promise to a free visitor.
  { value: ICON_PACK_TOTAL, label: `icon sets in the Icon Library, ${ICON_PACK_FREE} on the free plan` },
]

export const PROOF = [
  {
    claim: 'Nothing here is saved unless you ask.',
    note: 'Colour, type and image work runs in the browser.',
    toolId: 'file-converter',
    linkLabel: 'Open File Converter',
  },
  {
    claim: 'Every value is a real value you can copy out.',
    note: 'Contrast ratios are computed against the colours on screen, not quoted from a table.',
    toolId: 'contrast',
    linkLabel: 'Open Contrast Checker',
  },
  {
    claim: 'The limits are printed before you reach them.',
    note: `Free saves ${FREE_SAVE_LIMITS.projects} projects and runs ${AI_LIMITS.free.daily} AI generations a day. Both numbers are on the plan, on the tool and in the panel.`,
    to: '/plans',
    linkLabel: 'See the plans',
  },
]

/* ── FAQ ──────────────────────────────────────────────────────────────────────
 *
 * The design ships four. Three are kept — the answers hold — and the fourth ("Can I cancel? From the dashboard, in two
 * clicks, no email required.") is replaced, because nobody has counted a
 * two-click path to cancel; the portal cancels at the end of the paid period.
 *
 * Where an answer states a figure, the figure is interpolated rather than typed,
 * and where /plans already answers the same question its answer is used rather
 * than a second wording of it — a visitor who reads both pages has to meet one
 * product, not two.
 */
// The export answer, from the kit registry: the free kit, the Pro kits, and the one-per-tool rule for single files.
const exportFaqAnswer = () => {
  const kits = EXPORT_THEMES.filter((t) => !t.hidden).map((t) => t.name)
  const free = freeEditionKitNames()
  const pro = joinAnd(kits.filter((n) => n !== free))
  const soon = EXPORTS.unbuilt.length ? ` ${EXPORTS.unbuilt.length === 1 ? `One more format (${EXPORTS.unbuiltNames}) is` : `${EXPORTS.unbuilt.length} more formats (${EXPORTS.unbuiltNames}) are`} listed in the export panel as Soon: not built, so nobody has it and Pro does not sell it.` : ''
  return `${free ? `${free} is the free brand guidelines kit. ${pro} ${kits.length - 1 === 1 ? 'is' : 'are'} Pro. ` : `${joinAnd(kits)} ${kits.length === 1 ? 'is' : 'are'} Pro. `}Every code copy is free, and each tool gives Free one image download; every other download is Pro.${soon}`
}

export const FAQS = [
  {
    q: 'What counts as one generation?',
    a: 'One image described by the Alt Text generator, or one prompt produced by an AI tool. Browsing, editing palettes, building type scales, exporting a style guide and everything else in the toolkit are unmetered, because they run in your browser.',
  },
  {
    q: 'Is the Pro model different?',
    a: 'No, and we will not claim otherwise. Free and Pro run the same model today. Pro buys capacity, the advanced colour controls, and cleaner handoff — not different output from the same prompt.',
  },
  {
    q: 'Do my files get uploaded?',
    a: 'Image and video work happens in the browser.',
  },
  {
    q: 'Which export formats can I actually get?',
    a: exportFaqAnswer(),
  },
]
