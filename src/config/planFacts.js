// THE PLAN FACTS — one module every surface that describes Free and Pro reads.
//
// /plans, Settings → Plan and billing, the Pro upgrade modal and the checkout
// summary all describe what Free and Pro include. The lines live HERE, and
// every surface imports them — so a fact can only change in one place, and
// tests/unit/plan-facts.test.js fails if a surface grows its own list again.
//
// Every number is derived from the module that ENFORCES it; nothing is typed:
//   AI_LIMITS / FREE_SAVE_LIMITS → config/plans.js (mirror of api/_lib/plans.js)
//   COLOUR_SYSTEMS               → what the palette engine gates on
//   export formats               → config/exportFormats.js, which renders the buttons
//   libraries, icons, sizes      → data/libraryTotals.js, utils/lockedPreview.js, data/iconPackTiers.js,
//                                  utils/iconSize.js, utils/iconLineStyle.js
//   cadences, trials             → config/planLadder.js (mirror of api/_lib/pricing.js)
//   prices                       → /api/get-prices, passed in; never typed
//   the tool count               → data/toolTree.js, live and not beta
//
// DOM-free, React-free.

import { AI_LIMITS, FREE_SAVE_LIMITS } from './plans.js'
import { COLOUR_SYSTEMS } from './colourSystems.js'
import {
  EXPORT_THEME_EXPORTS,
  SHOWCASE_THEMES, creditedFormats, freeFormats, freeThemes, isThemeExportPro, proOnlyFormats, proThemes,
  styleGuideFormats,
} from './exportFormats.js'
import { PICKER_THEMES, freeEditionKitList, freeEditionKitNames } from './exportThemePicker.js'
import { FREE_KIT } from '../data/exportThemes.js'
import { FREE_TYPE_FORMAT, PRO_TYPE_FORMATS } from './typeFormats.js'
import { proMockupCount } from '../data/proScenes.js'
import { LIBRARY_TOTALS } from '../data/libraryTotals.js'
import { GALLERY_TIER_LIMITS } from '../utils/lockedPreview.js'
import { ICON_PACK_TIERS } from '../data/iconPackTiers.js'
import { CUSTOM_SIZE_MAX, CUSTOM_SIZE_MIN, ICON_SIZE_PRESETS } from '../utils/iconSize.js'
import { LINE_CORNERS, LINE_ENDS } from '../utils/iconLineStyle.js'
import { PLAN_LADDER, formatMoney, livePriceOf } from './planLadder.js'
import { createTools, PROMPT_LIBRARY_OPEN } from '../data/toolTree.js'
import { toolGroups } from '../data/toolGroups.js'
import { BILLED_EVERY } from '../utils/billingCadence.js'

const AI = AI_LIMITS

/** Every tool /tools lists: built, not hidden, beta included (the same toolGroups() list /tools
 *  renders). The ONE count: /plans, the landing, /learn/help and the dashboard all import it. */
export const LISTED_TOOLS = toolGroups({ betaGroup: true }).flatMap((g) => g.tools)
export const TOOL_COUNT = LISTED_TOOLS.length
// The listed tools that spend AI generations (each calls /api/ai). Read off the tool list, so a
// hidden or unbuilt AI tool never appears on the plan row.
const AI_TOOL_IDS = ['alt-text', 'auto-builder', 'ai-prompt', 'landing-prompts']
export const AI_TOOL_NAMES = createTools().filter((t) => AI_TOOL_IDS.includes(t.id) && !t.soon).map((t) => t.label)
const AI_ROW_LABEL = AI_TOOL_NAMES.length ? `AI generations (${AI_TOOL_NAMES.join(', ')})` : 'AI generations'


const NUMBER_WORDS = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen',
  'seventeen', 'eighteen', 'nineteen', 'twenty', 'twenty-one', 'twenty-two', 'twenty-three', 'twenty-four', 'twenty-five',
  'twenty-six', 'twenty-seven', 'twenty-eight', 'twenty-nine', 'thirty',
]
export function numberWord(n) {
  return NUMBER_WORDS[n] || String(n)
}

const SYSTEMS_TOTAL = COLOUR_SYSTEMS.length

// "Style guide (HTML)" → "HTML".
const shortName = (f) => {
  const inParens = /\(([^)]+)\)\s*$/.exec(f.name)
  return inParens ? inParens[1] : f.name
}
const joinAnd = (items) => (items.length < 2
  ? items.join('')
  : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`)
const listNames = (formats) => joinAnd(formats.map(shortName))
export const FREE_EXPORT_NAMES = listNames(freeFormats())
/** The free formats other than the UI kit, which the Free card names on its own. */
export const STYLE_GUIDE_EXPORT_NAMES = listNames(styleGuideFormats())
export const PRO_EXPORT_NAMES = joinAnd(proOnlyFormats().map((f) => f.name))

const capitalise = (text) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`

// The themes the export picker offers at launch: hidden (retired) themes are left out of every count and list.
const OFFERED_THEMES = PICKER_THEMES
// ships with the export themes
const THEME_COUNT = OFFERED_THEMES.length
// ships with the export themes
const joinNames = (themes) => joinAnd(themes.map((t) => t.name))
// ships with the export themes
// The Free themes the picker offers. The retired Free pair is hidden: the route still serves it, but no line may promise it.
const OFFERED_FREE_THEMES = freeThemes().filter((t) => !t.hidden)
// ships with the export themes
const FREE_THEME_NAMES = joinNames(OFFERED_FREE_THEMES)
// The free kit's name ('' while no kit is free, or the kit set is not offered).
const FREE_KIT_NAME = freeEditionKitNames()
// The offered themes Free cannot export in full: all but the free kit and any offered Free theme.
const PRO_ADDED_THEMES = OFFERED_THEMES.filter((t) => !(FREE_KIT_NAME && t.id === FREE_KIT) && !freeThemes().some((f) => f.id === t.id && !f.hidden))
// ships with the export themes
const PRO_THEME_NAMES = joinNames(PRO_ADDED_THEMES)
// ships with the export themes
// The exports a person picks; the brand kit rides inside the brand book.
const EXPORTS_PER_THEME = EXPORT_THEME_EXPORTS.filter((e) => !e.inside).length
// ships with the export themes
// The exports a person picks that some offered Free theme gives free (none while no offered theme is free).
const FREE_THEME_EXPORTS = EXPORT_THEME_EXPORTS
  .filter((e) => !e.inside && OFFERED_FREE_THEMES.some((t) => !isThemeExportPro(t.id, e.id)))
// ships with the export themes
// "Brand guidelines": what the offered Free themes give, as the start of a line ('' when there are none).
const FREE_THEME_EXPORTS_TITLE = capitalise(joinAnd(FREE_THEME_EXPORTS.map((e) => e.name.toLowerCase())))
// ships with the export themes
// The exports a Pro theme still gives a free account, each with the themes that give it: "the UI kit in Standards" (interim,
// until the Free pair has UI kits).
const PRO_THEME_GIFTS = EXPORT_THEME_EXPORTS
  .map((e) => ({ e, themes: proThemes().filter((t) => !isThemeExportPro(t.id, e.id)) }))
  .filter((g) => !g.e.inside && g.themes.length)
// ships with the export themes
const PRO_THEME_GIFTS_LINE = joinAnd(PRO_THEME_GIFTS.map((g) => `the ${g.e.short} in ${joinNames(g.themes)}`))
// ships with the export themes
// What the free kit gives a Free account ("the full Fieldwork brand kit"), read from the data; '' while no kit is free.
const FREE_KIT_LIST = freeEditionKitList()
// ships with the export themes
// What is free besides the offered Free themes: the free kit, then what a Pro theme gives away. Empty when nothing is.
const FREE_EXTRAS = [FREE_KIT_LIST, PRO_THEME_GIFTS_LINE].filter(Boolean)
// ships with the export themes
// The parts of the Free themed line, in order. The first is the offered Free themes' guidelines; with none, it is left out.
const FREE_THEMED_PARTS = [
  OFFERED_FREE_THEMES.length ? `${FREE_THEME_EXPORTS_TITLE} in ${OFFERED_FREE_THEMES.length} kits: ${FREE_THEME_NAMES}` : '',
  ...FREE_EXTRAS,
].filter(Boolean)
// ships with the export themes
// The Free line about the themed exports: "Brand guidelines in 3 export themes: A, B and C, plus the UI kit in Standards" when
// themes are free, else only what is free ("The UI kit in Standards").
export const freeThemedLine = () => {
  const [first = '', ...rest] = FREE_THEMED_PARTS
  return rest.length ? `${capitalise(first)}, plus ${joinAnd(rest)}` : capitalise(first)
}
// ships with the export themes
// What is free when no offered theme is: "The UI kit in Standards is free" ('' when nothing is).
const FREE_EXTRAS_LINE = FREE_EXTRAS.length
  ? `${capitalise(joinAnd(FREE_EXTRAS))} ${PRO_THEME_GIFTS.length + (FREE_KIT_LIST ? 1 : 0) > 1 ? 'are' : 'is'} free`
  : ''
// ships with the export themes
// The Pro-only exports of a theme, in the order the plan row names them.
const PRO_THEME_DOCS = EXPORT_THEME_EXPORTS
// ships with the export themes
// The panel group each theme export is drawn from, so the plan rows follow the themes' gating.
const THEME_EXPORT_GROUP = Object.freeze({ 'brand-guidelines': 'guidelines' })
// The theme exports free in some theme: the Free pair's, and any a Pro theme gives away.
const FREE_ANY_THEME_IDS = [...FREE_THEME_EXPORTS.map((e) => e.id), ...PRO_THEME_GIFTS.map((g) => g.e.id)]
const FREE_THEME_GROUPS = FREE_ANY_THEME_IDS.map((id) => THEME_EXPORT_GROUP[id])
// Panel formats free without the themes but Pro in every theme once they are live (none while Standards gives its UI kit).
const themedProFormats = () => freeFormats().filter((f) => Object.entries(THEME_EXPORT_GROUP)
  .some(([id, group]) => group === f.group && !FREE_ANY_THEME_IDS.includes(id)))
// ships with the export themes
const PRO_THEME_DOCS_TITLE = capitalise(joinAnd(PRO_THEME_DOCS.map((e) => e.short)))

/** What Free includes — /plans' Free card, in order. */
export const FREE_POINTS = Object.freeze([
  `All ${numberWord(TOOL_COUNT)} tools`,
  `${AI.free.daily} AI generations a day, ${AI.free.monthly} a month`,
  // A list of two or more takes the comma before "and"; one item reads "The UI kit in Standards and style guide exports in ...".
  FREE_KIT_NAME ? `${freeThemedLine()} as PDF, PNG pages and a website` : 'Preview every brand kit',
  `${FREE_SAVE_LIMITS.projects} saved projects, with ${FREE_SAVE_LIMITS.customIcons} icons in each`,
])

/**
 * The line Free carries and Pro removes. /plans, the homepage and Settings all
 * print this wording, so the line has one name wherever it appears.
 */
export const MADE_WITH_LINE = '“Made with UI L4B” line'

/** The one minus line on the Free card. */
export const FREE_EXCLUSION = `A small ${MADE_WITH_LINE} on exported files`

// The kinds of paid icon pack, in the order the plan lines name them. Every
// `tier: 'paid'` entry in data/iconPackTiers.js carries one as its `group`.
export const PAID_PACK_GROUPS = Object.freeze(['brand', 'flag', 'emoji', 'colour', 'animated'])
const PACK_GROUP_WORD = Object.freeze({ brand: 'brand', flag: 'flag', emoji: 'emoji', colour: 'coloured', animated: 'animated' })
const PAID_PACK_WORDS = PAID_PACK_GROUPS
  .filter((g) => Object.values(ICON_PACK_TIERS).some((t) => t.tier === 'paid' && t.group === g))
  .map((g) => PACK_GROUP_WORD[g])

// Round ends and round corners are free; the rest of each row is Pro.
const proLines = (rows) => joinAnd(rows.filter((o) => o.v !== 'round').map((o) => o.name.toLowerCase()))
const PRO_LINE_WORDS = `${proLines(LINE_ENDS)} ends, ${proLines(LINE_CORNERS)} corners`
const FREE_SIZE_NAMES = `${joinAnd(ICON_SIZE_PRESETS.map(String))}px`
const LIBRARY_CAP = GALLERY_TIER_LIMITS.free
const LIBRARY_CAP_SIGNED_OUT = GALLERY_TIER_LIMITS.anonymous
const SYSTEMS_FREE_COUNT = COLOUR_SYSTEMS.filter((s) => s.free).length
const CREDIT_FREE_NAMES = listNames(creditedFormats())
const CREDIT_NONE_NAMES = listNames(freeFormats().filter((f) => f.credit === false))
/** The free files with no place for the credit line, named for the FAQ. */
export const UNCREDITED_EXPORT_NAMES = CREDIT_NONE_NAMES
/** The free files that carry the credit line. */
export const CREDITED_EXPORT_NAMES = CREDIT_FREE_NAMES

/**
 * WHAT PRO ADDS, as the comparison groups /plans prints. Each row is one limit
 * or gate the product enforces, quoted from the module that enforces it:
 *   AI                  config/plans.js (api/_lib/plans.js is the server's copy)
 *   colour systems      config/colourSystems.js (the palette engine's gate)
 *   brand palettes      data/libraryTotals.js
 *   libraries           utils/lockedPreview.js GALLERY_TIER_LIMITS, data/libraryTotals.js
 *   icon packs          data/iconPackTiers.js (`tier: 'paid'` and its `group`)
 *   icon size, styles   utils/iconSize.js, utils/iconLineStyle.js
 *   saved work          config/plans.js FREE_SAVE_LIMITS
 *   exports             config/exportFormats.js
 */
export const proValue = () => Object.freeze([
  { group: 'AI', rows: [
    { label: AI_ROW_LABEL, free: `${AI.free.daily} a day, ${AI.free.monthly} a month`, pro: `${AI.pro.daily} a day, ${AI.pro.monthly} a month` },
  ] },
  { group: 'Colour', rows: [
    { label: 'Colour systems', free: `${SYSTEMS_FREE_COUNT} of ${SYSTEMS_TOTAL}`, pro: `All ${SYSTEMS_TOTAL}, plus nearest named colours` },
  ] },
  { group: 'Libraries', rows: [
    { label: 'Brand palettes', free: `${LIBRARY_TOTALS.freeBrandPalettes} of ${LIBRARY_TOTALS.brandPalettes}`, pro: `All ${LIBRARY_TOTALS.brandPalettes}` },
    {
      label: PROMPT_LIBRARY_OPEN ? 'Palette, gradient and prompt libraries' : 'Palette and gradient libraries',
      free: `First ${LIBRARY_CAP} of each, ${LIBRARY_CAP_SIGNED_OUT} when signed out`,
      pro: PROMPT_LIBRARY_OPEN
        ? `All ${LIBRARY_TOTALS.palettes} palettes, ${LIBRARY_TOTALS.gradients} gradients and ${LIBRARY_TOTALS.prompts} prompts`
        : `All ${LIBRARY_TOTALS.palettes} palettes and ${LIBRARY_TOTALS.gradients} gradients`,
    },
  ] },
  { group: 'Icons', rows: [
    { label: 'Icon packs', free: 'Outline and solid interface packs', pro: `Plus ${joinAnd(PAID_PACK_WORDS)} packs, and Carbon’s brand logos` },
    { label: 'Icon export size', free: FREE_SIZE_NAMES, pro: `Any size from ${CUSTOM_SIZE_MIN} to ${CUSTOM_SIZE_MAX}px` },
    { label: 'Icon line styles', free: 'Round ends and corners', pro: `Plus ${PRO_LINE_WORDS}` },
  ] },
  { group: 'Your work', rows: [
    { label: 'Saved projects', free: String(FREE_SAVE_LIMITS.projects), pro: 'Unlimited' },
    { label: 'Icons per project', free: String(FREE_SAVE_LIMITS.customIcons), pro: 'Unlimited' },
  ] },
  { group: 'Exports', rows: [
    // Once the themes are live the guidelines are free in the Free pair and the UI kit in Standards (this row says so).
    {
      label: 'Export kits',
      free: `Preview all ${THEME_COUNT}. ${[
        OFFERED_FREE_THEMES.length ? `${FREE_THEME_EXPORTS_TITLE} in ${OFFERED_FREE_THEMES.length}: ${FREE_THEME_NAMES}` : '',
        ...FREE_EXTRAS.map(capitalise),
      ].filter(Boolean).join('. ')}`,
      pro: `All ${THEME_COUNT}, with every export in each`,
    },
    ...[...themedProFormats(), ...proOnlyFormats().filter((f) => !FREE_THEME_GROUPS.includes(f.group))].map((f) => ({ label: f.name, free: f.group === 'guidelines' && FREE_KIT_NAME ? `Included in ${FREE_KIT_NAME}` : null, pro: 'Included' })),
    { label: 'Type Scale previews', free: 'Your fonts in sample colours', pro: 'Your fonts in your colours' },
    { label: 'Type Scale code', free: FREE_TYPE_FORMAT.label, pro: `Plus ${joinAnd(PRO_TYPE_FORMATS.map((f) => f.label))}` },
    {
      label: '“Made with UI L4B” line on exports',
      free: CREDIT_NONE_NAMES ? `Small line, except on ${CREDIT_NONE_NAMES}` : 'Small line',
      pro: 'Removed',
    },
  ] },
])
export const PRO_VALUE = proValue()

/**
 * The exports named under "Same on both plans". With the themes live the UI kit
 * is Pro and the guidelines are free in two themes, so neither is the same on
 * both plans and only the style guide and token files are listed here.
 */
export const sameExportNames = () => STYLE_GUIDE_EXPORT_NAMES

// ships with the export themes
// The export clause of the Pro line: every theme with its Pro documents.
export const proDocumentsLine = () => `All ${numberWord(THEME_COUNT)} kits, with the ${joinAnd(PRO_THEME_DOCS.map((e) => e.short))}`

/** What Pro adds — /plans' Pro card, Checkout, Settings and the upgrade modal, in order. */
export const PRO_POINTS = Object.freeze([
  `${AI.pro.daily} AI generations a day, ${AI.pro.monthly} a month`,
  `All ${SYSTEMS_TOTAL} colour systems, plus nearest named colours`,
  PROMPT_LIBRARY_OPEN ? 'Every palette, gradient and prompt, brand palettes included' : 'Every palette and gradient, brand palettes included',
  `${capitalise(joinAnd(PAID_PACK_WORDS))} icons, in any size and line style`,
  'Unlimited saved projects and custom icons',
  `${proDocumentsLine()}, and no ${MADE_WITH_LINE} on anything`,
])

// ── The long-form lists ──────────────────────────────────────────────────────
//
// The same facts as FREE_POINTS and PRO_POINTS, at the length a full-width plan
// section prints them: eight Free lines, ten Pro rows each with a sub-line and
// an icon key. FREE_POINTS and PRO_POINTS stay the short lists the other
// surfaces print; both are written from the constants above and below.

/** The Free card's minus line in the full-width plan section: the same line as FREE_EXCLUSION. */
export const FREE_EXCLUSION_FULL = FREE_EXCLUSION

const FREE_SYSTEM_LABELS = COLOUR_SYSTEMS.filter((s) => s.free).map((s) => s.label.toLowerCase())
const PRO_SYSTEM_ADDS = COLOUR_SYSTEMS.filter((s) => !s.free).map((s) => s.label.toLowerCase())
const AI_MULTIPLE = AI.pro.daily / AI.free.daily
const FREE_SYSTEMS_LINE = `${capitalise(joinAnd(FREE_SYSTEM_LABELS))} colour systems`
const FREE_ICON_SIZES_LINE = `Outline and solid icon packs, at ${numberWord(ICON_SIZE_PRESETS.length)} set sizes`

/** What Free exports from the tools, in one place for the cards and llms.txt. Only Palette, Tint and Semantic Colour
 *  make an image for everyone (KitPageSheet), so the line names those three. */
export const FREE_TOOL_EXPORT_LINE = 'CSS from every colour and type tool, plus images of your palettes, tints and status colours'

/** What Free includes, one line each, in the order a full-width Free card prints them. */
export const freeLines = () => Object.freeze([
  FREE_POINTS[0],
  FREE_POINTS[1],
  freeThemedLine(),
  FREE_TOOL_EXPORT_LINE,
  `${FREE_SAVE_LIMITS.projects} saved projects, with ${FREE_SAVE_LIMITS.customIcons} icons in each`,
  FREE_SYSTEMS_LINE,
  `The first ${LIBRARY_CAP} of each library`,
  FREE_ICON_SIZES_LINE,
])
export const FREE_LINES = freeLines()

/** Said beside Free's button to a signed-out reader: the tools open without an account, and what a free one adds. */
export const FREE_ACCOUNT_LINE = `Start without an account. A free one adds downloads, saving, AI and ${LIBRARY_CAP} of each library.`

// Nothing free in full: every theme is Pro's to add, so the line names them without a count.
const PRO_ADDS_ALL = PRO_ADDED_THEMES.length === THEME_COUNT
// ships with the export themes
const THEMES_ROW_SUB = PRO_ADDS_ALL
  ? `${PRO_THEME_NAMES}, each with every export it has.`
  : `${capitalise(numberWord(PRO_ADDED_THEMES.length))} more than Free: ${PRO_THEME_NAMES}. Each comes with every export it has.`
// ships with the export themes
const THEMES_ROW_SUB_PHONE = PRO_ADDS_ALL
  ? 'Each with every export it has.'
  : `${capitalise(numberWord(PRO_ADDED_THEMES.length))} more than Free, each with every export it has.`
// ships with the export themes
const DOCUMENTS_ROW_SUB = 'Your brand guidelines as PDF, PNG pages and an offline website in Toolbook, Foundry, Fieldwork and Daybook.'

// A row's id names its slot, not its words: 'export-themes' and 'export-documents'
// hold the theme rows.
const proRow = (id, icon, title, sub, phoneSub = sub) => Object.freeze({ id, icon, title, sub, phoneSub })

const proRowsById = () => Object.freeze(Object.fromEntries([
  proRow('white-label', 'shield-check', 'White-label exports', `No ${MADE_WITH_LINE} on any file you hand over.`),
  proRow('export-themes', 'layers', `All ${THEME_COUNT} kits`, THEMES_ROW_SUB, THEMES_ROW_SUB_PHONE),
  proRow('export-documents', 'book', PRO_THEME_DOCS_TITLE, DOCUMENTS_ROW_SUB),
  proRow('mockups', 'picture', 'Premium mockups', `${capitalise(numberWord(proMockupCount()))} mockups in your colours, inside the Palette preview.`),
  proRow('icon-packs', 'star', 'Premium icon packs', `${capitalise(joinAnd(PAID_PACK_WORDS))} packs, beside the free outline and solid sets.`),
  proRow('icon-tools', 'pencil', 'Icon editing tools', `Any export size from ${CUSTOM_SIZE_MIN} to ${CUSTOM_SIZE_MAX}px, ${PRO_LINE_WORDS}.`),
  proRow(
    'ai', 'sparkles',
    Number.isInteger(AI_MULTIPLE) ? `${capitalise(numberWord(AI_MULTIPLE))} times the AI` : 'More AI',
    `${AI.pro.daily} generations a day and ${AI.pro.monthly} a month, up from ${AI.free.daily} and ${AI.free.monthly}.`,
  ),
  proRow('colour-systems', 'colour-wheel', 'Every colour system', `All ${SYSTEMS_TOTAL}, adding ${joinAnd(PRO_SYSTEM_ADDS)}, plus nearest named colours.`),
  proRow('library', 'grid', 'The full library', `All ${LIBRARY_TOTALS.palettes} palettes, ${LIBRARY_TOTALS.brandPalettes} of them brand palettes, and ${LIBRARY_TOTALS.gradients} gradients.`),
  proRow('prompts', 'compass', 'Every prompt', `All ${LIBRARY_TOTALS.prompts} starting directions in the Prompt Library.`),
  proRow('saves', 'infinity', 'Unlimited saves', 'Projects and custom icons, kept in your account with no cap.'),
].map((row) => [row.id, row])))

const PRO_ROW_ORDER = Object.freeze([
  'white-label', 'export-themes', 'export-documents', 'mockups', 'icon-packs', 'icon-tools',
  'ai', 'colour-systems', 'library', 'prompts', 'saves',
])
// The AI row is lifted into the rows shown before the phone's "Show all".
const PRO_ROW_ORDER_PHONE = Object.freeze([
  'white-label', 'export-themes', 'export-documents', 'ai', 'mockups', 'icon-tools',
  'icon-packs', 'colour-systems', 'library', 'prompts', 'saves',
])

/**
 * What Pro adds, one row each ({ id, icon, title, sub, phoneSub }). `icon` is a
 * key, not a drawing. `phoneSub` is the shorter sub-line for a phone and equals
 * `sub` where there is no shorter one.
 */
export const proRows = ({ phone = false } = {}) => {
  const byId = proRowsById()
  // The prompts row only shows while the Prompt Library is open to everyone, the mockups row once a Pro scene is listed.
  const order = (phone ? PRO_ROW_ORDER_PHONE : PRO_ROW_ORDER).filter((id) => (id !== 'prompts' || PROMPT_LIBRARY_OPEN) && (id !== 'mockups' || proMockupCount() > 0))
  return Object.freeze(order.map((id) => byId[id]))
}

/** The rows in the order a full-width Pro card prints them. */
export const PRO_ROWS = proRows()

/** The rows in the phone's order. */
export const PRO_ROWS_PHONE = proRows({ phone: true })

/** How many PRO_ROWS_PHONE rows show before "Show all". */
export const PRO_PHONE_COLLAPSED_ROWS = 4

/** The line under the plans heading. */
export const plansLead = () => `Every tool keeps its own downloads, with no time limit. Pro adds all ${numberWord(THEME_COUNT)} kits, the ${joinAnd(PRO_THEME_DOCS.map((e) => e.short))}, white-label exports, ${Number.isInteger(AI_MULTIPLE) ? `${numberWord(AI_MULTIPLE)} times the` : 'more'} AI and ${PROMPT_LIBRARY_OPEN ? 'the whole library' : 'every palette and gradient'}.`
export const PLANS_LEAD = plansLead()

// ships with the export themes
/**
 * The export themes in words, derived from the theme list.
 */
export const THEME_FACTS = Object.freeze({
  count: THEME_COUNT,
  countWord: numberWord(THEME_COUNT),
  freeCount: OFFERED_FREE_THEMES.length,
  freeCountWord: numberWord(OFFERED_FREE_THEMES.length),
  proCount: PRO_ADDED_THEMES.length,
  freeNames: FREE_THEME_NAMES,
  proNames: PRO_THEME_NAMES,
  exportsPerTheme: EXPORTS_PER_THEME,
  exportsPerThemeWord: numberWord(EXPORTS_PER_THEME),
  // The themes the homepage showcase pictures: all but the Free pair, which draw the guidelines only.
  showcaseCount: SHOWCASE_THEMES.length,
  showcaseCountWord: numberWord(SHOWCASE_THEMES.length),
  // What the Free themes give, inside a running sentence: "brand guidelines".
  freeExports: FREE_THEME_EXPORTS_TITLE.toLowerCase(),
  // '' while no offered theme is free, so no label says "Free in 0 themes".
  freeTag: OFFERED_FREE_THEMES.length ? `Free in ${OFFERED_FREE_THEMES.length} themes` : '',
  // Running sentences spell their counts; labels (freeTag, the plan rows) print numerals, as the board does.
  // The Free themes in one line, for a card with a fixed height (its rows tag what is free in which theme): "Label and Swiss
  // Field are the Free themes". '' while no offered theme is free; `freeOnlyLine` then says what is free.
  freeThemesLine: OFFERED_FREE_THEMES.length ? `${FREE_THEME_NAMES} ${OFFERED_FREE_THEMES.length > 1 ? 'are the Free themes' : 'is the Free theme'}` : '',
  // What is free when no offered theme is: "The UI kit in Standards is free" ('' when nothing is).
  freeOnlyLine: FREE_EXTRAS_LINE,
  freeNote: OFFERED_FREE_THEMES.length
    ? `${FREE_THEME_EXPORTS_TITLE} ${FREE_THEME_EXPORTS.length > 1 || /s$/.test(FREE_THEME_EXPORTS_TITLE) ? 'are' : 'is'} free in ${numberWord(OFFERED_FREE_THEMES.length)} of the ${numberWord(THEME_COUNT)} themes, ${FREE_THEME_NAMES}${FREE_EXTRAS.length ? `, and ${joinAnd(FREE_EXTRAS)}` : ''}`
    : FREE_EXTRAS_LINE,
  // The homepage showcase's note under its tabs.
  showcaseNote: OFFERED_FREE_THEMES.length
    ? `These ${numberWord(SHOWCASE_THEMES.length)} themes are Pro. The ${FREE_THEME_EXPORTS_TITLE.toLowerCase()} are free in ${numberWord(OFFERED_FREE_THEMES.length)} more: ${FREE_THEME_NAMES}.`
    : `These ${numberWord(SHOWCASE_THEMES.length)} themes are Pro${FREE_EXTRAS.length ? `, apart from ${joinAnd(FREE_EXTRAS)}` : ''}.`,
})

// ── Cadences ─────────────────────────────────────────────────────────────────

/** The cadences a person can buy — a tier with no checkout is never offered. */
export const BILLING_OPTIONS = Object.freeze(PLAN_LADDER.filter((p) => p.checkoutPlan))
export const DEFAULT_BILLING = (BILLING_OPTIONS.find((p) => p.best) || BILLING_OPTIONS[0]).id
// The cadence wording lives in utils/billingCadence.js, the one source.
export { BILLED_EVERY }

// USD prints as "US$" in every offer label, as on /plans, so a bare "$" never reads as the visitor's own dollar.
const QUALIFIED = Object.freeze({ qualify: true })

/** Rounded once, the way planLadder rounds it: $48/12 is $4, never $3.99. */
export const perMonth = (total, months) => Math.round((total / months) * 100) / 100

/**
 * Every buyable cadence resolved against the live prices, carrying exactly
 * what /plans prints for it: the per-month amount, the saving against monthly
 * ("Save 17%", nothing under 5%), the trial, and the billed line.
 *
 * `prices` is usePrices().prices; `loaded` is useProPrice().loaded. No price →
 * `amountLabel: null` and `priceServiceDown: true`: an offer is never shown
 * without its amount.
 *
 * Only a price Stripe reports live, in this currency, counts (livePriceOf). A
 * cadence the service answers for with a fallback default has `available:
 * false`, no amount and an `unavailableNote`: it is never offered for
 * checkout. `priceServiceDown` is true only when NO cadence has a price. The
 * saving exists only when the monthly price is live in the same currency.
 */
export function resolveOffers({ prices, currency = 'usd', loaded = true } = {}) {
  const totalOf = (o) => (loaded ? livePriceOf(prices, o.liveKey, currency) : undefined)
  const monthly = BILLING_OPTIONS.find((o) => o.id === 'monthly')
  const monthlyTotal = monthly ? totalOf(monthly) : undefined
  const hasMonthly = typeof monthlyTotal === 'number'
  const offers = BILLING_OPTIONS.map((o) => {
    const total = totalOf(o)
    const has = typeof total === 'number'
    let saving = 0
    if (o.id !== 'monthly' && hasMonthly && has) {
      const pct = Math.round((1 - perMonth(total, o.months) / monthlyTotal) * 100)
      saving = pct >= 5 ? pct : 0
    }
    const trial = o.trialDays ? `, ${o.trialDays}-day free trial` : ''
    const billedNote = !has ? null : o.months > 1
      ? `Billed ${formatMoney(total, currency, QUALIFIED)} ${BILLED_EVERY[o.id]}${trial}, cancel any time. Keep every export you made.`
      : `Billed ${BILLED_EVERY[o.id]}${trial}, cancel any time. Keep every export you made.`
    return {
      id: o.id,
      label: o.label,
      months: o.months,
      checkoutPlan: o.checkoutPlan,
      trialDays: o.trialDays || 0,
      available: has,
      total: has ? total : null,
      amountLabel: has ? formatMoney(perMonth(total, o.months), currency, QUALIFIED) : null,
      totalLabel: has ? formatMoney(total, currency, QUALIFIED) : null,
      saving,
      savingLabel: saving > 0 ? `Save ${saving}%` : '',
      unavailableNote: loaded && !has ? `No ${currency.toUpperCase()} price for this billing period right now` : null,
      billedNote,
    }
  })
  return { offers, priceServiceDown: loaded && offers.every((o) => o.amountLabel === null) }
}

/**
 * THE ONE PRICE STATE every Pro button and price slot reads (/plans, /checkout,
 * Settings). Exactly one of:
 *   loading          the fetch has not settled
 *   retrying         the fetch has not settled, after a Retry the person pressed
 *   unreachable      settled, and Stripe has no live price for any cadence
 *   no-currency      Stripe has a live price, but none in this currency
 *   cadence-missing  the selected cadence has no price here, another one does
 *   live             the selected cadence has a price: the only state that sells
 *
 * `price` is useProPrice(); `offers` is resolveOffers().offers.
 */
export function priceState({ price, offers, selectedId, retrying = false } = {}) {
  if (!price?.loaded) return retrying ? 'retrying' : 'loading'
  const live = (id) => price.source?.[id] === 'live'
  const noLiveSource = !price.serviceAvailable || !BILLING_OPTIONS.some((o) => live(o.id))
  if (noLiveSource) return 'unreachable'
  // An amount sells only when its own cadence reports 'live'; a cadence with no
  // `source` entry is never live.
  const sellable = (o) => !!o.amountLabel && live(o.id)
  const list = offers || []
  const selected = list.find((o) => o.id === selectedId) || list[0]
  if (selected && sellable(selected)) return 'live'
  return list.some(sellable) ? 'cadence-missing' : 'no-currency'
}

/** Only a live price may open a checkout. Every other state links nowhere. */
export const canCheckout = (state) => state === 'live'

/** A Retry is the action in the states where asking again can change the answer. */
export const canRetryPrice = (state) => state === 'unreachable' || state === 'no-currency' || state === 'retrying'

/**
 * THE ONLY PLACE OUTAGE WORDS LIVE. Each surface imports these, so /plans,
 * /checkout and Settings cannot describe one outage three ways. "Unavailable"
 * is said once, in the price slot.
 *   word    the price slot (instead of an amount)
 *   line1   the note's first line      line2  its second line, or ''
 *   button  the label of the action in the Pro button slot, or null for the
 *           surface's normal Pro label
 *   under   the line under the button
 * `ctx` is { currencyLabel, selectedLabel, otherLabel }.
 */
const FREE_KEEPS_WORKING = 'Everything on Free keeps working.'
const RETRY_LABEL = 'Retry live pricing'
export const PRICE_STATE_COPY = Object.freeze({
  loading: () => ({ word: '—', line1: 'Checking the live price…', line2: '', button: null, under: '' }),
  retrying: () => ({ word: '—', line1: 'Checking the live price…', line2: '', button: 'Checking Stripe…', under: '' }),
  unreachable: () => ({
    word: 'Unavailable',
    line1: 'Stripe didn’t answer, so no checkout can start.',
    line2: 'Your card isn’t asked for until it does.',
    button: RETRY_LABEL,
    under: FREE_KEEPS_WORKING,
  }),
  'no-currency': ({ currencyLabel }) => ({
    word: 'Unavailable',
    line1: `Pro has no ${currencyLabel} price yet.`,
    line2: 'Checkout opens once it has one.',
    button: RETRY_LABEL,
    under: FREE_KEEPS_WORKING,
  }),
  'cadence-missing': ({ currencyLabel, selectedLabel, otherLabel }) => ({
    word: 'Unavailable',
    line1: `No ${currencyLabel} price for ${selectedLabel} yet.`,
    line2: `${otherLabel} can be bought in ${currencyLabel}.`,
    button: `Switch to ${otherLabel}`,
    under: FREE_KEEPS_WORKING,
  }),
  // A live state has no outage words: the surface prints the amount and its own terms.
  live: () => ({ word: null, line1: '', line2: '', button: null, under: '' }),
})

/* On /plans nobody has started paying, so an outage says what it means for the reader.
 *   bar    the line beside the docked bar's button, which sits away from the price.
 *   alone  that button's own words where very large text leaves the line no room. */
const PLANS_STATE_COPY = Object.freeze({
  unreachable: {
    word: 'Price not loaded',
    line1: 'Nothing has been charged.',
    line2: '',
    button: 'Try again',
    bar: 'We couldn’t load the Pro price.',
    alone: 'Reload the price',
  },
})

/** The words for one state, from the one table above; `surface: 'plans'` takes that page's own. */
export const priceStateCopy = (state, ctx = {}) => ({
  ...PRICE_STATE_COPY[state](ctx),
  ...(ctx.surface === 'plans' ? PLANS_STATE_COPY[state] : null),
})

/**
 * Which cadence a live subscription is on, or null when the record cannot say.
 *
 * The subscription document carries Stripe's `recurring.interval` (see
 * api/_lib/billing.js subscriptionDocFields). A quarterly price is
 * `interval: 'month'` with `interval_count: 3`, stored as `intervalCount`.
 * A `month` record with no stored count could be monthly or quarterly, so it
 * returns null: such a subscription says when it renews and not how often.
 * `interval_count` and an explicit `billingInterval` ('monthly' | 'quarterly'
 * | 'yearly') are read too.
 */
export function subscriptionCadence(sub) {
  if (!sub) return null
  if (['monthly', 'quarterly', 'yearly'].includes(sub.billingInterval)) return sub.billingInterval
  // A record that already spells the cadence out (checkout-status reports
  // `interval` as the checkout's own 'monthly' | 'quarterly' | 'yearly').
  if (['monthly', 'quarterly', 'yearly'].includes(sub.interval)) return sub.interval
  if (sub.interval === 'year') return 'yearly'
  if (sub.interval === 'month') {
    const count = Number(sub.intervalCount ?? sub.interval_count)
    if (count === 3) return 'quarterly'
    if (count === 1) return 'monthly'
    return null
  }
  return null
}

export const CADENCE_LABEL = Object.freeze({
  monthly: `Billed ${BILLED_EVERY.monthly}`,
  quarterly: `Billed ${BILLED_EVERY.quarterly}`,
  yearly: `Billed ${BILLED_EVERY.yearly}`,
})
