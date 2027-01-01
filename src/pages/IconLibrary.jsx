import { useState, useCallback, useRef, useEffect, useLayoutEffect, useMemo, useId, memo, Fragment } from 'react'
import { flushSync, createPortal } from 'react-dom'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useSubscription } from '../contexts/SubscriptionContext'
import { useTheme } from '../contexts/ThemeContext'
import { useProject } from '../contexts/ProjectContext'
import { useProModal, reportUpgradeGate } from '../contexts/ProModalContext'
import { useLoginPrompt } from '../contexts/LoginPromptContext'
import { lockScroll } from '../utils/scrollLock'
import { getLenis } from '../hooks/useSmoothScroll'
import useResultsScroll from '../hooks/useResultsScroll'
import useExportGate from '../hooks/useExportGate'
import { snapToTarget, stepFromKey } from '../utils/sliderKeys'
import { trackIconCopy } from '../utils/analytics'
import UIKitGuide from '../components/UIKitGuide'
import ColorPickerPop from '../components/ColorPickerPop'
import IconFacetBar from '../components/library/IconFacetBar'
import { SORT_KEYS, setLibrarySort, sortLibraryList, sortOptions, useLibrarySort } from '../utils/librarySort'
import useMediaQuery from '../hooks/useMediaQuery'
import { useCloseOnBack } from '../hooks/useCloseOnBack'
import useInViewPlayback, { allowsAnimatedPreview } from '../hooks/useInViewPlayback'
import { useAppearance } from '../contexts/AppearanceContext'
import { frameInfo, hasAnimation, staticFrame } from '../utils/animatedFrame'
import { subscribeLoopClock } from '../utils/loopClock'
import AccountHint from '../components/tool/AccountHint'
import SplitDownload from '../components/library/SplitDownload'
import { requestGlyphExport, glyphPngBlob } from '../utils/glyphExport'
import FooterGlyph from '../components/library/FooterGlyph'
import {
  ANIMATED_DOWNLOAD, animatedDownloadBlob, animatedDownloadFileName, downloadFileName, effectiveFormat,
  offersAnimatedDownload, readDownloadFormat, writeDownloadFormat,
} from '../utils/iconDownload'
import { saveBlobAs } from '../utils/saveBlobAs'
import useBuiltinIcons from '../hooks/useBuiltinIcons'
import { builtinIcons, loadBuiltinIcons } from '../utils/iconsBuiltin'
import { addRecentIcon, getRecentIcons, clearRecentIcons, restoreRecentIcons, recentIsFilled, SOLID_BUILTIN_PACK } from '../utils/recentIcons'
import { openInNewTab } from '../utils/newTab'
import { FREE_SAVE_LIMITS } from '../config/plans'
import { collectionToNames, createCollectionLoader, createLimiter } from '../utils/iconifyCollectionCache'
import { matchesRegular } from '../data/iconRegularRules'
import { expandQuery, builtinIconFor, POPULAR_ICON_QUERIES, suggestIconQueries } from '../data/iconConcepts'
import { collapseGlyphs, matchesSearchWeight } from '../utils/iconWeightCollapse'
import { rankIcons, readIconSearchCopyCounts } from '../utils/iconSearchRank'
import { candidatePacks, resolveStyles, styleCandidates } from '../utils/iconStyles'
import { COLORED_PACKS } from '../utils/iconEditable'
import { EDITABLE_PACKS, NOTE_FILL, iconCapabilities, likelyKind, readArtwork } from '../utils/iconCapabilities'
import { loadPackHead } from '../data/iconHeads'
import { isMulticolourSvg, isNearBlackMono, monochromeSvg } from '../utils/iconPaint'
import { colourChoice, normaliseGround, groundContrastNote, groundHex, groundVars, checkerUri } from '../utils/iconColourRow'
import { concatenatePackLists, orderIconsByPack } from '../utils/iconPackOrder'
import { consumeIconDraft, readIconDraft, validateIconDraft } from '../utils/iconHandoff'
import { lineTryKey, tryCopy } from '../utils/iconProTry'
import {
  STROKE_PX, STROKE_UNIT_REF, customIconStroke, draftStrokePx,
  parseViewBoxRect, strokeAttrForPx, strokeScaleCaption,
  transformScale, viewBoxOf, zoomedStroke,
} from '../utils/iconStroke'
import { MITER_LIMIT, applyBake, dotCap, measureBake, namesAStroke, takeDots, viewBoxText } from '../utils/iconBake'
import {
  CUSTOM_SIZE_MAX, CUSTOM_SIZE_MIN, DEFAULT_EXPORT_SIZE, ICON_SIZE_PRESETS, 
  freeSettings, isPresetSize, isProSetting, parseCustomSize,
} from '../utils/iconSize'
import {
  DEFAULT_LINE_CAP, DEFAULT_LINE_JOIN, LINE_CORNERS, LINE_ENDS, LINE_STYLES, isProLineStyle, lineStyleOf,
} from '../utils/iconLineStyle'
import { WIDE_INK, inkShape } from '../utils/glyphShape'
import { registerSymbolsSliced, symbolRef, touchSymbol } from '../utils/iconSprite'
import { cleanCustomIcons, customSymbolKey, customSymbolRef, registerCustomSymbols, saveGroupIcons } from '../utils/customIcons'
import GroupSavePicker from '../components/library/GroupSavePicker'
import { sanitiseSvgInline } from '../utils/svgSanitise'
import {
  endBandKind, iconsOpenTo, packsProAdds, pickTeaseIcons, teaseCellCount, teaseCellPlace, teaseColsFallback,
} from '../utils/iconEndBand'
import {
  SEARCH_TEASE_COPY, freeRowCandidates, isFreeRowPack, lockedSearchPacks, searchTeaseBand, searchTeaseKey, searchTeaseNeed, searchTeaseWhere, summariseLockedMatches,
} from '../utils/iconSearchTease'
// The closing arrow shared with the homepage's closing band.
import PhGlyph from '../components/spectrum/PhGlyph'
import { PH_ARROW_UP_RIGHT } from '../components/spectrum/phosphorNav'
// WHO SEES WHICH PACK. One editable table, no pack name in this file's logic —
// see src/data/iconPackTiers.js for the rule and for how to move a
// pack between tiers with a one-word edit.
import {
  ANIMATED_PACKS, ICON_GATE_COPY, anonPerPack, canSeeIcon, canSeePack, isAnimatedPack, isBlockedPack, proOnlyIconCount, tierOf, viewerTier, visibleIconNames, visiblePacks,
} from '../data/iconPackTiers'
import { ANON_ICON_CEILING, anonCapForCols, anonListMax, capAnonList } from '../data/iconGridRows'
// THE ANIMATED SETS NEVER TOUCH api.iconify.design FROM THE BROWSER. Their listing
// and glyphs come only from this client, which calls the server's Pro check.
import { ANIMATED_BATCH, animatedIcons, classifyAnimatedFailure, isAnimatedName, isPackScopedFailure } from '../utils/animatedIcons'
import {
  applyGlyphData, glyphKey, purgeAnimatedCaches, setAnimatedTier, staleAnimatedAnswer, animatedTierIsPaid,
} from '../utils/animatedIconCache'
// WHAT IS OWED TO THE PEOPLE WHO DREW THEM. Four of the sets below are Creative
// Commons Attribution sets and two of those are free-tier, so the credit under
// this grid is a licence CONDITION and not a nicety — see iconPackCredits.js.
import { ICON_PACK_CREDITS, creditRows, iconifyCredit } from '../data/iconPackCredits'
import { iconifyFetch, clearIconifyCooldown, iconifyCooldownUntil, fitsUrl, HELD_HEADER } from '../utils/iconifyFetch'
import { glyphChunkPlan } from '../utils/iconGroupGlyphs'
import { fetchCollectionSnapshot } from '../utils/iconCollectionSnapshot'
import { searchIcons, holdsSynonym, isRealMatch, preloadIconLexicon, tokenise, localMatches, planSearch, lexiconSoon, loadLexicon, loadedLexicon } from '../utils/iconSearch'
import GalleryEndGate from '../components/library/GalleryEndGate'
// The stylesheet families this surface needs, split out of the one
// render-blocking global sheet (see src/styles/deferred/). They ride this
// route's own lazy chunk, so they arrive with it and never with the homepage.
import { isCountUnknownError } from '../utils/projectCount'
import { isNotSavedError } from '../utils/sharedStore'
import '../styles/deferred/library.css'
import '../styles/pages/icon-editor.css'
import '../styles/deferred/tool-shell.css'
import { LOGODEV_BRANDS } from '../data/logoDevBrands.js'
import { useSearchEmpty } from '../hooks/useEventOnShow'
import { exportMade } from '../utils/productEvents'
// The attribution line's own sheet. It is NOT in library.css, deliberately: a
// licence condition should be editable — and reviewable — without opening a
// 900-line shared stylesheet, and a rule that disappears by accident here is a
// rule that takes a credit off the screen with it.

const API_LIMIT = 999

// What a search found in sets the viewer cannot open, remembered per
// (tier, chip, weight, query) so retyping a query costs no second request.
// Counts and pack labels only (see utils/iconSearchTease.js). Held for the
// session and trimmed oldest-first so it cannot grow without end.
const SEARCH_TEASE_CACHE = new Map()
const SEARCH_TEASE_CACHE_MAX = 60

// ONE HOST, BECAUSE THE OTHER TWO WERE NEVER A FALLBACK.
// `api.simplesvg.com` and `api.unisvg.com` are Iconify's documented mirrors and
// sat here as the retry path for exactly the outage this file keeps hitting.
// MEASURED, both from one machine and unauthenticated:
//   api.iconify.design  /collection?prefix=lucide -> 200
//   api.simplesvg.com   /collection?prefix=lucide -> 403
//   api.unisvg.com      /collection?prefix=lucide -> 403
// They do not rate-limit us, they refuse us outright, so every failure path in
// this file walked two guaranteed-403 hosts before giving up — three round
// trips of latency per failed icon, and a "fallback" that has never once
// returned a byte. Keeping them made the retry look survivable when it was
// not. The array shape stays so the loops below are unchanged and a real
// mirror can be added back the day one exists.
const API_HOSTS = [
  'https://api.iconify.design',
]

// Theme-adaptive tint for the GRID/rail only (inverts monochrome art in dark mode).
// The customizer Stage does NOT use this — it fixes contrast via a luminance swap.
const invClass = (pack) => (COLORED_PACKS.has(pack) ? '' : 'ig-inv')

// Curated cross-pack collections. A chip aggregates every pack in its group so
// "Coloured" shows colour icons from ALL colour packs, not just one — same for
// the other styles. `packs` are real Iconify prefixes.
const ICON_GROUPS = {
  // Coloured is the union of its three types (Brands, Flags, Flat), so the category with no type chosen lists all of them.
  coloured: { label: 'Coloured', packs: ['logos', 'devicon', 'skill-icons', 'token-branded', 'circle-flags', 'flag', 'flagpack', 'cif', 'flat-color-icons', 'vscode-icons'] },
  // Logo.dev stays out of Brands: it is not an Iconify set (no prefix to list or search, and the group browse path only speaks Iconify), its logos are hotlinked per query at our cost, and it carries a required credit. It is reached from the pack menu.
  // Simple Icons is monochrome, so it is not a coloured logo set: it stays in All and the pack menu.
  brands: { label: 'Brands', packs: ['logos', 'devicon', 'skill-icons', 'token-branded'] },
  flags: { label: 'Flags', packs: ['circle-flags', 'flag', 'flagpack', 'cif'] },
  flat: { label: 'Flat', packs: ['flat-color-icons', 'vscode-icons'] },
  // The animated sets (all Pro) and the stroke packs whose line style the customiser edits. Each is a category of its
  // own; the group key is how the browse paths scope to it.
  animated: { label: 'Animated', packs: [...ANIMATED_PACKS] },
  editable: { label: 'Editable', packs: [...EDITABLE_PACKS] },
}
// The category control's labels, and the packs each narrower category can hold (All holds every pack).
const CATEGORY_LABELS = { all: 'All', coloured: 'Coloured', animated: 'Animated', editable: 'Editable' }
const categoryPacks = (category) => (category === 'all' ? null : ICON_GROUPS[category]?.packs || null)
// The packs bundled with the app, which the outage fallback draws from. A category with none of them shows nothing
// while the icon service is out, and the notice says so rather than promising built-in icons.
const BUILTIN_PACKS = ['tabler', 'lucide', 'iconoir', 'heroicons', 'simple-icons']
const hasBuiltins = (category) => { const scope = categoryPacks(category); return !scope || scope.some((p) => BUILTIN_PACKS.includes(p)) }
// What the style bar offers outside All. Coloured's segments are group keys; the other two are packs.
const STYLE_OPTIONS = {
  coloured: [{ id: 'brands', label: 'Brands' }, { id: 'flags', label: 'Flags' }, { id: 'flat', label: 'Flat' }],
  animated: [{ id: 'line-md', label: 'Line MD' }, { id: 'svg-spinners', label: 'Spinners' }, { id: 'meteocons', label: 'Meteocons' }],
  editable: [{ id: 'lucide', label: 'Lucide' }, { id: 'tabler', label: 'Tabler' }, { id: 'iconoir', label: 'Iconoir' }, { id: 'heroicons', label: 'Heroicons' }],
}
// A search that matches nothing inside a category: names the category and the next step. The "search in All"
// step is a button under the line (see the empty block), not a word inside it.
const CATEGORY_EMPTY = {
  coloured: (q) => `No coloured icons match “${q}”. For brand names, search the pack menu's Real brand logos (Logo.dev).`,
  animated: (q) => `No animated icons match “${q}”. Clear the search to browse all three sets.`,
  editable: (q) => `No editable icons match “${q}”. Editable icons are the line icons in Lucide, Tabler, Iconoir and Heroicons.`,
}
// ?category= and ?style= (read once, on mount). An unknown value, or a style that does not belong to the category,
// falls back to the default without a word. In All the style is a weight; elsewhere it is the segment's id.
function iconStateFromParams(params) {
  return { ...iconScopeFromParams(params), q: params.get('q') || '' }
}
function iconScopeFromParams(params) {
  const asked = params.get('category')
  const category = asked === 'coloured' || asked === 'animated' || asked === 'editable' ? asked : 'all'
  const style = params.get('style') || ''
  if (category === 'all') {
    return { category, weight: style === 'bold' || style === 'fill' || style === 'duo' ? style : 'regular', pack: '', group: null }
  }
  const known = STYLE_OPTIONS[category].some((o) => o.id === style)
  if (category === 'coloured') return { category, weight: 'regular', pack: '', group: known ? style : 'coloured' }
  return { category, weight: 'regular', pack: known ? style : '', group: category }
}
// Emoji is not a category chip here (the Emoji tab owns emoji), but the sets still
// ride in the default "All packs" listing and stay in the pack menu.
const EMOJI_PACKS = ['twemoji', 'fluent-emoji', 'noto', 'openmoji']
// Cap each pack's contribution so a 5-pack aggregate stays snappy (the grid is
// windowed anyway — nobody scrolls past a few thousand).
const PER_PACK_CAP = 1500

// Every pack across every group, de-duped — the default "All packs" aggregate.
const INTERFACE_PACKS = ['lucide', 'tabler', 'iconoir', 'heroicons', 'ph', 'mdi', 'material-symbols', 'solar', 'fa6-solid', 'bxs', 'mingcute', 'carbon', 'fluent', 'pixelarticons', 'radix-icons', 'bi', 'iconamoon', 'icon-park-outline', 'icon-park-solid', 'icon-park-twotone', 'stash', 'glyphs', 'lets-icons', 'mynaui', 'majesticons', 'mage', 'akar-icons', 'gravity-ui', 'ant-design', 'tdesign', 'ion', 'hugeicons']
const ALL_PACKS = [...new Set([...INTERFACE_PACKS, 'simple-icons', ...ICON_GROUPS.coloured.packs, ...EMOJI_PACKS])]

// The category tray's options (All, Coloured, Animated, Editable) are built inside
// the component (`categoryOptions`) because a locked option has to say which tier
// opens it, and the tier is not a module-level fact. LibraryFilterGroup measures
// its sliding indicator off the active button, so a fresh options array re-runs
// that measurement: the array is memoised on the tier alone, a handful of changes
// in a session rather than one per render. Do not turn it back into a plain
// expression in the JSX.
//
// `custom` ("My Icons") is the user's own collection, not a member of ICON_GROUPS.

// Cap per pack for the default aggregate so we hold ~5k lightweight refs, not ~36k.
const ALL_INITIAL_PER_PACK = 250
// Pro-gated store of user-customised icons. NEVER read/written for non-Pro.
const CUSTOM_KEY = 'vs-custom-icons'
// What a menu, popover or dialog opened from the editor looks like in the DOM.
const CHILD_OVERLAY = '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], .pop'

// ── Logo.dev brand logos ──────────────────────────────────────────────────────
// The Iconify brand packs only cover logos that ship in those icon sets. Logo.dev
// serves virtually every company's real logo by name or domain, so it's the
// "any brand" pack. The token is PUBLISHABLE (safe client-side, like the Firebase
// web key) — VITE_-prefixed so it reaches the browser, with the public key as a
// fallback. There's no "list every logo" endpoint, so this pack browses a curated
// set of popular brands and lets search resolve any company by name. A missing
// logo comes back as a monogram (200 OK). Free-tier commercial use requires a
// visible attribution link back to logo.dev (rendered under the grid).
const LOGODEV_TOKEN = import.meta.env.VITE_LOGODEV_KEY || 'pk_L_3nxFHHQrOLmFuS16PsFQ'
// Build a logo image URL. `ref` is a domain (stripe.com) or a plain brand name;
// names are resolved through the /name/ path. Retina PNG so it stays crisp.
const logodevUrl = (ref, size = 128, theme) => {
  const clean = String(ref || '').trim()
  const path = clean.includes('.') ? encodeURIComponent(clean) : `name/${encodeURIComponent(clean)}`
  return `https://img.logo.dev/${path}?token=${LOGODEV_TOKEN}&size=${size}&format=png&retina=true${theme ? `&theme=${theme === 'light' ? 'light' : 'dark'}` : ''}`
}

// The stroke width the person last set, kept for this page session only. The next icon they
// open starts at the same weight, so a set stays consistent while they work. It is not stored:
// an icon opens at its own pack's width (`nativeStroke`) until the slider is moved here.
let sessionStroke = null
const rememberStroke = (v) => { sessionStroke = v }

// Edits left unsaved when Back closed the editor, for this page session: opening
// the same icon again picks them up. Keyed by account, so one person's never reach another.
const keptEdits = new Map()

// The preview ground is a viewing choice, not part of the icon: it is remembered
// per browser like the stroke, never exported and never saved with a custom.
const GROUND_KEY = 'vs-icon-ground'
function readGround() {
  try { return normaliseGround(localStorage.getItem(GROUND_KEY)) } catch { return normaliseGround() }
}
function writeGround(v) {
  try { localStorage.setItem(GROUND_KEY, v) } catch { /* private mode / quota: non-fatal */ }
}
const GROUND_OPTS = [
  { id: 'page', label: 'Page' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'checker', label: 'Checker' },
]

// The picture the upgrade popup shows beside a Pro control: the icon drawn on the stage's ground.
const PROOF_PX = 64
// The grounds come from the same table the editor paints and the contrast note measures.
const proofGround = (ground, theme) => (ground === 'page' ? undefined : (
  ground === 'checker'
    ? { backgroundImage: `url("${checkerUri(theme, 8)}")`, backgroundSize: '16px 16px' }
    : { background: groundHex(ground, theme) }
))

// Arrow keys (and Home / End) inside a radiogroup: focus moves to the neighbour (wrapping) and, unless
// it only opens a popup (marked data-opens-popup), selects it. Keys from anything inside a radio's popup
// (a colour pad, a hex field) are left alone: only a focused radio steers.
function steerRadios(e) {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
  const edge = e.key === 'Home' || e.key === 'End'
  if ((!step && !edge) || e.target.getAttribute('role') !== 'radio') return
  const radios = Array.from(e.currentTarget.querySelectorAll('[role="radio"]'))
    .filter(r => r === e.target || (!r.disabled && r.getAttribute('aria-disabled') !== 'true'))
  const at = radios.indexOf(e.target)
  if (at < 0) return
  e.preventDefault()
  // Home and End go to the first and last choice, as in any radio group.
  const next = edge ? radios[e.key === 'Home' ? 0 : radios.length - 1] : radios[(at + step + radios.length) % radios.length]
  next.focus()
  if (!next.hasAttribute('data-opens-popup')) next.click()
}

// The customiser's opening values. One table feeds the first-open seeds, what
// Reset restores, and the test for "does anything differ" (which shows Reset),
// so they can never disagree. The stroke is in pixels (see iconStroke.js).
const CUSTOMISER_DEFAULTS = Object.freeze({
  size: DEFAULT_EXPORT_SIZE,
  color: '',
  stroke: STROKE_PX.default,
  absStroke: false,
  cap: 'round',
  join: 'round',
  rotate: 0,
  flipH: false,
  flipV: false,
})

// ── Weights: Regular / Bold / Fill / Duo ─────────────────────────────────────
// the Regular/Bold/Fill/Duo tabs
// on the design's phone mock are built for real. A weight is not a CSS effect: it swaps
// every glyph for the weight the pack's own designers drew, which Iconify
// serves under a suffix on the same name. Only the packs that DRAW a weight
// offer it, and the table says exactly which:
//
//   Phosphor  (ph)         regular, -bold, -fill, -duotone   — all four
//   Heroicons              outline, -solid                   — Fill
//   Tabler                 outline, -filled (a subset)       — Fill
//   Iconoir                outline, -solid  (a subset)       — Fill
//   Fluent UI              -24-regular, -24-filled           — Fill
//   Bootstrap Icons        outline, -fill   (a subset)       — Fill
//   Pixelarticons          outline, -solid  (a subset)       — Fill
//   IconaMoon              bare, -bold, -fill, -duotone      — Bold, Fill, Duo
//   Stash Icons            bare, -solid, -duotone            — Fill, Duo
//   Glyphs                 bare, -bold, -duo                 — Bold, Duo (-outline stays out of Regular)
//   Lets Icons             bare, -fill, -duotone             — Fill, Duo
//   Myna UI Icons          bare, -solid                      — Fill
//
// Lucide draws one weight and so offers Regular only. A segment the current
// scope cannot honour is DISABLED with the reason (which packs do draw it),
// never faked with a thicker stroke. Heroicons' 16px and 20px solid sets are
// left out: they are drawn for other grids, so they are a size, not a weight.
//
// Nothing here widens what is fetched: a weight filters the names of packs the
// viewer may already browse, so the tier gate is untouched.
const ICON_WEIGHTS = [
  { id: 'regular', label: 'Regular' },
  { id: 'bold', label: 'Bold' },
  { id: 'fill', label: 'Fill' },
  { id: 'duo', label: 'Duo' },
]
const WEIGHT_RULES = {
  bold: {
    ph: n => /-bold$/.test(n),
    iconamoon: n => /-bold$/.test(n),
    glyphs: n => /-bold$/.test(n),
  },
  fill: {
    ph: n => /-fill$/.test(n),
    mingcute: n => /-fill$/.test(n),
    solar: n => /-bold$/.test(n),
    heroicons: n => /-solid$/.test(n) && !/-(?:16|20)-solid$/.test(n),
    tabler: n => /-filled$/.test(n),
    iconoir: n => /-solid$/.test(n),
    fluent: n => /-24-filled$/.test(n),
    bi: n => /-fill$/.test(n),
    pixelarticons: n => /-solid$/.test(n),
    iconamoon: n => /-fill$/.test(n),
    stash: n => /-solid$/.test(n),
    'lets-icons': n => /-fill$/.test(n),
    mynaui: n => /-solid$/.test(n),
  },
  duo: {
    ph: n => /-duotone$/.test(n),
    iconamoon: n => /-duotone$/.test(n),
    stash: n => /-duotone$/.test(n),
    glyphs: n => /-duo$/.test(n),
    'lets-icons': n => /-duotone$/.test(n),
  },
}
const WEIGHT_PACK_NAMES = { ph: 'Phosphor', heroicons: 'Heroicons', tabler: 'Tabler', iconoir: 'Iconoir', fluent: 'Fluent UI', bi: 'Bootstrap Icons', pixelarticons: 'Pixelarticons', iconamoon: 'IconaMoon', stash: 'Stash Icons', glyphs: 'Glyphs', 'lets-icons': 'Lets Icons', mynaui: 'Myna UI Icons' }
// A group draws Regular artwork, except Editable: it is a filter over line packs, so the style chosen in All still applies.
const drawnWeight = (groupKey, weight) => (groupKey && groupKey !== 'editable' ? 'regular' : weight)
const weightPacks = (weight) => Object.keys(WEIGHT_RULES[weight] || {})
// Collections use the pack's Regular artwork; other scopes honour the weight.
// `tier` also drops the icons a pack keeps for Pro (Carbon's logo-*), so a name the
// viewer may not have never becomes a cell, a glyph request or a search hit.
const keepWeight = (pack, names, weight, groupKey = null, tier) => {
  const open = visibleIconNames(pack, names, tier)
  if (drawnWeight(groupKey, weight) === 'regular') return open.filter(name => matchesRegular(pack, name))
  const rule = WEIGHT_RULES[weight]?.[pack]
  return rule ? open.filter(rule) : []
}
const matchesWeight = (pack, name, weight) => (
  weight === 'regular' ? matchesRegular(pack, name) : !!WEIGHT_RULES[weight]?.[pack]?.(name)
)

function buildSvgUrl(host, pack, name, params = {}) {
  // An animated set has no direct URL, ever: it loads through the server's Pro check.
  if (isAnimatedPack(pack)) return ''
  let url = `${host}/${pack}/${name}.svg`
  const parts = []
  if (params.size) { parts.push(`width=${params.size}`, `height=${params.size}`) }
  if (params.color) parts.push(`color=${encodeURIComponent(params.color)}`)
  if (params.rotate) parts.push(`rotate=${params.rotate}deg`)
  const flipVal = [params.flipH && 'horizontal', params.flipV && 'vertical'].filter(Boolean).join(',')
  if (flipVal) parts.push(`flip=${flipVal}`)
  if (params.download) parts.push('download=1')
  if (parts.length) url += '?' + parts.join('&')
  return url
}

async function fetchWithFallback(path, timeout = 4000) {
  let retryAfter = null
  for (const host of API_HOSTS) {
    try {
      const r = await iconifyFetch(`${host}${path}`, { timeout })
      if (r.ok) return r
      // A 429 says how long to wait, when the browser is allowed to read the header
      // (a refusal sent without CORS headers reaches us as a network error instead).
      if (r.status === 429) retryAfter = Number(r.headers.get('retry-after')) || retryAfter
    } catch { /* try next host */ }
  }
  throw Object.assign(new Error('All API hosts failed'), { retryAfter })
}

// Base SVG markup cache. Only the parameterless variant is cached — it's the
// only one the customizer requests, and params would fragment the cache for no
// benefit. `svgTextCache` holds the in-flight promise (concurrent callers
// dedupe); `svgTextReady` holds resolved text for synchronous reads, so the
// customizer can seed its stage on first paint with no "Loading…" flash.
const svgTextCache = new Map()
const svgTextReady = new Map()
const svgKey = glyphKey

function fetchSvgText(pack, name, params = {}) {
  // The block-list in iconPackTiers.js covers every path that takes an icon's markup.
  if (isBlockedPack(pack)) return Promise.reject(new Error('This icon set is not offered'))
  const cacheable = !params || Object.keys(params).length === 0
  const key = svgKey(pack, name)
  if (cacheable && svgTextCache.has(key)) return svgTextCache.get(key)
  const p = (async () => {
    // Animated sets: the server route, then the same standalone markup the grid builds.
    if (isAnimatedPack(pack)) {
      if (!(await loadGlyphBatch(pack, [name]))) throw new Error('Failed to fetch icon SVG')
      const text = glyphSvgText(pack, name)
      if (!text) throw new Error('Failed to fetch icon SVG')
      return text
    }
    for (const host of API_HOSTS) {
      try {
        const url = buildSvgUrl(host, pack, name, params)
        const r = await iconifyFetch(url, { timeout: 3000, persist: cacheable })
        if (r.ok) {
          const text = await r.text()
          // A 200 that is not SVG (a portal page, a cut-off body) is a failure, so
          // it is not kept below and the next ask goes back to the network.
          if (fitsUrl(url, r.headers.get('content-type'), text)) return text
        }
      } catch { /* try next host */ }
    }
    // A refused .svg (a rate limit answers without CORS headers) need not leave the editor
    // empty: the grid's glyph batch usually holds the same drawing.
    if (cacheable) {
      const local = glyphSvgText(pack, name)
      if (local) return local
      // A style sibling (star-filled from star) is not in the grid's batch: ask the same
      // JSON endpoint the grid uses for just this one name.
      if (await loadGlyphBatch(pack, [name])) {
        const asked = glyphSvgText(pack, name)
        if (asked) return asked
      }
    }
    throw new Error('Failed to fetch icon SVG')
  })()
  if (cacheable) {
    svgTextCache.set(key, p)
    // Failures aren't cached — a flaky network shouldn't poison the icon forever.
    p.then(txt => svgTextReady.set(key, txt)).catch(() => svgTextCache.delete(key))
  }
  return p
}

// Forget the markup held for an icon, so the next ask for it goes out again.
function evictSvgText(pack, name) {
  const key = svgKey(pack, name)
  svgTextCache.delete(key)
  svgTextReady.delete(key)
}

// Fire-and-forget warm-up on grid hover/focus, so by the time the click lands
// the customizer's base markup is usually already resolved.
const prefetchIconSvg = (icon) => {
  if (icon?.cdn && !icon.custom && !icon.logo && !isAnimatedPack(icon.pack)) fetchSvgText(icon.pack, icon.name).catch(() => {})
}

/* ── THE GRID ASKS FOR ONE FILE PER PACK, NOT ONE PER ICON ───────────────────

   THE BUG THIS EXISTS TO KILL. Every cell used to render
   `<img src="https://api.iconify.design/{pack}/{name}.svg?width=24&height=24">`.
   PAGE_SIZE is 120, so the first paint of this page fired 120 image requests at
   one host, on top of the 25 `/collection` requests `browseAll` already sends —
   ~145 requests to api.iconify.design from one IP, per load, before the visitor
   has scrolled once. Cloudflare answers that with error 1015 (rate limited by
   IP), which is precisely the breakage recorded at `noteGlyphFailure`
   below: the catalogue answered 200, every glyph came back 429, and because the
   API serves a rate-limited glyph as text/plain while the browser asked for an
   image, ORB blocked it and the <img> just failed. The page believed it was
   healthy and drew 120 blank cells.

   THE FIX. The Iconify API serves many icons in ONE request:
   `/{prefix}.json?icons=a,b,c` returns `{ icons: { a: {body}, … }, aliases, … }`.
   MEASURED: 60 lucide icons in a single response, HTTP 200, 14,977
   bytes. So a 120-cell page costs one request per PACK PRESENT (≈25 on the
   mixed "All packs" view, far fewer on a single pack or a group) instead of 120
   — and scrolling to the next page is usually free, because a pack's tranche is
   fetched generously and cached for the session.

   WHY THE MARKUP IS STILL AN <img>, NOT INLINE SVG. The obvious way to use the
   body is `dangerouslySetInnerHTML`. The only use in src is PhIcon, which
   injects the app's own bundled path data; third-party markup fetched at
   runtime is the worst possible thing to inject the same way. (The customiser
   stage is separate: it parses one SVG, sanitised on fetch or paste, into the
   DOM to edit it.) Composing the body into a `data:image/svg+xml` URI keeps
   the exact same <img> element, the same `ig-inv` tint, the same `loading="lazy"`, and the same canvas sampling in
   BrandGlyph (a data: URI does not taint a canvas, so that path stops needing
   CORS at all) — while SVG inside an <img> is a non-scripting context by spec,
   so a hostile body cannot run anything. Same pixels, no new attack surface.

   AND THE FAILURE IS NOW VISIBLE. This is the half that matters as much as the
   request count. A 429 on an <img> is invisible to JavaScript — that is how the
   old code shipped a page of blank cells believing the service was fine. A 429
   on a fetch() is a status code we can read, so a refusal now flips the SAME
   `loadError` the catalogue path sets, and the honest notice and built-in grid
   appear for the reason they were built. */

// 'pack:name' → svg body markup. Module scope, so it survives remounts.
const GLYPH_BODY = new Map()
// 'pack:name' → { w, h } when the icon overrides its pack's default box.
const GLYPH_BOX = new Map()
// pack → Set of names already requested (resolved or in flight), so a scroll
// that re-renders the same cells never re-asks for them.
const GLYPH_ASKED = new Map()

// One request carries up to GLYPH_CHUNK names (src/utils/iconGroupGlyphs.js).
// 60 measured at ~15KB; 100 keeps the URL well inside every proxy's limit and
// still lands under 30KB for a stroke pack. Which names share a request is
// fixed by position in the pack's listing, so a reload asks for the same URLs.

const askedFor = (pack) => {
  let s = GLYPH_ASKED.get(pack)
  if (!s) { s = new Set(); GLYPH_ASKED.set(pack, s) }
  return s
}

// The free row's tiles never warm anything: their drawings are asked for once, in a batch.
const noWarm = () => {}

// A batch that fails while the others succeed (one big flag pack timing out, say)
// must not leave its cells blank for the session. Its names come out of the asked
// set so a later pass asks again, but bounded: a name is retried at most
// GLYPH_RETRY_MAX times, and a pack is not re-asked inside GLYPH_RETRY_MS of its
// last failure, because Iconify rate-limits and a storm would make it worse.
const GLYPH_RETRY_MAX = 2
// 'pack:name' → the service has no icon of that name, or never answered for it in
// GLYPH_RETRY_MAX + 1 tries. Such a cell draws a quiet empty slot, not the loading
// skeleton, which would pulse for the rest of the session.
const GLYPH_MISSING = new Set()
const GLYPH_RETRY_MS = 3000
const GLYPH_FAILS = new Map() // 'pack:name' → failed attempts so far
const GLYPH_RETRY_AFTER = new Map() // pack → earliest time it may be asked again

// The glyph stores the animated-icon cache module writes into and purges.
const GLYPH_STORES = { body: GLYPH_BODY, box: GLYPH_BOX, missing: GLYPH_MISSING }

/**
 * Fetch one pack's worth of glyph bodies in a single request and fill the
 * caches. Resolves { ok: true } when the request was answered, and
 * { ok: false, kind } when it was not — the caller turns a failure into the
 * page's existing refused state rather than into 120 silently broken images.
 * `kind` says why (see classifyAnimatedFailure): only an animated set can fail
 * for a reason other than 'transient'. When a back-off was running and nothing
 * was sent, `kind` is 'held' and `heldUntil` says when it ends: the name was not
 * tried, so it is not a failure and must not use up a retry.
 */
async function loadGlyphBatchOutcome(pack, names) {
  if (!names.length) return { ok: true }
  let data
  try {
    if (isAnimatedPack(pack)) {
      // The server route checks the plan; a 401/403 throws and is classified below.
      data = await animatedIcons.glyphs(pack, names)
    } else {
      const url = `${API_HOSTS[0]}/${pack}.json?icons=${names.map(encodeURIComponent).join(',')}`
      const r = await iconifyFetch(url, { timeout: 8000 })
      if (r.headers.get(HELD_HEADER)) return { ok: false, kind: 'held', heldUntil: iconifyCooldownUntil(url) }
      // 429 (Cloudflare 1015) and 5xx land here as a readable status instead of
      // as a broken image nobody can see.
      if (!r.ok) return { ok: false, kind: 'transient' }
      data = await r.json()
    }
  } catch (err) {
    return { ok: false, kind: isAnimatedPack(pack) ? classifyAnimatedFailure(err) : 'transient' }
  }
  // An animated answer that lands after the viewer left Pro is dropped, not stored.
  if (!applyGlyphData(pack, names, data, GLYPH_STORES)) return { ok: false, kind: classifyAnimatedFailure(staleAnimatedAnswer()) }
  // Put the batch in the sprite before the answer is reported, so the cells that
  // paint on the tick that follows find their symbols already there.
  // A sprite failure must not hold the batch: its icons fall back to their data URIs.
  try { await registerGlyphSymbols(pack, names) } catch { /* drawn as images instead */ }
  return { ok: true }
}
const loadGlyphBatch = async (pack, names) => (await loadGlyphBatchOutcome(pack, names)).ok

/**
 * The <img> src for a batched glyph, or '' when its body has not arrived. The
 * body is Iconify's own markup for the icon; wrapping it in an <svg> root with
 * the right viewBox is all that turns it into a standalone file.
 */
// 'pack:name' → composed data URI. A body never changes once stored, so the
// encoded URI is built once rather than on every grid render.
// Bounded LRU: at most GLYPH_URI_MAX entries, least recently used dropped first.
const GLYPH_URI_MAX = 3000
const GLYPH_URI = new Map()
// The standalone SVG markup for a batched glyph, or '' when its body has not arrived.
function glyphSvgText(pack, name) {
  const key = svgKey(pack, name)
  const body = GLYPH_BODY.get(key)
  if (!body) return ''
  const box = GLYPH_BOX.get(key) || { w: 24, h: 24 }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.left || 0} ${box.top || 0} ${box.w} ${box.h}" width="${box.w}" height="${box.h}">${body}</svg>`
}
function glyphDataUri(pack, name) {
  const key = svgKey(pack, name)
  const hit = GLYPH_URI.get(key)
  if (hit) {
    GLYPH_URI.delete(key)
    GLYPH_URI.set(key, hit)
    return hit
  }
  const text = glyphSvgText(pack, name)
  if (!text) return ''
  const uri = svgToDataUri(text)
  GLYPH_URI.set(key, uri)
  while (GLYPH_URI.size > GLYPH_URI_MAX) {
    GLYPH_URI.delete(GLYPH_URI.keys().next().value)
  }
  return uri
}

// ── Inline sprite for monochrome packs ───────────────────────────────────────
// A monochrome pack icon is drawn as `<svg><use href="#id"/></svg>` from the one
// hidden sprite (utils/iconSprite.js) instead of as an <img> data: URI, which cost
// the browser one SVG document per icon. Coloured packs keep their <img>: the
// brand chip samples the decoded image for its contrast halo and aspect ratio,
// which a <use> has no pixels to give. Animated packs keep it too, because the
// sanitiser drops their <animate> elements.
const inSprite = (pack) => !COLORED_PACKS.has(pack) && !isAnimatedPack(pack)
// Sanitising a cold batch of 100 icons is one 28 ms task at 4x CPU (measured, median
// of 5), so it goes in runs of SPRITE_SLICE with a yield between them: the longest
// run is then about 15 ms.
const SPRITE_SLICE = 25
async function registerGlyphSymbols(pack, names) {
  if (!inSprite(pack)) return
  await registerSymbolsSliced(names.map((name) => ({ key: svgKey(pack, name), text: glyphSvgText(pack, name) })), SPRITE_SLICE)
}
/**
 * `#id` of the icon's symbol, '' when it is not in the sprite (use the data: URI).
 * Read-only: every body arrives through loadGlyphBatchOutcome, which registers
 * its batch, so a render never writes to the page. An icon the sprite has since
 * let go of (see SPRITE_MAX) is drawn from its data: URI instead.
 */
function glyphSymbolRef(pack, name) {
  return inSprite(pack) ? symbolRef(svgKey(pack, name)) : ''
}

// ── Brand-glyph contrast chips ───────────────────────────────────────────────
// Remember artwork measurements so scrolling or reopening never re-samples.
const glyphCache = new Map() // 'pack:name' or 'logodev:ref:theme' → artwork measurements

// A BRAND LOCKUP IS NOT A SQUARE MARK, AND THE GRID USED TO PRETEND IT WAS.
//
// Reported as many icons not rendering correctly. Measured on /create/icons under the Brand
// logos filter at 1440x900: `logos/aerospike` painted 24 x 2.1px inside its
// 24 x 24 box and `logos/active-campaign` 24 x 2.4px. Illegible - and NOT a
// fetch failure: all 120 mounted tiles loaded, every one the real artwork.
//
// TWO CAUSES, ONE SYMPTOM, and one measurement reaches both:
//   a) `logos` ships genuinely wide viewBoxes. Censused against the Iconify API:
//      839 of 1,880 (45%) are off-square, 625 (33%) exceed 2:1, worst `rolldown`
//      at 11.8:1 (512 x 43.39). Requesting ?width=24&height=24 pins the box and
//      leaves the viewBox alone, so the art letterboxes to a thin strip.
//   b) `devicon` ships 422 `-wordmark` entries on a SQUARE 128 x 128 canvas with
//      a horizontal lockup drawn small inside it. The aspect ratio is honest and
//      no viewBox handling can reach it - the artwork's own margins are the
//      problem. Examples: adonisjs-wordmark,
//      aerospike-wordmark, aframe-wordmark, akka-wordmark, algolia-wordmark.
//
// So the signal is the INK, not the box: the bounding box of the opaque pixels.
// That number is wide for (a) and for (b) alike.
//
// Colored/brand artwork keeps its own colours and sits straight on the page
// ground: the chip around it is a transparent slot, not a box. Artwork whose ink
// is near-black (or near-white in the light theme) would vanish on that ground,
// so the sampled ink tone also picks a one-pixel edge (`ig-chip--halo-*`) that never
// touches the artwork's colours. The measurement is remembered per icon, so
// scrolling or reopening never re-samples.

// The aspect ratio of the box the glyph's opaque pixels occupy, plus the tone of
// that ink (substantial dark neutral ink -> 'dark', near-white average ->
// 'light', anything else 'mid'), and the plate tone when four opaque corners say the
// art is a baked-in square (else null). Any failure
// (CORS taint, decode error) falls back to a square mid-tone ink box - which is exactly
// the treatment every icon had before this measurement existed, so a sampling
// failure degrades to the old behaviour rather than to a broken one.
//
// S is 64 rather than 24 because a 10:1 lockup occupies two rows of a 24px
// raster: enough to see, not enough to measure. At 64 it is a six-row band and
// the ratio is stable.
// Linear luminance below which a chosen icon colour counts as near-black (a saved
// icon's colour; sampleGlyph reads pixels and uses INK_DARK_NEUTRAL_MAX instead).
const INK_DARK_MAX = 0.05
// A file that animated before the sanitiser dropped its animation elements.
const ANIMATED_MARKUP = /<(?:animate|animateTransform|animateMotion|set)[\s/>]/i
// Per-pixel ceiling for the dark-neutral share in sampleGlyph. Dark greys through
// #5a5a5a (linear 0.10) sit under it; a mid-grey such as #666 (0.13) already has
// enough contrast on a dark page and gets no edge.
const INK_DARK_NEUTRAL_MAX = 0.11
const INK_LIGHT_MIN = 0.82
function sampleGlyph(img) {
  try {
    const S = 64
    const canvas = document.createElement('canvas')
    canvas.width = S
    canvas.height = S
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(img, 0, 0, S, S)
    const { data } = ctx.getImageData(0, 0, S, S)
    const toLin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }
    let sum = 0
    let n = 0
    let darkNeutral = 0
    let x0 = S, y0 = S, x1 = -1, y1 = -1
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 64) continue
      const [r, g, b] = [data[i], data[i + 1], data[i + 2]]
      const lum = 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b)
      sum += lum
      // Dark lettering can dominate a lockup whose coloured mark lifts its
      // average luminance. Ignore saturated ink and tiny dark details.
      if (lum < INK_DARK_NEUTRAL_MAX && Math.max(r, g, b) - Math.min(r, g, b) <= 48) darkNeutral++
      n++
      const p = i / 4
      const px = p % S
      const py = (p - px) / S
      if (px < x0) x0 = px
      if (px > x1) x1 = px
      if (py < y0) y0 = py
      if (py > y1) y1 = py
    }
    if (n === 0) return { ar: 1, cap: 1, ink: 'mid', opaqueCorners: false, plate: null }
    // The raster is SQUARE and drawImage stretched the art to fill it, so the
    // measured ink box is the true one divided by the image own aspect. Undoing
    // that is what makes one number cover both causes: a square-canvas devicon
    // wordmark contributes all of its width through the ink box (natural 1), a
    // wide logos viewBox contributes all of its width through the natural aspect
    // (ink box roughly square), and anything in between composes correctly.
    const { ar, cap } = inkShape({
      naturalW: img.naturalWidth,
      naturalH: img.naturalHeight,
      inkW: x1 - x0 + 1,
      inkH: y1 - y0 + 1,
      raster: S,
    })
    const lum = sum / n
    const corners = [0, S - 1, S * (S - 1), S * S - 1]
    const opaqueCorners = corners.every(p => data[p * 4 + 3] === 255)
    // A baked-in square's plate tone: the corners are plate, never artwork.
    const plate = opaqueCorners
      ? corners.reduce((t, p) => t + 0.2126 * toLin(data[p * 4]) + 0.7152 * toLin(data[p * 4 + 1]) + 0.0722 * toLin(data[p * 4 + 2]), 0) / 4
      : null
    return { ar, cap, ink: darkNeutral / n >= 0.25 ? 'dark' : lum > INK_LIGHT_MIN ? 'light' : 'mid', opaqueCorners, plate }
  } catch { return { ar: 1, cap: 1, ink: 'mid', opaqueCorners: false, plate: null } }
}


// Brand artwork keeps its colours in a transparent, fixed-size slot.
// Which halo (if any) keeps ink that matches the page ground readable: near-black
// ink on the dark theme gets a light halo, near-white ink on the light theme a dark one.
// A flag or emoji never gets one: its average tone says little about its edge, and its
// outline is part of the artwork.
const FLAG_PACKS = new Set([...ICON_GROUPS.flags.packs, 'twemoji'])
const haloFor = (ink, theme, pack) => {
  if (FLAG_PACKS.has(pack)) return ''
  return ink === 'dark' && theme !== 'light' ? 'halo-light' : ink === 'light' && theme === 'light' ? 'halo-dark' : ''
}

// Single-colour near-black pack art (GitHub, Apple, Vercel, X) is drawn in the page's
// own ink in the grid, like a mono icon, instead of keeping its black behind a ring: the
// same brand then reads solid in the Iconify and Logo.dev grids. Only the display
// changes; the markup, copy and download keep the art's own colours. Mixed wordmarks
// (more than one paint) are not this and keep their ring. The answer for a name never
// changes once its body has arrived, so it is worked out once.
const SOLID_INK = new Map() // 'pack:name' → true when the art is one near-black colour
function readsAsThemeInk(pack, name) {
  if (FLAG_PACKS.has(pack)) return false
  const key = svgKey(pack, name)
  const known = SOLID_INK.get(key)
  if (known !== undefined) return known
  const text = glyphSvgText(pack, name)
  if (!text) return false
  const solid = isNearBlackMono(text, INK_DARK_MAX)
  SOLID_INK.set(key, solid)
  return solid
}

// Ink tone already known for an icon in the customiser or My Icons: the grid's
// measurement of the same pack glyph, else one taken from the saved markup.
const SAVED_INK = new Map() // saved-icon key → 'dark' | 'light' | 'mid'
function measuredInk(icon, brandKey) {
  if (brandKey) return glyphCache.get(brandKey)?.ink || null
  if (icon?.custom) return glyphCache.get(svgKey(icon.pack, icon.base))?.ink || SAVED_INK.get(icon.key) || null
  return null
}
// Ink tone of standalone SVG markup, read through an off-screen image.
function sampleSvgInk(svgText, done) {
  const img = new Image()
  img.onload = () => done(sampleGlyph(img).ink)
  img.src = svgToDataUri(svgText)
}

function BrandGlyph({ pack, name, src, gone = false }) {
  const key = svgKey(pack, name)
  const { theme } = useTheme()
  const [shape, setShape] = useState(() => glyphCache.get(key) || { ar: 1, cap: 1, ink: 'mid' })
  const cached = glyphCache.get(key)
  if (cached && cached !== shape) setShape(cached)
  // 'wait' until the <img> loads, 'in' for a load that was watched (it fades),
  // 'ready' for artwork already measured on an earlier mount (no fade), 'fail'
  // when the image errored. Reset when the cell is handed a different icon.
  const [load, setLoad] = useState(() => ({ key, phase: cached ? 'ready' : 'wait' }))
  let phase = load.phase
  if (load.key !== key) {
    phase = cached ? 'ready' : 'wait'
    setLoad({ key, phase })
  }
  const onLoad = (e) => {
    setLoad((l) => (l.key === key && l.phase === 'wait' ? { key, phase: 'in' } : l))
    if (glyphCache.has(key)) return
    const next = sampleGlyph(e.currentTarget)
    glyphCache.set(key, next)
    setShape(next)
  }
  const onError = () => setLoad({ key, phase: 'fail' })
  const wide = shape.ar > WIDE_INK
  const solidInk = !!src && readsAsThemeInk(pack, name)
  const halo = solidInk ? '' : haloFor(shape.ink, theme, pack)
  const waiting = !gone && (!src || phase === 'wait')
  return (
    <span
      className={`ig-chip${wide ? ' ig-chip--wide' : ''}${halo ? ` ig-chip--${halo}` : ''}${waiting ? ' ig-chip--wait' : phase === 'in' ? ' ig-chip--in' : ''}`}
      style={wide ? { '--ig-wide-cap': shape.cap } : undefined}
    >
      {src && (
        <img
          src={src}
          className={[phase === 'wait' ? 'ig-glyph-pending' : phase === 'in' ? 'ig-glyph-in' : '', solidInk ? 'ig-inv' : ''].filter(Boolean).join(' ')}
          loading="lazy"
          alt={name}
          onLoad={onLoad}
          onError={onError}
        />
      )}
    </span>
  )
}

// Previously painted sources skip the loading fade on remount.
const paintedSrc = new Set()
// `twin` is the other form of the same icon (an animated glyph and its still): it
// counts as painted once this one has, so swapping between them does not fade in again.
function MonoGlyph({ src, twin, className, alt, onError }) {
  const [phase, setPhase] = useState(() => (paintedSrc.has(src) ? 'ready' : 'wait'))
  const [seen, setSeen] = useState(src)
  if (seen !== src) {
    setSeen(src)
    setPhase(paintedSrc.has(src) ? 'ready' : 'wait')
  }
  const state = phase === 'wait' ? 'ig-glyph-pending' : phase === 'in' ? 'ig-glyph-in' : ''
  return (
    <img
      src={src}
      width="24"
      height="24"
      className={[className, state].filter(Boolean).join(' ')}
      loading="lazy"
      alt={alt}
      onLoad={(e) => {
        // A wide mark (a wordmark) would shrink to a sliver in the square box: it gets a wider one.
        const art = e.currentTarget
        if (art.naturalHeight > 0 && art.naturalWidth / art.naturalHeight > 1.6) art.dataset.wide = ''
        paintedSrc.add(src)
        if (twin) paintedSrc.add(twin)
        setPhase((p) => (p === 'wait' ? 'in' : p))
      }}
      onError={(e) => {
        setPhase('fail')
        if (onError) onError(e)
      }}
    />
  )
}

// An animated-pack glyph (an <img> of the full SMIL markup).
//  - Only a cell in view animates: `cellRef` is the grid cell, watched by the shared
//    in-view observer. Reduced motion and data saver register nothing.
//  - A looping icon (repeats for ever) plays natively while in view and shows its
//    still off screen, and always when motion is not allowed.
//  - A play-once icon keeps its own markup (it plays on mount, as it always has) and,
//    while in view, restarts on the shared clock, staggered by position so the grid
//    does not blink as one. A restart is a re-mount of the <img>.
function AnimatedGlyph({ src, cellRef, idx, className, alt, onError }) {
  const { reducedMotion } = useAppearance() || {}
  const info = frameInfo(src)
  const canPlay = !!info?.animated && allowsAnimatedPreview(reducedMotion)
  const inView = useInViewPlayback(cellRef, canPlay)
  const [run, setRun] = useState(0)
  const restarts = canPlay && inView && !info.looping
  useEffect(() => {
    if (!restarts) return undefined
    let t = 0
    const off = subscribeLoopClock(() => {
      clearTimeout(t)
      t = setTimeout(() => setRun((n) => n + 1), (idx % 6) * 150)
    })
    return () => { off(); clearTimeout(t) }
  }, [restarts, idx])
  const still = !!info?.animated && info.looping && !(canPlay && inView)
  const shown = still ? info.still : src
  return <MonoGlyph key={run} src={shown} twin={info?.animated && info.looping ? (still ? src : info.still) : undefined} className={className} alt={alt} onError={onError} />
}

// ── Grid cell ────────────────────────────────────────────────────────────────

// The pack a cell names under its label; see the note at `renderGrid`.
const packOf = (icon) => (icon.logo ? 'logo.dev' : (icon.custom ? null : icon.pack || null))

const gridShowsPack = (list) => {
  let firstPack = null
  for (const icon of list) {
    const pack = packOf(icon)
    if (!pack) continue
    if (firstPack === null) firstPack = pack
    else if (pack !== firstPack) return true
  }
  return false
}

// What a cell is called to assistive tech: the action, the icon, and the pack
// when the grid mixes packs (the visible label only appears on hover).
const cellLabel = (icon, packName) => {
  const base = icon.logo ? `Copy ${icon.name} logo URL` : `Customise ${icon.name}`
  return packName ? `${base}, ${packName}` : base
}

// Hover warm-up waits for the pointer to rest. Scrolling drags every cell it
// passes under the pointer through mouseenter, so warming on enter queued one
// markup request per cell crossed. One shared timer means only the cell the
// pointer settles on is fetched. Focus still warms at once (see IconCell).
const WARM_DELAY_MS = 150
let warmTimer = 0
const warmSoon = (icon) => {
  clearTimeout(warmTimer)
  warmTimer = setTimeout(() => prefetchIconSvg(icon), WARM_DELAY_MS)
}
const warmCancel = () => clearTimeout(warmTimer)

// Saved artwork uses a transparent slot, with a halo from its chosen colour
// or measured ink tone when it matches the page ground.
function SavedPackGlyph({ icon }) {
  const { theme } = useTheme()
  const [measured, setMeasured] = useState(null)
  const luminance = icon.color ? relativeLuminance(icon.color) : null
  const ink = luminance !== null
    ? (luminance < INK_DARK_MAX ? 'dark' : luminance > INK_LIGHT_MIN ? 'light' : 'mid')
    : measuredInk(icon, null) || measured || 'mid'
  const onLoad = (e) => {
    if (measuredInk(icon, null)) return
    const next = sampleGlyph(e.currentTarget).ink
    if (icon.key) SAVED_INK.set(icon.key, next)
    setMeasured(next)
  }
  const halo = haloFor(ink, theme, icon.pack)
  return (
    <span className={halo ? `ig-chip ig-chip--${halo}` : 'ig-chip'}>
      <img src={svgToDataUri(icon.svg)} width="24" height="24" loading="lazy" alt={icon.name} onLoad={onLoad} />
    </span>
  )
}

// A baked light plate stands out hard on the dark page. When the theme variant
// comes back as one, the default variant is sometimes a darker plate, so it is
// sampled once off-screen and used instead when it is clearly darker.
const PLATE_LIGHT_MIN = 0.5
const PLATE_DARKER_BY = 0.25
function probeDefaultPlate(ref, themePlate, done) {
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.onload = () => {
    const next = sampleGlyph(img)
    if (next.opaqueCorners && next.plate !== null && next.plate < themePlate - PLATE_DARKER_BY) done({ ...next, useDefault: true })
  }
  img.src = logodevUrl(ref, 64)
}

// Sample each logo variant once. Only baked-in opaque corners get rounded, with
// a hairline on the plate's own edge (CSS) in place of the halo; transparent
// marks stay unrounded and the halo follows the artwork's ink. A load the
// browser refuses for CORS is shown plain: no sampling, so no halo or rounding.
// Logo.dev serves these brands only on their own white app-icon square, which
// reads as a white box on the dark page. On dark, the tile shows the brand's
// transparent mark from SVG Logos (CC0) instead. Brands whose only mark is dark
// (PayPal, Visa, Notion, Anthropic) keep the plate, because their mark would
// vanish on the dark ground. Copy and download still give the Logo.dev file.
// The marks arrive in ONE batched request for all of them, like every other
// glyph; until it lands, or if it fails, the tile shows the Logo.dev plate.
const DARK_LOGO_MARKS = Object.freeze({
  'microsoft.com': 'microsoft-icon',
  'meta.com': 'meta-icon',
  'youtube.com': 'youtube-icon',
  'shopify.com': 'shopify',
  'salesforce.com': 'salesforce',
  'airtable.com': 'airtable',
})

let darkMarksBatch = null
const loadDarkMarks = () => {
  darkMarksBatch ||= loadGlyphBatch('logos', Object.values(DARK_LOGO_MARKS)).then((ok) => {
    if (!ok) darkMarksBatch = null
    return ok
  })
  return darkMarksBatch
}

function LogoDevGlyph({ icon }) {
  const { theme } = useTheme()
  const key = `logodev:${icon.ref}:${theme}`
  const darkMark = theme !== 'light' ? DARK_LOGO_MARKS[icon.ref] : null
  const [, setMarkReady] = useState(0)
  const markUri = darkMark ? glyphDataUri('logos', darkMark) : ''
  useEffect(() => {
    if (!darkMark || markUri) return undefined
    let live = true
    loadDarkMarks().then((ok) => { if (ok && live) setMarkReady((n) => n + 1) })
    return () => { live = false }
  }, [darkMark, markUri])
  const [measured, setMeasured] = useState(null)
  const [plainKey, setPlainKey] = useState(null)
  const plain = plainKey === key
  const shape = plain ? null : glyphCache.get(key) || (measured?.key === key ? measured.shape : null)
  const halo = shape?.opaqueCorners ? '' : haloFor(shape?.ink, theme, 'logodev')
  const onLoad = (e) => {
    if (plain) return
    if (!glyphCache.has(key)) {
      const next = sampleGlyph(e.currentTarget)
      glyphCache.set(key, next)
      if (theme !== 'light' && next.opaqueCorners && next.plate > PLATE_LIGHT_MIN) {
        probeDefaultPlate(icon.ref, next.plate, (darker) => {
          glyphCache.set(key, darker)
          setMeasured({ key, shape: darker })
        })
      }
    }
    setMeasured({ key, shape: glyphCache.get(key) })
  }
  if (markUri) {
    return (
      <span className="ig-chip" data-mark-source="svg-logos">
        <img
          src={markUri}
          width="28"
          height="28"
          className="ig-logo"
          loading="lazy"
          alt={icon.name}
        />
      </span>
    )
  }
  return (
    <span className={`ig-chip${halo ? ` ig-chip--${halo}` : ''}`}>
      <img
        key={plain ? `${key}:plain` : key}
        {...(plain ? {} : { crossOrigin: 'anonymous' })}
        src={logodevUrl(icon.ref, 64, shape?.useDefault ? undefined : theme)}
        width="28"
        height="28"
        className={`ig-logo${shape?.opaqueCorners ? ' ig-logo--square' : ''}`}
        loading="lazy"
        alt={icon.name}
        onLoad={onLoad}
        onError={plain ? undefined : () => setPlainKey(key)}
      />
    </span>
  )
}

// A sprite cell. The effect is the one place a drawn icon is marked as recently
// used: it runs when the cell mounts (a page revealed, a ghost restored), not on
// every render of the grid.
function SpriteGlyph({ href, symKey, className }) {
  useEffect(() => { touchSymbol(symKey) }, [symKey])
  return (
    <svg width="24" height="24" className={className} aria-hidden="true" focusable="false">
      <use href={href} />
    </svg>
  )
}

// One glyph renderer for custom (saved), logo, CDN and embedded icons.
// `src` is the batched CDN data URI, passed in so a cell re-renders only when
// its own markup lands.
function cellGlyph(icon, src, onGlyphError, gone, cellRef, idx) {
  if (icon.custom) {
    // A saved icon is a symbol in the sprite like a pack glyph (customSymbolRef is
    // '' when it could not go in, or was let go: then it is drawn as an image).
    const ref = customSymbolRef(icon)
    if (!icon.colored) {
      return ref
        ? <SpriteGlyph href={ref} symKey={customSymbolKey(icon)} className="ig-sym ig-inv" />
        : <img src={svgToDataUri(icon.svg)} width="24" height="24" className="ig-inv" loading="lazy" alt={icon.name} />
    }
    return <SavedPackGlyph icon={icon} />
  }
  if (icon.logo) return <LogoDevGlyph icon={icon} />
  if (icon.cdn) {
    if (COLORED_PACKS.has(icon.pack)) return <BrandGlyph pack={icon.pack} name={icon.name} src={src} gone={gone} />
    // The batched body, composed into a data: URI. Empty until its tranche
    // lands, which is a cell that has not painted yet rather than a cell that
    // failed — so NO per-icon URL fallback here. Falling back would put one
    // request per cell back on the first paint, and the batch's own refusal is
    // already handled where it can be read. A name the service has no icon for
    // is an empty slot, not a skeleton.
    if (!src) return <span className={gone ? 'ig-glyph-gone' : 'ig-glyph-wait'} aria-hidden="true" />
    // A `#id` is a symbol in the sprite: it exists as soon as the body does, so
    // there is no load to wait for and no state to hold. The cell's own
    // aria-label names it, as it did the <img> alt.
    if (src.charCodeAt(0) === 35) {
      return <SpriteGlyph href={src} symKey={svgKey(icon.pack, icon.name)} className={`ig-sym ${invClass(icon.pack)}`.trim()} />
    }
    if (isAnimatedPack(icon.pack)) return <AnimatedGlyph src={src} cellRef={cellRef} idx={idx} className={invClass(icon.pack)} alt={icon.name} onError={onGlyphError} />
    return <MonoGlyph src={src} className={invClass(icon.pack)} alt={icon.name} onError={onGlyphError} />
  }
  return (
    <svg viewBox="0 0 24 24" fill={icon.filled ? 'currentColor' : 'none'} stroke={icon.filled ? 'none' : 'currentColor'} aria-hidden="true">
      <path d={icon.d} />
    </svg>
  )
}

// Memoised so a grid change re-renders only the cells it touches. Appending a
// page, a tranche of markup landing or the customizer opening used to re-run
// every mounted cell; every prop here is a primitive, a stable callback or the
// icon object itself, which the list keeps by identity.
//
// `ghost` (a height in px) is the windowed form of a cell far above the
// viewport: the same focusable element at its measured height, holding only its
// name. It stays the same element so focus and find-in-page can still land on
// it, and scrolling it back into view restores the glyph in place.
// The identity a grid cell and the editor share (pack, name, saved or not), so the editor can find
// the cell of the icon it has open when it closes.
const iconCellKey = (icon) => `${icon.pack || ''}|${icon.name}|${icon.custom ? 'c' : ''}`
const findIconCell = (icon) => (icon
  ? Array.from(document.querySelectorAll('.ic[data-ic]')).find(el => el.dataset.ic === iconCellKey(icon) && el.isConnected) || null
  : null)

// What to do when a search finds nothing: a few searches that do work, each with its icon, and a way
// back to everything. The icons are the built-in set; a word without one wears the search glass.
const GLASS = 'M11 3a8 8 0 100 16 8 8 0 000-16zM21 21l-4.35-4.35'
function EmptySearchSteps({ query, onTry, onClear }) {
  const [set, setSet] = useState(() => builtinIcons()?.icons)
  useEffect(() => {
    if (set) return undefined
    let live = true
    loadBuiltinIcons().then((data) => { if (live) setSet(data.icons) })
    return () => { live = false }
  }, [set])
  return (
    <>
      <div className="ig-try ig-try--empty" role="group" aria-label="Searches to try" data-testid="ig-empty-suggest">
        {suggestIconQueries(query).filter((word) => word !== 'cold').slice(0, 6).map((word) => (
          <button key={word} type="button" className="ig-try-chip" onClick={() => onTry(word)}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={builtinIconFor(word, set)?.d || GLASS} />
            </svg>
            {word}
          </button>
        ))}
      </div>
      <button type="button" className="lib-btn ig-none-clear" onClick={onClear}>Clear search</button>
    </>
  )
}

const IconCell = memo(function IconCell({ icon, src, gone = false, showPack, packInName = false, project = '', picked, ghost = 0, idx = 0, onPick, onMenu, onCopy, onWarm, onGlyphError }) {
  const cellRef = useRef(null)
  // Copy from the grid: the C key on a focused tile, the tile menu, or a long-press on touch. Whichever
  // route copies, `copyTileSvg` announces it with `uil4b:icon-copied`, and the tile's name then reads
  // "Copied" for 1.2 s.
  const [copied, setCopied] = useState(false)
  const copiedTimer = useRef(0)
  const cellKey = iconCellKey(icon)
  useEffect(() => {
    if (ghost) return undefined
    const onCopied = (e) => {
      if (e.detail !== cellKey) return
      setCopied(true)
      clearTimeout(copiedTimer.current)
      copiedTimer.current = setTimeout(() => setCopied(false), 1200)
    }
    window.addEventListener('uil4b:icon-copied', onCopied)
    return () => { window.removeEventListener('uil4b:icon-copied', onCopied); clearTimeout(copiedTimer.current) }
  }, [ghost, cellKey])
  const copyHere = () => { onCopy(icon) }
  // A 500 ms touch press opens the tile menu; it gives up if the finger moves more than 8 px.
  const press = useRef(null)
  const swallowClick = useRef(false)
  const cancelPress = () => { if (press.current) { clearTimeout(press.current.timer); press.current = null } }
  useEffect(() => cancelPress, [])
  const canCopy = !ghost && !!onCopy && !icon.custom
  const pack = showPack || packInName ? packOf(icon) : null
  // The pack name shows under the icon name, and on hover-capable devices only
  // with it (see `.ic-pack`), so the accessible name carries it for everyone who
  // cannot hover. `packInName` keeps it in the accessible name alone: a grouped
  // grid names each pack in a heading row, so the cell draws no label, but a
  // focused cell still has to say which pack it is from.
  const packName = pack ? (icon.logo ? 'Logo.dev' : gridPackLabel(pack)) : null
  const drawnPack = showPack ? packName : null
  return (
    <div
      ref={cellRef}
      className={['ic', picked && 'is-picked', drawnPack && 'has-pack', copied && 'is-copied', icon.custom && 'ic--saved'].filter(Boolean).join(' ')}
      data-ic={ghost ? undefined : iconCellKey(icon)}
      style={ghost ? { height: ghost } : undefined}
      role="button"
      tabIndex={0}
      aria-label={cellLabel(icon, packName)}
      aria-keyshortcuts={canCopy ? 'C' : undefined}
      onClick={() => { if (swallowClick.current) { swallowClick.current = false; return } onPick(icon) }}
      onPointerDown={(e) => {
        if (ghost || !onMenu || e.pointerType !== 'touch') return
        cancelPress()
        const el = e.currentTarget
        const x = e.clientX
        const y = e.clientY
        press.current = { x, y, timer: setTimeout(() => {
          press.current = null
          swallowClick.current = true
          onMenu(icon, { x, y }, el)
        }, 500) }
      }}
      onPointerMove={(e) => {
        if (press.current && Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) > 8) cancelPress()
      }}
      onPointerUp={cancelPress}
      onPointerCancel={cancelPress}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(icon); return }
        if (canCopy && (e.key === 'c' || e.key === 'C') && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); copyHere(); return }
        // Shift+F10 and the ContextMenu key open the same menu a right-click does, under the tile.
        if (!ghost && onMenu && (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey))) {
          e.preventDefault()
          const r = e.currentTarget.getBoundingClientRect()
          onMenu(icon, { x: r.left + r.width / 2, y: r.bottom - 8 }, e.currentTarget)
        }
      }}
      onContextMenu={(e) => {
        if (ghost || !onMenu) return
        e.preventDefault()
        // A menu key or a synthetic event can arrive with no pointer position; anchor to the tile then.
        const hasPoint = Number.isFinite(e.clientX) && Number.isFinite(e.clientY) && (e.clientX !== 0 || e.clientY !== 0)
        const r = e.currentTarget.getBoundingClientRect()
        onMenu(icon, hasPoint ? { x: e.clientX, y: e.clientY } : { x: r.left + r.width / 2, y: r.bottom - 8 }, e.currentTarget)
      }}
      onMouseEnter={() => onWarm(icon, false)}
      onMouseLeave={warmCancel}
      onFocus={() => onWarm(icon, true)}
    >
      {!ghost && <Fragment key="g">{cellGlyph(icon, src, onGlyphError, gone, cellRef, idx)}</Fragment>}
      {/* A saved icon is named by the icon it was made from, with its project beneath; the
          "Custom (name n)" record name stays in the text for find-in-page and the accessible name. */}
      <span key="n" className="ic-name">{copied ? 'Copied' : icon.custom && icon.base ? icon.base : icon.name}</span>
      {!ghost && icon.custom && icon.base && <span key="r" className="sr-only">{icon.name}</span>}
      {!ghost && icon.custom && project && <span key="j" className="ic-sub">{project}</span>}
      {!ghost && drawnPack && <span key="p" className="ic-pack" aria-hidden="true">{drawnPack}</span>}
      {/* The shortcut hint, shown only while the tile has keyboard focus (CSS). */}
      {canCopy && <kbd key="c" className="ic-copy-key" aria-hidden="true">C</kbd>}
    </div>
  )
})

// Windowing for long grids. Cells scrolled more than this far above the
// viewport drop their glyph and keep their measured height (see IconCell), so
// the DOM stops growing with the list while the scroll position and row heights stay
// exactly where they were. Only rows that have already been laid out are ever
// swapped, which is what keeps the swap from shifting anything on screen.
const WINDOW_OVERSCAN_PX = 800
// Swap in steps of this many cells so a fast scroll commits a few times a
// second rather than once per row. 24 divides into every column count the
// grid uses on a phone (3, 4) and keeps a step to a few rows on desktop.
const GHOST_STEP = 24
// Ghosts keep every cell's element, so a list of thousands still costs the browser a layout over thousands of
// nodes. Past this many ghosts above the window, the oldest whole rows are folded into one spacer of the same
// total height: the scroll position does not move, and a list this long is never needed back in the DOM.
const FAR_GHOSTS = 2400

/** True when the first `n` cells of `next` are the same cells, in the same places, as in `prev`. */
function sameLeadingCells(prev, next, n) {
  if (!n || !prev || next.length < n || prev.length < n) return false
  for (let i = 0; i < n; i++) {
    const a = prev[i]
    const b = next[i]
    if (a !== b && !(a && b && a.id === b.id && a.pack === b.pack && a.name === b.name)) return false
  }
  return true
}

/** How many leading cells are folded into the spacer: whole rows only, and none while a ghosted cell holds focus. */
function farOf(w) {
  if (!w || !w.cols || w.upTo <= FAR_GHOSTS) return 0
  const far = Math.floor((w.upTo - FAR_GHOSTS) / w.cols) * w.cols
  return w.keep >= 0 && w.keep < far ? 0 : far
}

/** The height of the first `far` cells laid out as rows of `cols`, from the measured ghost heights. */
function farHeight(w, far) {
  let total = 0
  const rows = far / w.cols
  for (let r = 0; r < rows; r++) {
    let row = 0
    for (let c = 0; c < w.cols; c++) row = Math.max(row, w.h[r * w.cols + c] || 0)
    total += row
  }
  return total + (rows - 1) * (w.gap || 0)
}

// ── Pure helpers (module scope — reused by the customizer + browse fns) ───────

// Pro-gated custom store. Callers MUST check isPro before invoking these for a
// non-Pro user — the store is never touched for non-Pro (anti-tamper).
function readCustomIcons() {
  try {
    const raw = localStorage.getItem(CUSTOM_KEY)
    const list = raw ? JSON.parse(raw) : []
    return Array.isArray(list) ? list : []
  } catch { return [] }
}
function writeCustomIcons(list) {
  try { localStorage.setItem(CUSTOM_KEY, JSON.stringify(list)); return true }
  catch { return false }
}

function newCustomIconStamp() {
  return {
    key: `${CUSTOM_KEY}:${Date.now()}:${Math.random().toString(36).slice(2, 7)}`,
    ts: Date.now(),
  }
}

// Custom (base N) naming: count existing saves of the same base, then N = count+1.
function nextCustomName(base, existing) {
  const count = existing.filter(c => c.base === base).length
  const iteration = count + 1
  return { iteration, name: `Custom (${base} ${iteration})` }
}

// WCAG relative luminance of a hex colour (0 = black, 1 = white). Drives the
// contrast-aware Stage swap so a black icon never disappears on the Dark ground.
function relativeLuminance(hex) {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex || '')
  if (!m) return 1
  let h = m[1]
  if (h.length === 3) h = h.split('').map(c => c + c).join('')
  const toLin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }
  const r = toLin(parseInt(h.slice(0, 2), 16))
  const g = toLin(parseInt(h.slice(2, 4), 16))
  const b = toLin(parseInt(h.slice(4, 6), 16))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

// Clean arbitrary SVG markup (fetched, saved OR pasted) before it ever touches the
// DOM, with the allow-list sanitiser: only listed elements and attributes survive,
// and a reference must name something inside the file. Returns the cleaned <svg>
// string, or null if it isn't valid SVG (or is over the sanitiser's size caps).
function sanitizeSvgMarkup(text) {
  if (!text || typeof text !== 'string') return null
  try {
    // An animated file is edited as its still: the sanitiser drops the animation, and a
    // line that draws itself in would otherwise rest at its starting, half-drawn offset.
    const clean = sanitiseSvgInline(hasAnimation(text) ? staticFrame(text) : text)
    return clean ? clean.svg : null
  } catch { return null }
}

// Build a neutral (currentColor) base SVG for an embedded icon — no width/height
// so the Stage CSS drives its size live.
function embeddedSvgMarkup(icon) {
  return icon.filled
    ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="${icon.d}"/></svg>`
    : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${icon.d}"/></svg>`
}

// Re-neutralise a saved custom's baked root colour back to currentColor so the
// Stage can live-recolour it again on re-open.
function normalizeCustomBase(svg) {
  if (!svg) return svg
  return svg
    .replace(/(<svg\b[^>]*?)\sstroke="(?!none)[^"]*"/i, '$1 stroke="currentColor"')
    .replace(/(<svg\b[^>]*?)\sfill="(?!none)[^"]*"/i, '$1 fill="currentColor"')
}

function svgToDataUri(svg) {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg || '')}`
}

// viewBox-centred rotate/flip transform used when baking output markup.
function transformAttr(rotate, flipH, flipV, cx, cy) {
  const parts = []
  if (rotate) parts.push(`rotate(${rotate} ${cx} ${cy})`)
  if (flipH || flipV) parts.push(`translate(${cx} ${cy}) scale(${flipH ? -1 : 1} ${flipV ? -1 : 1}) translate(${-cx} ${-cy})`)
  return parts.join(' ')
}

// Bake the live customiser values into REAL SVG attributes so copied/saved/
// downloaded markup matches the Stage exactly (a workaround for Lucide's copy
// resetting to default attributes — never fall back to defaults).
// A chosen colour has to reach children that carry a colour of their own. Single-colour
// artwork has its explicit fills and strokes mapped to currentColor (`none` stays); artwork
// with several colours or a gradient keeps them, since one colour cannot stand for all.
let tintMemo = { src: '', out: '' }
function tintedMarkup(rawSvg) {
  if (tintMemo.src === rawSvg) return tintMemo.out
  const out = isMulticolourSvg(rawSvg) ? rawSvg : monochromeSvg(rawSvg)
  tintMemo = { src: rawSvg, out }
  return out
}

function serializeCustomizedSvg(rawSvg, opts = {}) {
  if (!rawSvg) return ''
  const { size = 48, color, stroke, isStroke, absStroke, cap, join, rotate = 0, flipH = false, flipV = false } = opts
  if (color) rawSvg = tintedMarkup(rawSvg)
  let doc
  try { doc = new DOMParser().parseFromString(rawSvg, 'image/svg+xml') } catch { return rawSvg }
  const svg = doc.querySelector('svg')
  if (!svg) return rawSvg
  svg.setAttribute('width', String(size))
  svg.setAttribute('height', String(size))
  if (color) {
    // The Stage resolves `currentColor` via the CSS `color` property, so setting
    // it on the root makes EVERY currentColor child (fill or stroke) resolve to
    // the chosen colour in the exported file too — without this the standalone
    // SVG falls back to black and the colour edit is silently dropped. The
    // explicit fill/stroke below still covers icons that bake literal colours.
    svg.setAttribute('color', color)
    if (isStroke) {
      // A root stroke is inherited by every child, so it is only written when no element names a
      // stroke of its own: otherwise a filled shape in a mixed glyph would gain one.
      if (!namesAStroke(svg)) svg.setAttribute('stroke', color)
      if (svg.getAttribute('fill') && svg.getAttribute('fill') !== 'none') svg.setAttribute('fill', color)
    } else {
      svg.setAttribute('fill', color)
    }
  }
  // `stroke` arrives in PIXELS. stroke-width is written in viewBox user units,
  // so it has to be divided by the scale this file will be rendered at —
  // otherwise a 2 lands on screen as 4px at the default size. `strokeAttrForPx`
  // owns that conversion and the Stage calls the same function, so preview and
  // exported file cannot disagree. See src/utils/iconStroke.js.
  // The Stage forces stroke width/cap/join on every descendant (CSS `svg, svg *`). Mirror that
  // here so icons whose child shapes carry their own stroke attributes export with the edits
  // applied, but only on elements that draw a stroke. `measureBake` also works out the viewBox
  // that holds the wider, squarer or turned stroke (src/utils/iconBake.js), as the Stage does.
  const plan = measureBake(svg, isStroke
    ? { size, stroke, absStroke, cap, join, rotate }
    : { size, stroke: null, rotate })
  if (isStroke) applyBake(svg, plan, { cap, join })
  else if (plan.frame) svg.setAttribute('viewBox', viewBoxText(plan.frame))
  const vb = parseViewBoxRect(svg.getAttribute('viewBox'))
  const cx = vb.x + vb.w / 2
  const cy = vb.y + vb.h / 2
  const tf = transformAttr(rotate, flipH, flipV, cx, cy)
  if (tf) {
    const g = doc.createElementNS('http://www.w3.org/2000/svg', 'g')
    g.setAttribute('transform', tf)
    while (svg.firstChild) g.appendChild(svg.firstChild)
    svg.appendChild(g)
  }
  return svg.outerHTML
}

// Test seam: the specs bake an icon at settings the buttons cannot reach (a 45 degree turn).
if (typeof window !== 'undefined' && (import.meta.env.DEV || import.meta.env.MODE === 'test')) {
  window.__iconBake = serializeCustomizedSvg
}

// Robust clipboard write: async Clipboard API with a legacy execCommand
// fallback. Returns whether the copy landed (so callers never fake success).
async function writeClipboard(text) {
  try {
    if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); return true }
  } catch { /* fall through */ }
  try {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.cssText = 'position:absolute;left:-9999px;top:0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  } catch { return false }
}

// Map an active icon to the recents payload. Pasted icons have no stable
// identity, so they aren't tracked (returns null → addRecentIcon no-ops).
function recentPayload(icon) {
  if (!icon || icon.pasted) return null
  if (icon.cdn) return { cdn: true, pack: icon.pack, name: icon.custom ? icon.base : icon.name }
  if (icon.d) return { cdn: false, name: icon.name, d: icon.d, filled: !!icon.filled }
  return null
}

// A line-style tile draws the icon at 40px with the stroke the editor is set to, in each style.
const LINE_TILE_PX = 40

// One "Similar in this pack" tile. It stays invisible (but in layout, so the
// 44px row never shifts) until its glyph has loaded, then fades in: an empty
// outlined tile is a loading square, and those are dropped. A glyph that
// errors stays hidden. `visibility:hidden` also keeps a not-yet-shown tile out
// of the tab order. A cached image can finish before React attaches onLoad, so
// the ref callback checks it on attach. `onReadyChange` tells the section
// whether any tile is showing, so it can hold back its heading and frame.
function SimilarTile({ s, src, own, onPick, onReadyChange }) {
  const [ready, setReady] = useState(false)
  useEffect(() => { onReadyChange(s.id, ready) }, [s.id, ready, onReadyChange])
  return (
    <button
      type="button"
      className="ied-sim"
      data-ready={ready ? 'true' : undefined}
      data-own={own ? '' : undefined}
      title={s.name}
      aria-label={`Open ${s.name}`}
      onClick={() => onPick?.(s)}
    >
      <img
        ref={el => { if (el && el.complete && el.naturalWidth > 0) setReady(true) }}
        src={src}
        width="24"
        height="24"
        alt=""
        onLoad={() => setReady(true)}
        onError={() => setReady(false)}
      />
    </button>
  )
}

// The "Similar in this pack" block. Its heading, rule and padding stay
// collapsed (the tiles still mount so their glyphs load) until at least one
// tile is showing, so a slow or fully failed pack never leaves a label over
// an empty row. The images load eagerly: a lazy image inside a collapsed block
// would never count as near the viewport. Keyed by the icon at the call site,
// so each icon starts with nothing ready.
function SimilarSection({ list, srcFor, own, onPick }) {
  const [readyIds, setReadyIds] = useState({})
  const onReadyChange = useCallback((id, ready) => {
    setReadyIds(prev => (!!prev[id] === ready ? prev : { ...prev, [id]: ready }))
  }, [])
  const anyReady = list.some(s => readyIds[s.id])
  return (
    <div className="ied-similar" data-ready={anyReady ? 'true' : undefined}>
      <div className="ied-similar-label">Similar in this pack</div>
      <div className="ied-similar-row">
        {list.map(s => (
          <SimilarTile key={s.id} s={s} src={srcFor(s)} own={own} onPick={onPick} onReadyChange={onReadyChange} />
        ))}
      </div>
    </div>
  )
}

// The "Styles" block: this icon in the other styles its pack draws. A tile opens that style in the
// editor (the same swap a Similar tile makes). "Real size" redraws every tile at the 16 and 24px an
// icon is usually shown at, so the styles that hold up small are easy to tell apart.
// One style tile's drawing. The markup comes through fetchSvgText (its host fallbacks and the grid's
// glyph batch), so a refused .svg request does not leave the tile on the wait frame. It is drawn from a
// data URI at an exact size, with currentColor swapped for the ink when the pack is not coloured.
function StyleArt({ pack, name, px, ink }) {
  const [text, setText] = useState(() => svgTextReady.get(svgKey(pack, name)) || null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let live = true
    fetchSvgText(pack, name)
      .then(t => { if (live) { setText(t); setFailed(false) } })
      .catch(() => { if (live) setFailed(true) })
    return () => { live = false }
  }, [pack, name])
  const src = useMemo(() => {
    if (!text) return ''
    let markup = text.replace(/<svg\b([^>]*)>/i, (m, attrs) => (
      `<svg${attrs.replace(/\s(width|height)\s*=\s*("[^"]*"|'[^']*')/gi, '')} width="${px}" height="${px}">`
    ))
    if (ink) markup = markup.replace(/currentColor/gi, ink)
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`
  }, [text, px, ink])
  if (!src) return <span className="ied-wait" style={{ width: px, height: px }} aria-hidden="true" data-failed={failed ? 'true' : undefined} />
  return <img src={src} width={px} height={px} alt="" />
}

// The other drawings of this glyph: other packs' versions the grid folded into one tile. Quiet: a
// count line, then one pill per version that opens it in the editor (the same swap a Similar tile makes).
// A pill names its pack plus what its name adds to the name the group shares ("Heroicons 20 solid"),
// so two versions from one pack read apart. Opening one keeps the group, so the row stays and the
// first version is one press away.
const splitId = (id) => { const i = id.indexOf(':'); return [id.slice(0, i), id.slice(i + 1)] }
function sharedStem(names) {
  const parts = names.map(n => n.split('-'))
  const stem = []
  for (let k = 0; parts.every(p => k < p.length && p[k] === parts[0][k]); k++) stem.push(parts[0][k])
  return stem.length
}
function AltsSection({ selfId, alts, onPick }) {
  const group = [selfId, ...alts].filter(Boolean)
  const stem = sharedStem(group.map(id => splitId(id)[1]))
  return (
    <div className="ied-alts" id="ied-sec-alts">
      <div className="ied-lblrow">
        <span className="ied-lbl" id="ied-alts-label">{alts.length === 1 ? '1 other style' : `${alts.length} other styles`}</span>
      </div>
      <div className="ied-alts-row" role="group" aria-labelledby="ied-alts-label">
        {alts.map(id => {
          const [pack, name] = splitId(id)
          const variant = name.split('-').slice(stem).join(' ')
          const label = variant ? `${packLabel(pack)} ${variant}` : packLabel(pack)
          return (
            <button
              key={id}
              type="button"
              className="ied-tn ied-alts-pill"
              data-alt={id}
              aria-label={`Open ${name} from ${packLabel(pack)}`}
              onClick={() => onPick?.({ id, pack, name, cdn: true, alts: group.filter(g => g !== id) })}
            >{label}</button>
          )
        })}
      </div>
    </div>
  )
}

function StylesSection({ tiles, packLabel, fullName, ink, onPick }) {
  const [real, setReal] = useState(false)
  return (
    <div className="ied-sty" id="ied-sec-styles">
      <div className="ied-lblrow">
        <span className="ied-lbl" id="ied-sty-label">Styles</span>
        <button type="button" role="switch" aria-checked={real} className="ied-tn ied-sty-real" onClick={() => setReal(r => !r)}>Real size</button>
      </div>
      <p className="ied-note">Other {packLabel} styles. Pick one to edit and export it.</p>
      <div className="ied-sty-grid" role="group" aria-labelledby="ied-sty-label">
        {tiles.map(t => (
          <button
            key={t.id}
            type="button"
            className="ied-sty-tile"
            data-style={t.id}
            aria-pressed={t.current}
            aria-label={t.current ? `${t.label}, current style` : `Open in ${t.label}`}
            onClick={() => { if (!t.current) onPick?.({ id: `${t.pack}:${t.name}`, pack: t.pack, name: t.name, cdn: true }) }}
          >
            <span className="ied-sty-art" data-real={real ? 'true' : undefined}>
              {(real ? [16, 24] : [32]).map(px => (
                <StyleArt key={px} pack={t.pack} name={t.name} px={px} ink={ink} />
              ))}
            </span>
            <span className="nm">{t.label}</span>
          </button>
        ))}
      </div>
      <Link className="ied-sty-all" to={`/create/icons/${encodeURIComponent(fullName)}/styles`}>See every style</Link>
    </div>
  )
}

// What the stage says while its art is missing: Loading… for a screen reader only, or
// that it could not load, with a way to ask again.
function StageMsg({ failed, onRetry }) {
  if (!failed) return <span className="ied-stage-msg" role="status"><span className="sr-only">Loading…</span></span>
  return (
    <span className="ied-stage-msg ied-stage-msg--failed">
      <span role="status">Couldn’t load this icon.</span>
      <button type="button" className="ied-stage-retry" onClick={onRetry}>Try again</button>
    </span>
  )
}

// One drawing in the size rail: the icon's own sanitised, serialised markup at an exact
// pixel size (the cell's CSS sets the box). Set like the stage host, not by React.
// Inline copies of one icon sit in the page together, so a mask, clip path or gradient id in the
// artwork would be shared and a reference could resolve into another copy (or a hidden one).
// Each copy gets its own prefix on every id and on the references to it.
function prefixSvgIds(markup, prefix) {
  const ids = new Set()
  String(markup || '').replace(/\sid\s*=\s*["']([^"']+)["']/g, (_, id) => { ids.add(id); return '' })
  if (!ids.size) return markup
  return String(markup)
    .replace(/(\sid\s*=\s*["'])([^"']+)(["'])/g, (m, a, id, c) => (ids.has(id) ? `${a}${prefix}${id}${c}` : m))
    .replace(/url\(\s*["']?#([^)"'\s]+)["']?\s*\)/g, (m, id) => (ids.has(id) ? `url(#${prefix}${id})` : m))
    .replace(/((?:xlink:)?href\s*=\s*["'])#([^"']+)(["'])/g, (m, a, id, c) => (ids.has(id) ? `${a}#${prefix}${id}${c}` : m))
}
function SizeArt({ markup, className = 'ied-size-art', style }) {
  const ref = useRef(null)
  const prefix = `s${useId().replace(/\W/g, '')}-`
  useLayoutEffect(() => { if (ref.current) ref.current.innerHTML = markup ? prefixSvgIds(markup, prefix) : '' }, [markup, prefix])
  return <span className={className} style={style} ref={ref} aria-hidden="true" />
}
const LineArt = ({ markup }) => <SizeArt markup={markup} className="ied-line-art" />

// The free-versus-Pro picture on the right of an icon Pro prompt, for the controls whose difference
// is not one icon drawn two ways. The prompt renders outside the editor, so its styles read the
// global tokens. `src` is the icon as the viewer has it; `cellSrc(cap, join)` draws it with those
// line ends and corners; `plate` is the ground style.
const PRO_LOCK = (
  <svg className="vz-lock" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </svg>
)
const PNG_SCALES = [{ x: 1, px: 16 }, { x: 2, px: 24 }, { x: 4, px: 32 }]
const CUSTOM_DRAWN_PX = 56
function ProVisual({ kind, src, plate, cellSrc }) {
  const art = (px) => <img src={src} width={px} height={px} alt="" />
  if (kind === 'custom-size') {
    return (
      <div className="vz vz-size" role="img" aria-label={`Free sizes ${ICON_SIZE_PRESETS.join(', ')}. Pro: any size from ${CUSTOM_SIZE_MIN} to ${CUSTOM_SIZE_MAX} pixels.`}>
        <div className="vz-group">
          <div className="vz-row">
            {ICON_SIZE_PRESETS.map((n) => (
              <div className="vz-item" key={n} style={plate}>{art(n)}<span className="vz-mono">{n}</span></div>
            ))}
          </div>
          <span className="vz-lab">Free sizes</span>
        </div>
        <span className="vz-rule" aria-hidden="true" />
        <div className="vz-group is-pro">
          <div className="vz-item vz-item--drawn" style={plate}>{art(CUSTOM_DRAWN_PX)}<span className="vz-mono">{CUSTOM_DRAWN_PX}</span></div>
          <span className="vz-lab">{PRO_LOCK}Any size, {CUSTOM_SIZE_MIN} to {CUSTOM_SIZE_MAX}px</span>
        </div>
      </div>
    )
  }
  if (kind === 'export-png') {
    return (
      <div className="vz vz-files" role="img" aria-label="Free: an SVG file. Pro: PNG at 1x, 2x and 4x.">
        <div className="vz-file" style={plate}>{art(24)}<b>SVG</b><span className="vz-mono">Free</span></div>
        {PNG_SCALES.map(({ x, px }) => (
          <div className="vz-file is-pro" key={x} style={plate}>{art(px)}<b>PNG {x}x</b><span className="vz-mono">{PRO_LOCK}Pro</span></div>
        ))}
      </div>
    )
  }
  return (
    <div className="vz vz-ends" role="img" aria-label="Free line ends and corners are marked. The other combinations come with Pro.">
      <div className="vz-mini">
        {LINE_CORNERS.flatMap((c) => LINE_ENDS.map((o) => {
          const pro = isProLineStyle(o.v, c.v)
          return (
            <div key={`${c.v}:${o.v}`} className={pro ? 'is-pro' : 'on'} style={plate}>
              <img src={cellSrc(o.v, c.v)} width="24" height="24" alt="" />
              {pro && PRO_LOCK}
            </div>
          )
        }))}
      </div>
      <span className="vz-lab">Marked: free. Others: Pro</span>
    </div>
  )
}

// The stroke control: a native range over a drawn track and fill, ticks at the snap points,
// and an always-visible number field. Pointer drags are pulled to the snaps (snapToTarget);
// keys step exactly (stepFromKey), so a keyboard user can leave a snap. Double-click resets.
// The thumb centre sits at 10px + (100% - 20px) * p, which is how the fill and ticks are placed.
function IedStroke({ id, value, onChange, reset = STROKE_PX.default }) {
  const { min, max, step, snaps, inputMin, inputMax } = STROKE_PX
  const pointerRef = useRef(false)
  const [draft, setDraft] = useState(null)
  const fmt = (v) => String(Number((+v).toFixed(2)))
  const trackValue = Math.min(max, Math.max(min, value))
  const at = (v) => `calc(10px + (100% - 20px) * ${(v - min) / (max - min)})`
  const endPointer = () => { pointerRef.current = false }
  const commitDraft = () => {
    const n = parseFloat(draft)
    setDraft(null)
    if (Number.isNaN(n)) return
    const next = Math.round(Math.min(inputMax, Math.max(inputMin, n)) * 100) / 100
    if (next !== value) onChange(next)
  }
  return (
    <>
      <div className="ied-strokehead">
        <label className="ied-lbl" htmlFor={`${id}-n`}>Stroke</label>
        <span className="ied-numf">
          <input
            id={`${id}-n`}
            className="ied-in"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            spellCheck={false}
            aria-label="Stroke width in pixels"
            value={draft ?? fmt(value)}
            onChange={(e) => { setDraft(e.target.value.replace(/[^0-9.]/g, '').slice(0, 6)) }}
            onFocus={(e) => e.currentTarget.select()}
            onBlur={() => { if (draft !== null) commitDraft() }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitDraft()
              else if (e.key === 'Escape' && draft !== null) { e.preventDefault(); e.stopPropagation(); setDraft(null) }
            }}
          />
          <span className="px" aria-hidden="true">px</span>
        </span>
      </div>
      <div className="ied-rgw">
        <span className="ied-trk" aria-hidden="true" />
        <span className="ied-fil" style={{ width: at(trackValue) }} aria-hidden="true" />
        {snaps.map(s => (
          <span key={s} className={`ied-tick${s <= trackValue ? ' on' : ''}`} style={{ left: at(s) }} aria-hidden="true" />
        ))}
        <input
          id={id}
          className="ied-rg"
          type="range"
          min={min}
          max={max}
          step={step}
          value={trackValue}
          aria-label="Stroke width"
          aria-valuetext={`${fmt(value)} pixels`}
          onPointerDown={() => { pointerRef.current = true }}
          onPointerUp={endPointer}
          onPointerCancel={endPointer}
          onLostPointerCapture={endPointer}
          onBlur={endPointer}
          onChange={(e) => onChange(pointerRef.current ? snapToTarget(+e.target.value, { snaps, min, max, step }) : +e.target.value)}
          onKeyDown={(e) => {
            if (e.altKey || e.ctrlKey || e.metaKey) return
            const next = stepFromKey(e.key, { value: trackValue, min, max, step })
            if (next === null) return
            e.preventDefault()
            pointerRef.current = false
            if (next !== trackValue) onChange(next)
          }}
          onDoubleClick={() => onChange(reset)}
          title={`Double-click to reset to ${fmt(reset)}px`}
        />
      </div>
    </>
  )
}

// ── Icon customizer ──────────────────────────────────────────────────────────
// Replaces the old IconDetail. A structural sibling of ExportPanel: a dark
// spotlight "Stage" with live --ig-* preview, sanitised inline SVG, copy
// serialisation, and a Pro-gated Save. Adopts ExportPanel's a11y verbatim.
function IconCustomizer({ icon, addMode, isPro, planKnown, saveLimit = Infinity, openerRef, onClose, onCopy, onPick }) {
  const { user, loading: authLoading } = useAuth()
  const { projects, saveProject, projectLimit } = useProject()
  const { openProModal } = useProModal()
  const { requireLogin } = useLoginPrompt()
  // Producing a FILE needs a free account; copying never does.
  const requireExportAccount = useExportGate()
  const { theme } = useTheme()
  // The stage follows the site theme: in light mode an un-tinted icon previews
  // dark-on-light, in dark mode white-on-dark — so what you see matches where
  // you'll paste it. An explicit colour choice always overrides this.
  const themeInk = theme === 'light' ? '#18181B' : '#EFEEEA'
  const panelRef = useRef(null)
  const stageRef = useRef(null)
  const hostRef = useRef(null)
  const restoreRef = useRef(typeof document !== 'undefined' ? document.activeElement : null)

  const keptKey = `${user?.uid || 'guest'}|${icon ? (icon.id || icon.key || `${icon.pack || 'emb'}:${icon.name}`) : 'add'}`
  const [kept] = useState(() => keptEdits.get(keptKey) || null)
  useEffect(() => { keptEdits.delete(keptKey) }, [keptKey])

  const [pasted, setPasted] = useState(() => kept?.pasted || null)      // { svg, isStroke } for add-mode
  const [pasteText, setPasteText] = useState(() => kept?.pasteText || '')
  const [pasteErr, setPasteErr] = useState(false)

  const activeIcon = useMemo(() => {
    if (icon) return icon
    if (pasted) return { name: 'custom-icon', base: 'icon', svg: pasted.svg, cdn: false, filled: !pasted.isStroke, pasted: true }
    return null
  }, [icon, pasted])

  // Seed controls from a re-opened custom's saved values, then from a validated
  // homepage draft (`draftSize` / `draftStroke` — bounded values, nothing else),
  // then from the defaults.
  const [size, setSize] = useState(() => kept?.size || (icon?.custom && icon.size) || icon?.draftSize || CUSTOMISER_DEFAULTS.size)
  // The size rail. `size` is the committed export size; the rest is the Custom radio
  // and its field. Custom is "open" when it is chosen (or when the size is one the
  // rail has no cell for), and `lastCustom` keeps the last custom value for this open.
  // The editor is a bottom sheet below this width (icon-editor.css), a two-column dialog above it.
  const onSheet = useMediaQuery('(max-width: 767px)')
  // The shortest, narrowest phone: Download is one button that opens the formats menu.
  const footFolded = useMediaQuery('(max-width: 340px) and (max-height: 599px)')
  // The glyph is drawn at 240px in the wide dialog, 128px in the stacked one and 112px on the sheet.
  const wideDialog = useMediaQuery('(min-width: 900px)')
  const inspectPx = onSheet ? 112 : wideDialog ? 240 : 176
  const [customOpen, setCustomOpen] = useState(() => !isPresetSize(size))
  const [lastCustom, setLastCustom] = useState(() => (isPresetSize(size) ? null : size))
  const [sizeText, setSizeText] = useState(() => String(size))
  const [clampedTo, setClampedTo] = useState(null)
  const railRef = useRef(null)
  const primaryRef = useRef(null)
  const sizeInputRef = useRef(null)
  const sizeCancelRef = useRef(false)
  const sizeRowRef = useRef(null)
  const [color, setColor] = useState(() => kept?.color ?? ((icon?.custom && icon.color) || CUSTOMISER_DEFAULTS.color))
  // A saved custom keeps its own stroke; anything else opens at the width set earlier in this
  // session, else at the icon's own (seeded below once its artwork is read), else the default.
  // Both arrive in whatever unit their era used, so both go through the pixel
  // conversion: a pre-fix record stored viewBox units next to its own size, and
  // the homepage draft is a user-unit number for a 24-grid glyph. Converting at
  // the boundary means a saved icon re-opens at the weight it was saved at.
  const [stroke, setStroke] = useState(() => (
    kept?.stroke
    ?? (icon?.custom ? customIconStroke(icon)?.px : null)
    ?? draftStrokePx(icon?.draftStroke)
    ?? sessionStroke
    ?? CUSTOMISER_DEFAULTS.stroke
  ))
  // True once the width is someone's choice (saved, drafted, set this session or moved here);
  // until then it follows the open icon's own width.
  const strokeTouched = useRef(
    !!kept || (icon?.custom && customIconStroke(icon) != null)
      || draftStrokePx(icon?.draftStroke) != null || sessionStroke != null,
  )
  const [absStroke, setAbsStroke] = useState(() => kept?.absStroke ?? !!(icon?.custom && icon.absStroke))
  const [cap, setCap] = useState(() => kept?.cap || (icon?.custom && icon.cap) || CUSTOMISER_DEFAULTS.cap)
  const [join, setJoin] = useState(() => kept?.join || (icon?.custom && icon.join) || CUSTOMISER_DEFAULTS.join)
  // The ends and corners grid under the Line style tiles; open only when someone opens it.
  const [splitOpen, setSplitOpen] = useState(false)
  // The Weight control's Custom segment: it reveals the slider and the number field.
  const [weightCustom, setWeightCustom] = useState(false)
  const [rotate, setRotate] = useState(() => kept?.rotate ?? CUSTOMISER_DEFAULTS.rotate)
  const [flipH, setFlipH] = useState(() => kept?.flipH ?? CUSTOMISER_DEFAULTS.flipH)
  const [flipV, setFlipV] = useState(() => kept?.flipV ?? CUSTOMISER_DEFAULTS.flipV)
  // What the stage is drawn on. Only the ground switch changes it: not the colour,
  // not the pack, not the theme (the Page ground follows the theme by itself).
  const [ground, setGround] = useState(readGround)
  const chooseGround = (g) => { setGround(g); writeGround(g) }
  // The note's button unmounts once the contrast clears, so focus moves to the
  // swatch it just checked rather than falling to the page.
  const groundGroupRef = useRef(null)
  const fixGround = (g) => {
    chooseGround(g)
    // Two groups exist (the card's on 768+, the Preview ground section on phones); focus the one on screen.
    requestAnimationFrame(() => Array.from(panelRef.current?.querySelectorAll(`.ied-bgb[data-g="${g}"]`) || []).find(el => el.getClientRects().length > 0)?.focus())
  }
  const [copiedMark, setCopiedMark] = useState(null)
  // The file format the Download button hands over; it follows the account.
  const [dlFormat, setDlFormat] = useState(() => readDownloadFormat())
  const [savedState, setSavedState] = useState(() => (icon?.custom && !kept ? 'saved' : 'idle'))
  // Save-to-project picker: saving is a two-step flow — choose a project, then
  // write — so the free per-PROJECT icon cap can be enforced at pick time.
  const [savePickerOpen, setSavePickerOpen] = useState(false)
  // Which project the current edit landed in — drives the "Saved to X" button
  // label. Seeded from a re-opened custom's stored projectId.
  const [savedProjectId, setSavedProjectId] = useState(() => (icon?.custom && icon.projectId) || null)
  // The SVG code block under the controls is closed until opened.
  const [codeOpen, setCodeOpen] = useState(false)
  // Inline new-project creation inside the picker: naming is REQUIRED before
  // an icon can be assigned to a fresh project.
  const [newProjOpen, setNewProjOpen] = useState(false)
  const [newProjName, setNewProjName] = useState('')

  // Pro asks (daily copy cap, project cap) all open the canonical
  // Wave-1 Pro modal — one upgrade surface, no per-page variants. The edit in
  // progress here stays untouched behind the overlay, so nothing is lost.
  const showProGate = (kind, detail = {}) => {
    const presets = {
      saves: {
        title: `Your ${detail.used ?? detail.limit} ${(detail.used ?? detail.limit) === 1 ? 'icon is' : 'icons are'} saved. Want room for more?`,
        subtitle: 'Pro keeps as many as you like in one project.',
        lock: `${detail.used} of ${detail.limit} icons`,
        reason: 'save another icon to this project',
      },
      png: {
        title: 'Save it as a PNG with Pro',
        subtitle: 'Three sizes: 1x, 2x and 4x. SVG downloads stay free.',
      },
      projects: {
        title: `Your ${projects.length} ${projects.length === 1 ? 'project is' : 'projects are'} saved. Want room for more?`,
        projects: projects.map((p) => ({ name: p.name })),
        limit: Number.isFinite(projectLimit) ? projectLimit : FREE_SAVE_LIMITS.projects,
        subtitle: 'Pro gives you as many projects and icons as you like.',
      },
    }
    // `gate` is DERIVED from the kind rather than written into each preset, so
    // a kind added later is measured under its own name by existing — the same
    // reason trackUpgradeGate lives in ProModalContext and not at the 16 call
    // sites. Without it all three of these walls reported as their modal title,
    // and "Upgrade to Pro to use this feature" names nothing.
    openProModal({ gate: `icon-${kind}`, ...(presets[kind] || {}) })
  }

  // Saving is FREE — it just needs an account (projects are account-scoped).
  // Open the single-click login popup over this page; on success resume the
  // save-picker in place so the edit continues without a tab hop.
  const promptSaveLogin = async () => {
    const u = await requireLogin('save icons', { free: true, signup: true })
    if (u) setSavePickerOpen(true)
  }
  // Per-project custom-icon counts, read fresh each time the picker opens so
  // the "n/limit" badges reflect the live store.
  const projectCounts = useMemo(() => {
    if (!savePickerOpen) return {}
    const counts = {}
    for (const r of readCustomIcons()) {
      if (r.projectId) counts[r.projectId] = (counts[r.projectId] || 0) + 1
    }
    return counts
  }, [savePickerOpen])

  // Synchronous base markup for non-CDN sources (memoised — no setState churn).
  const localBase = useMemo(() => {
    if (!activeIcon) return null
    // A saved icon is cleaned again on open: it was only checked when it was pasted.
    if (activeIcon.custom && activeIcon.svg) return normalizeCustomBase(sanitizeSvgMarkup(activeIcon.svg))
    if (activeIcon.svg) return sanitizeSvgMarkup(activeIcon.svg)
    if (!activeIcon.cdn) return embeddedSvgMarkup(activeIcon)
    return null
  }, [activeIcon])

  // CDN base fetched once per icon, keyed by identity so a stale response from a
  // previous icon can never paint. All setState here is async (never in-render).
  const [fetched, setFetched] = useState({ id: null, svg: null, err: false, animated: false })
  // Bumped by "Try again" on the stage, so the fetch (and the image probe below) run again.
  const [loadTry, setLoadTry] = useState(0)
  useEffect(() => {
    if (!activeIcon || !activeIcon.cdn || activeIcon.custom) return
    const id = activeIcon.id || `${activeIcon.pack}:${activeIcon.name}`
    let cancelled = false
    fetchSvgText(activeIcon.pack, activeIcon.name, {})
      .then(txt => {
        if (cancelled) return
        const clean = sanitizeSvgMarkup(txt)
        // Markup the sanitiser rejects must not stay in the session cache, or
        // opening the icon again (or Try again) would be handed the same text.
        if (!clean) evictSvgText(activeIcon.pack, activeIcon.name)
        setFetched(clean ? { id, svg: clean, err: false, animated: ANIMATED_MARKUP.test(txt) } : { id, svg: null, err: true, animated: false })
      })
      .catch(() => { if (!cancelled) setFetched({ id, svg: null, err: true, animated: false }) })
    return () => { cancelled = true }
  }, [activeIcon, loadTry])

  // Similar icons — same pack, same name-root (e.g. arrow-left surfaces
  // arrow-right / arrow-up). A foot-of-popup retention nudge: keep users building
  // a consistent set inside the customizer instead of bouncing back to the grid.
  // Only for plain CDN icons (custom/pasted have no pack sibling to mine).
  // Keyed by icon identity (like `fetched`) so a stale pack response can never
  // paint the wrong siblings, and so we never reset state synchronously in-render.
  const [similar, setSimilar] = useState({ id: null, list: [] })
  useEffect(() => {
    if (!activeIcon?.cdn || activeIcon.custom || activeIcon.pasted) return
    // The tiles are <img> URLs on the Iconify host, which an animated set never uses.
    if (isAnimatedPack(activeIcon.pack)) return
    const { pack, name } = activeIcon
    if (!pack || !name) return
    const id = activeIcon.id || `${pack}:${name}`
    const root = name.split(/[-_]/)[0]
    if (!root) return
    let cancelled = false
    getCollectionNames(pack)
      .then(({ names }) => {
        if (cancelled) return
        setSimilar({
          id,
          list: names
            .filter(n => n !== name && n.split(/[-_]/)[0] === root && canSeeIcon(pack, n, isPro ? 'paid' : 'free'))
            .slice(0, 6)
            .map(n => ({ id: `${pack}:${n}`, pack, name: n, cdn: true })),
        })
      })
      .catch(() => { /* non-fatal — just hide the row */ })
    return () => { cancelled = true }
  }, [activeIcon, isPro])

  // The same icon in the other styles its pack draws (Regular, Fine, Bold, Fill, Duo ...). Only a
  // plain CDN icon has any; the list is keyed by icon identity like the Similar one.
  const [styles, setStyles] = useState({ id: null, list: [] })
  useEffect(() => {
    if (!activeIcon?.cdn || activeIcon.custom || activeIcon.pasted) return
    if (isAnimatedPack(activeIcon.pack)) return
    const { pack, name } = activeIcon
    if (!pack || !name) return
    const candidates = styleCandidates(pack, name, matchesWeight)
    if (candidates.length < 2) return
    const id = activeIcon.id || `${pack}:${name}`
    const tier = isPro ? 'paid' : 'free'
    let cancelled = false
    Promise.all(candidatePacks(candidates).map(p => getCollectionNames(p).then(({ names }) => [p, new Set(names)])))
      .then(entries => {
        if (cancelled) return
        setStyles({ id, list: resolveStyles(candidates, Object.fromEntries(entries), (p, n) => canSeeIcon(p, n, tier)) })
      })
      .catch(() => { /* non-fatal: no Styles block */ })
    return () => { cancelled = true }
  }, [activeIcon, isPro])

  const currentId = activeIcon ? (activeIcon.id || `${activeIcon.pack}:${activeIcon.name}`) : null
  const similarList = similar.id === currentId ? similar.list : []
  const styleTiles = styles.id === currentId ? styles.list : []
  const fetchedBase = fetched.id === currentId ? fetched.svg : null
  const loadErr = fetched.id === currentId ? fetched.err : false
  // Synchronous seed from the module caches — an icon whose markup was already
  // resolved (the grid's batched glyphs, hover prefetch, or opened before) paints
  // on the very first frame instead of flashing "Loading…" while the effect
  // round-trips.
  const cachedCdnBase = useMemo(() => {
    if (!activeIcon?.cdn || activeIcon.custom) return null
    const raw = svgTextReady.get(svgKey(activeIcon.pack, activeIcon.name)) || glyphSvgText(activeIcon.pack, activeIcon.name)
    return raw ? sanitizeSvgMarkup(raw) : null
  }, [activeIcon])
  const rawBaseSvgText = localBase || fetchedBase || cachedCdnBase
  // What the editor can do with this icon, read from its artwork once it has arrived.
  // Every show/hide below follows `caps`; nothing else decides it.
  const animatedFile = fetched.id === currentId && fetched.animated
  const caps = useMemo(() => iconCapabilities(
    activeIcon,
    rawBaseSvgText ? { svg: rawBaseSvgText, animated: animatedFile } : null,
    { colourChosen: !!color, failed: loadErr || !!activeIcon?.custom, inkDarkMax: INK_DARK_MAX },
  ), [activeIcon, rawBaseSvgText, animatedFile, color, loadErr])
  // Whether the line controls apply (stroke or mixed art).
  const isStroke = caps.stroke.show
  // While the artwork is on its way the sections hold the room of the likeliest outcome, as inert
  // unpainted copies of the real ones, so nothing below moves when it lands (a wrong guess may).
  const guess = caps.waiting ? likelyKind(activeIcon) : null
  const ghostLines = guess === 'stroke'
  const ghostNote = guess === 'fill' || guess === 'multicolour'
  const ghostColour = !!guess && guess !== 'multicolour'
  const ghostProps = { className: 'ied-wait', 'aria-hidden': true, inert: true }
  const rendersInline = caps.previewKind === 'inline'
  // The icon's own line width (24 grid) is where an untouched slider sits and what Reset returns to.
  const strokeBase = caps.nativeStroke ?? CUSTOMISER_DEFAULTS.stroke
  useLayoutEffect(() => {
    if (!strokeTouched.current && caps.nativeStroke != null) setStroke(caps.nativeStroke)
  }, [currentId, caps.nativeStroke])
  // A one-colour brand logo is drawn in its own colour until a colour is chosen; choosing one
  // recolours it as it would a mono icon, and "Original" (no colour) puts the art's paint back.
  const { coloured: isColoredPack, colour: colourRow, brandPaint } = caps
  // Whether the icon's own art is in colour, whatever is chosen now. `isColoredPack` drops to
  // false once a colour is chosen on a brand logo; the header line and the Similar tiles describe
  // the icon, not the choice, so they follow this and stay put across Original / colour.
  const ownColours = isColoredPack || colourRow === 'brand'
  // Pack art that is not in its own colours takes the page's ink like a mono icon.
  const recolour = !!(activeIcon?.cdn && !activeIcon.custom && !activeIcon.svg && !isColoredPack && rawBaseSvgText)
  const baseSvgText = useMemo(() => (recolour ? monochromeSvg(rawBaseSvgText) : rawBaseSvgText), [recolour, rawBaseSvgText])

  // Inject the neutral base inline on the Stage; CSS vars drive its appearance.
  // A layout effect, so the art lands in the same frame the waiting glyph leaves.
  useLayoutEffect(() => {
    const host = hostRef.current
    if (!host) return
    const markup = rendersInline && baseSvgText ? (color && !isColoredPack ? tintedMarkup(baseSvgText) : baseSvgText) : ''
    host.innerHTML = markup
    // A stroke inside a scaled group is drawn at that scale; --ig-k hands the stylesheet the
    // factor to divide by, as the exported file does.
    if (/\btransform\s*=/.test(markup)) {
      const root = host.querySelector('svg')
      for (const el of root ? root.querySelectorAll('*') : []) {
        let k = 1
        for (let n = el; n && n !== root; n = n.parentNode) k *= transformScale(n.getAttribute('transform'))
        if (k !== 1) el.style.setProperty('--ig-k', String(k))
      }
    }
    // A dot takes the end the exported file gives it.
    const art = host.querySelector('svg')
    if (art) for (const el of takeDots(art)) el.style.setProperty('--ig-cap', 'var(--ig-dot-cap)')
  }, [rendersInline, baseSvgText, color, isColoredPack])

  // Live preview via the ONLY permitted inline-style channel: setProperty.
  //
  // `--ig-stroke` feeds a CSS `stroke-width`, which the Stage resolves in the
  // SAME viewBox user units the exported file uses — so it goes through the
  // same px→units conversion the serializer runs. Preview and download read
  // one function; they cannot drift.
  //
  // A layout effect declared after the injection above: React runs them in order
  // before paint, so the art never shows a frame with a stale stroke.
  useLayoutEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    // The stage always draws at the inspection size, so the stroke is scaled to it:
    // the drawing keeps the proportions of the file exported at `size`.
    const drawPx = zoomedStroke({ px: stroke, absolute: absStroke, drawSize: inspectPx, exportSize: size })
    // The same frame the exported file gets (src/utils/iconBake.js): the viewBox grows to hold the
    // wider, squarer or turned stroke. The first viewBox is kept so a smaller edit can put it back.
    let frame = null
    const art = hostRef.current?.querySelector('svg')
    if (art && isStroke) {
      if (!art.hasAttribute('data-ig-vb')) art.setAttribute('data-ig-vb', art.getAttribute('viewBox') || '')
      const first = art.getAttribute('data-ig-vb')
      if (first) art.setAttribute('viewBox', first)
      frame = measureBake(art, { size: inspectPx, stroke: drawPx, absStroke, cap, join, rotate }).frame
      if (frame) art.setAttribute('viewBox', viewBoxText(frame))
    }
    const strokeAttr = strokeAttrForPx({
      px: drawPx, size: inspectPx, viewBox: (absStroke && frame) || viewBoxOf(baseSvgText), absolute: absStroke,
    })
    stage.style.setProperty('--ig-size', `${inspectPx}px`)
    stage.style.setProperty('--ig-stroke', String(strokeAttr ?? STROKE_PX.default))
    stage.style.setProperty('--ig-color', color || themeInk)
    stage.style.setProperty('--ig-cap', cap)
    stage.style.setProperty('--ig-dot-cap', dotCap(cap))
    stage.style.setProperty('--ig-join', join)
    stage.style.setProperty('--ig-miter', String(join === 'miter' ? MITER_LIMIT : 4))
    const tf = []
    if (rotate) tf.push(`rotate(${rotate}deg)`)
    if (flipH) tf.push('scaleX(-1)')
    if (flipV) tf.push('scaleY(-1)')
    stage.style.setProperty('--ig-transform', tf.length ? tf.join(' ') : 'none')
  }, [size, inspectPx, stroke, color, cap, join, rotate, flipH, flipV, themeInk, absStroke, baseSvgText, isStroke, isColoredPack, rendersInline])

  // Lock page scroll + restore focus to the opener on unmount (mirror ExportPanel).
  useEffect(() => {
    const unlockScroll = lockScroll()
    // What had focus when the editor first opened. Picking a Similar tile swaps this component for
    // a new one whose own activeElement is a tile in the old dialog, so the page hands it down.
    const opener = openerRef?.current?.el || restoreRef.current
    return () => {
      unlockScroll()
      // Swapped for another icon's editor (Similar): that one takes focus itself.
      if (document.querySelector('.ied')) return
      // Still the icon it opened on: back to whatever opened it. Swapped through Similar: the
      // cell of the icon now open, else whatever opened the editor.
      const openedOn = openerRef?.current?.key
      const live = opener?.isConnected ? opener : null
      const target = openedOn && openedOn === iconCellKey(icon || {}) ? (live || findIconCell(icon)) : (findIconCell(icon) || live)
      if (target && typeof target.focus === 'function') target.focus()
    }
    // icon is fixed for this instance: a different icon remounts it (key).
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // The save picker is a panel inside this dialog, over the inspector and foot. While it is open
  // those two are visibility:hidden, so the Tab trap below skips them. Escape closes the picker
  // first and the dialog on the next press.
  const closeSavePicker = () => { setSavePickerOpen(false); setNewProjOpen(false); setNewProjName('') }
  // Read by the key handler below. A ref, because that effect must not re-run (and re-focus
  // the panel) every time the picker opens or closes.
  const savePickerOpenRef = useRef(false)
  useEffect(() => { savePickerOpenRef.current = savePickerOpen }, [savePickerOpen])
  const splitOpenRef = useRef(false)
  useEffect(() => { splitOpenRef.current = splitOpen }, [splitOpen])
  const endsRowRef = useRef(null)

  // Opening moves focus to the back arrow. Closing hands it to the Save button, but only when
  // nothing else has it: a click on another control keeps its own focus.
  const pickerWasOpenRef = useRef(false)
  useEffect(() => {
    if (savePickerOpen) {
      pickerWasOpenRef.current = true
      // preventScroll: the sheet is still sliding in, and a scroll to it would move the clipped dialog.
      requestAnimationFrame(() => document.getElementById('ied-spb')?.focus({ preventScroll: true }))
      return undefined
    }
    if (!pickerWasOpenRef.current) return undefined
    pickerWasOpenRef.current = false
    const frame = requestAnimationFrame(() => {
      const held = document.activeElement
      if (!held || held === document.body) document.getElementById('ied-save')?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [savePickerOpen])
  // A press anywhere outside the picker and the Save button closes it. Capture phase: the dialog
  // stops mousedown from bubbling, so a bubble listener never hears a press inside the dialog.
  useEffect(() => {
    if (!savePickerOpen) return undefined
    const onDown = (e) => {
      if (e.target.closest?.('.ied-spn, #ied-save')) return
      setSavePickerOpen(false); setNewProjOpen(false); setNewProjName('')
    }
    document.addEventListener('mousedown', onDown, true)
    return () => document.removeEventListener('mousedown', onDown, true)
  }, [savePickerOpen])

  // Move focus into the dialog once, on mount.
  useEffect(() => { panelRef.current?.focus() }, [])

  // On the phone sheet, follow the on-screen keyboard through the visual viewport. --ied-vh is a
  // hundredth of the visible height and --ied-kb how far the keyboard lifts the sheet (both
  // used by icon-editor.css); data-kb folds the stage to a bar ("up") or drops it ("tight", under
  // 400px visible) so the field being typed in and its button always have room.
  useEffect(() => {
    const vv = window.visualViewport
    const root = panelRef.current
    if (!vv || !root || !onSheet) return undefined
    let base = Math.max(window.innerHeight, vv.height)
    let width = window.innerWidth
    const sync = () => {
      if (window.innerWidth !== width) { width = window.innerWidth; base = Math.max(window.innerHeight, vv.height) }
      if (vv.scale > 1.01) return
      base = Math.max(base, window.innerHeight, vv.height)
      const up = base - vv.height > 120
      root.style.setProperty('--ied-vh', `${vv.height / 100}px`)
      root.style.setProperty('--ied-kb', `${Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop))}px`)
      if (up) root.setAttribute('data-kb', vv.height < 400 ? 'tight' : 'up')
      else root.removeAttribute('data-kb')
    }
    sync()
    vv.addEventListener('resize', sync)
    vv.addEventListener('scroll', sync)
    return () => {
      vv.removeEventListener('resize', sync)
      vv.removeEventListener('scroll', sync)
      root.style.removeProperty('--ied-vh')
      root.style.removeProperty('--ied-kb')
      root.removeAttribute('data-kb')
    }
  }, [onSheet])

  // Trap Tab, close on Escape (mirror ExportPanel).
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (savePickerOpenRef.current) { setSavePickerOpen(false); setNewProjOpen(false); setNewProjName('') }
        else if (splitOpenRef.current) { setSplitOpen(false); endsRowRef.current?.focus() }
        else onClose()
        return
      }
      if (e.key !== 'Tab') return
      // Only what can take focus right now: a hidden Similar tile (visibility
      // hidden, or inside a collapsed block) is not a Tab stop.
      const f = Array.from(panelRef.current?.querySelectorAll(
        'button:not([disabled]), a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      ) || []).filter(el => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden' && !el.closest('[inert]'))
      if (f.length === 0) return
      const first = f[0]
      const last = f[f.length - 1]
      // The dialog itself holds focus on open and after a press on a blank part of it, and focus
      // can be outside it: both enter the loop from the end Tab was heading for.
      const here = document.activeElement
      // Focus inside a menu, popover or dialog opened from the editor (they sit at the end of
      // <body>, outside the panel) belongs to that overlay, which keeps its own Tab order.
      if (here && here !== document.body && !panelRef.current?.contains(here) && here.closest?.(CHILD_OVERLAY)) return
      const outside = !here || here === panelRef.current || !panelRef.current?.contains(here)
      if (e.shiftKey && (here === first || outside)) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && (here === last || outside)) { e.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const strokeCaption = strokeScaleCaption({ size, stroke, absolute: absStroke })
  // Weight presets are shares of the icon's own line: Fine half, Light three quarters, Regular as drawn.
  const weightPresets = [['fine', 'Fine', 0.5], ['light', 'Light', 0.75], ['regular', 'Regular', 1]]
    .map(([key, name, k]) => [key, name, Math.round(strokeBase * k * 100) / 100])
  const weightNow = weightPresets.find(([, , v]) => Math.abs(v - stroke) < 0.005)?.[0] || null
  const weightIsCustom = weightCustom || !weightNow
  // A saved icon can open on Pro settings (a custom size, or ends and corners other than round)
  // for a viewer whose Pro has lapsed. Once the plan is known and is not Pro, put those back to
  // the free settings, so nothing is copied, downloaded or saved with them. Never before the plan
  // is known: `isPro` reads false while billing loads, which would wipe a Pro viewer's settings.
  // Done during render, so the Pro settings are never painted or exported for a frame; once reset,
  // the condition is false and the re-render settles.
  if (planKnown && isProSetting({ size, isPro, cap, join })) {
    const free = freeSettings({ size, isPro, cap, join })
    setSize(free.size); setCustomOpen(false); setLastCustom(null); setSizeText(String(free.size)); setClampedTo(null)
    setCap(free.cap); setJoin(free.join); setSplitOpen(false)
  }
  const lineStyle = lineStyleOf(cap, join)
  // A change of ends or corners fades the stage art and the size rail in, once, without
  // remounting them. Not on the first draw; not under reduced motion.
  const lookKey = `${cap}|${join}`
  const lookSeen = useRef(lookKey)
  useEffect(() => {
    if (lookSeen.current === lookKey) return
    lookSeen.current = lookKey
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const parts = [stageRef.current?.querySelector('.ied-stage-host, .ied-stage-img'), railRef.current?.querySelector('.ied-sizes-rail')]
    for (const el of parts) el?.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 140, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' })
  }, [lookKey])
  const pickLineStyle = (s, el) => {
    if (!isPro && s.pro) { tryPro(lineTryKey(s.id), el, { cap: s.cap, join: s.join, caption: s.name }); return }
    setCap(s.cap); setJoin(s.join); markDirty()
  }
  // A Free viewer pressing an ends or corners option that makes a Pro pair: nothing changes, the popup names it.
  const pickEndsCorners = (el, nextCap, nextJoin) => {
    if (!isPro && isProLineStyle(nextCap, nextJoin)) {
      // Always the ends-and-corners prompt: a pair that equals Sharp or Crisp is still the control
      // the viewer pressed, so the heading, body and picture name one feature.
      tryPro('line-ends-corners', el, { cap: nextCap, join: nextJoin, caption: 'Custom ends and corners' })
      return
    }
    setSplitOpen(true); setCap(nextCap); setJoin(nextJoin); markDirty()
  }
  // The rail's five drawings: the icon exported at each preset with the settings now on screen.
  const railArt = useMemo(() => {
    if (!baseSvgText) return {}
    const out = {}
    for (const n of ICON_SIZE_PRESETS) {
      out[n] = serializeCustomizedSvg(baseSvgText, {
        size: n, color: isColoredPack ? undefined : (color || themeInk), stroke, isStroke, absStroke, cap, join, rotate, flipH, flipV,
      })
    }
    return out
  }, [baseSvgText, color, themeInk, isColoredPack, stroke, isStroke, absStroke, cap, join, rotate, flipH, flipV])
  // The line-style tiles' three drawings: the same icon, each in one style.
  const lineArt = useMemo(() => {
    if (!baseSvgText || !isStroke) return {}
    const out = {}
    for (const s of LINE_STYLES) {
      out[s.id] = serializeCustomizedSvg(baseSvgText, {
        size: LINE_TILE_PX, color: isColoredPack ? undefined : themeInk, stroke,
        isStroke, absStroke, cap: s.cap, join: s.join, rotate, flipH, flipV,
      })
    }
    return out
  }, [baseSvgText, themeInk, isColoredPack, isStroke, stroke, absStroke, rotate, flipH, flipV])
  // The ends and corners grid: the same icon at every pairing of an end with a corner.
  const pairArt = useMemo(() => {
    if (!baseSvgText || !isStroke) return {}
    const out = {}
    for (const c of LINE_CORNERS) {
      for (const e of LINE_ENDS) {
        out[`${e.v}|${c.v}`] = serializeCustomizedSvg(baseSvgText, {
          size: LINE_TILE_PX, color: isColoredPack ? undefined : themeInk, stroke,
          isStroke, absStroke, cap: e.v, join: c.v, rotate, flipH, flipV,
        })
      }
    }
    return out
  }, [baseSvgText, themeInk, isColoredPack, isStroke, stroke, absStroke, rotate, flipH, flipV])
  const serializedOutput = useMemo(
    () => serializeCustomizedSvg(baseSvgText, { size, color: (!isColoredPack && color) || undefined, stroke, isStroke, absStroke, cap, join, rotate, flipH, flipV }),
    [baseSvgText, size, color, isColoredPack, stroke, isStroke, absStroke, cap, join, rotate, flipH, flipV],
  )
  // "Copied!" describes the markup that was copied: it shows only while the output is still that markup.
  const copied = copiedMark && copiedMark.out === serializedOutput ? copiedMark.kind : ''
  const setCopied = (kind) => setCopiedMark(kind ? { kind, out: serializedOutput } : null)

  const stageImgUrl = useMemo(() => {
    if (!activeIcon?.cdn) return ''
    const p = { size: inspectPx }
    const imgColor = isColoredPack ? '' : (color || themeInk)
    if (imgColor) p.color = imgColor
    if (rotate) p.rotate = rotate
    if (flipH) p.flipH = true
    if (flipV) p.flipV = true
    return buildSvgUrl(API_HOSTS[0], activeIcon.pack, activeIcon.name, p)
  }, [activeIcon, inspectPx, color, isColoredPack, themeInk, rotate, flipH, flipV])

  // Reuse the grid's cached markup, resolving currentColor for standalone images.
  const previewSvg = useMemo(() => serializeCustomizedSvg(baseSvgText, {
    size: inspectPx, color: isColoredPack ? undefined : (color || themeInk),
    stroke: zoomedStroke({ px: stroke, absolute: absStroke, drawSize: inspectPx, exportSize: size }), isStroke, absStroke, cap, join, rotate, flipH, flipV,
  }), [baseSvgText, size, inspectPx, color, themeInk, isColoredPack, stroke, isStroke, absStroke, cap, join, rotate, flipH, flipV])
  const previewSrc = useMemo(() => (previewSvg ? svgToDataUri(previewSvg) : stageImgUrl), [previewSvg, stageImgUrl])
  // The frame on screen is the last one that decoded for THIS icon. A new size,
  // rotation or colour decodes off-screen and swaps in, so the picture never
  // blanks between frames; "Loading…" only covers an icon's first paint.
  const [frame, setFrame] = useState(() => ({ id: currentId, src: previewSvg ? previewSrc : '', failed: false }))
  useEffect(() => {
    if (!previewSrc) return undefined
    let live = true
    const probe = new Image()
    probe.onload = () => { if (live) setFrame({ id: currentId, src: previewSrc, failed: false }) }
    probe.onerror = () => { if (live) setFrame(f => ({ id: currentId, src: f.id === currentId ? f.src : '', failed: true })) }
    probe.src = previewSrc
    return () => { live = false; probe.onload = null; probe.onerror = null }
  }, [previewSrc, currentId, loadTry])
  const shownSrc = (frame.id === currentId && frame.src) || (previewSvg ? previewSrc : '')
  const imageError = frame.id === currentId && frame.failed
  // "Try again" on a failed stage: drop what is held for this icon (an answer that
  // was not valid SVG included), lift any cool-down, and ask once more.
  const retryLoad = () => {
    if (activeIcon?.cdn && !activeIcon.custom) evictSvgText(activeIcon.pack, activeIcon.name)
    clearIconifyCooldown()
    setFetched({ id: null, svg: null, err: false, animated: false })
    setFrame(f => (f.id === currentId ? { ...f, failed: false } : f))
    setLoadTry(n => n + 1)
  }
  // Duotone artwork (fills with an opacity layer) keeps its own two-tone treatment when no colour is picked.
  const isDuotone = caps.kind === 'duotone'
  // Brand/colored artwork keeps its own colours and sits on the page ground, like
  // an un-tinted mono icon. Near-page-ink artwork gets the same faint halo as its
  // grid cell; the tone comes from the shared cache, refined by the stage image's
  // own onLoad sampling if the grid has not measured it.
  // A saved pack glyph has no stage <img> to sample (it is drawn inline), so its
  // tone comes from the grid's measurement of the same glyph, else from its markup.
  const brandKey = activeIcon?.cdn && !activeIcon.custom && isColoredPack ? svgKey(activeIcon.pack, activeIcon.name) : null
  const savedPack = !!(activeIcon?.custom && isColoredPack)
  const inkKey = brandKey || (savedPack ? `saved:${activeIcon.key}` : null)
  const [brandInk, setBrandInk] = useState(() => measuredInk(activeIcon, brandKey) || 'mid')
  const [prevInkKey, setPrevInkKey] = useState(inkKey)
  if (inkKey !== prevInkKey) {
    // Derive-during-render on icon change (no effect → no cascading-render lint).
    setPrevInkKey(inkKey)
    setBrandInk(measuredInk(activeIcon, brandKey) || 'mid')
  }
  useEffect(() => {
    if (!savedPack || !baseSvgText || measuredInk(activeIcon, null)) return
    let cancelled = false
    sampleSvgInk(baseSvgText, (ink) => {
      if (cancelled) return
      if (activeIcon.key) SAVED_INK.set(activeIcon.key, ink)
      setBrandInk(ink)
    })
    return () => { cancelled = true }
  }, [savedPack, baseSvgText, activeIcon])
  const onStageImgLoad = (e) => {
    // Only a data: frame can be read back; the remote fallback shown before the
    // markup arrives would taint the canvas and cache a wrong measurement.
    if (!brandKey || !e.currentTarget.currentSrc.startsWith('data:')) return
    if (!glyphCache.has(brandKey)) glyphCache.set(brandKey, sampleGlyph(e.currentTarget))
    setBrandInk(glyphCache.get(brandKey).ink)
  }
  // The halo keeps art that matches its ground readable, so it follows the ground
  // the stage is on (Page is the theme's own), not the theme alone.
  const stageHalo = isColoredPack ? haloFor(brandInk, ground === 'page' ? theme : ground === 'dark' ? 'dark' : 'light', activeIcon?.pack) : ''
  // Low contrast is a note, never a switch: the person decides. Coloured art keeps
  // its own colours, so there is nothing to measure.
  const contrastNote = isColoredPack ? null : groundContrastNote({ ink: color || themeInk, ground, theme })
  const choice = colourChoice(color)
  const choiceName = { text: isDuotone ? 'Original' : 'Text colour', black: 'Black', white: 'White', custom: (color || '').toUpperCase() }[choice]
  // Until the stage has its own art, show the glyph the grid drew for this icon
  // (same data: URI, so nothing new is fetched) in the stage's box. The grid's tint
  // is the theme ink, so it only matches while the icon is drawn in that ink (no
  // colour chosen). With no grid glyph (or a chosen colour) the slot stays the same
  // size and paints nothing.
  const waitSrc = activeIcon?.cdn && !activeIcon.custom && (isColoredPack || !color) ? glyphDataUri(activeIcon.pack, activeIcon.name) : ''
  const stageWait = waitSrc
    ? <img className={`ied-stage-img ied-stage-wait ${invClass(activeIcon.pack)}`} src={waitSrc} width={inspectPx} height={inspectPx} alt="" aria-hidden="true" />
    : <span className="ied-stage-img ied-stage-wait" style={{ width: inspectPx, height: inspectPx }} aria-hidden="true" />

  // Set by any change, including one back to a default, so Back knows there is something to keep.
  const [touched, setTouched] = useState(!!kept)
  const markDirty = () => { setTouched(true); setSavedState(s => (s === 'saved' ? 'idle' : s)) }

  const applyPaste = () => {
    const clean = sanitizeSvgMarkup(pasteText)
    if (!clean) { setPasteErr(true); return }
    setPasteErr(false)
    setPasted({ svg: clean, isStroke: readArtwork(clean).strokeN > 0 })
  }

  // Free-tier daily cap: gate BEFORE the clipboard write, so a capped copy is a
  // pure no-op that opens the upgrade prompt — nothing lands on the clipboard.
  // Copy, save and download need the icon's real markup. A coloured-pack stage is
  // an <img> that paints before that markup arrives, so these wait for it (their
  // buttons are disabled meanwhile) rather than send an empty string.
  const handleCopySvg = async () => {
    if (!baseSvgText) return
    // Written here, with the textarea fallback for a browser without the Clipboard API, and
    // the app's `onCopy` told it is written so it only raises the toast: one write per press.
    // When this write fails, `onCopy` gets its own try, and says why if that fails too.
    let ok = await writeClipboard(serializedOutput)
    if (ok) onCopy?.(serializedOutput, { written: true })
    else if (onCopy) ok = (await onCopy(serializedOutput)) === true
    if (!ok) return
    trackIconCopy(activeIcon?.pack || null, activeIcon?.name || 'icon')
    setCopied('svg')
    setTimeout(() => setCopied(''), 2000)
    if (activeIcon) window.dispatchEvent(new CustomEvent('uil4b:icon-copied', { detail: iconCellKey(activeIcon) }))
    addRecentIcon(recentPayload(activeIcon), 'copy')
  }

  const handleCopyCode = async () => {
    if (!baseSvgText) return
    const ok = await writeClipboard(serializedOutput)
    if (!ok) return
    exportMade('copy')
    trackIconCopy(activeIcon?.pack || null, activeIcon?.name || 'icon')
    setCopied('code')
    setTimeout(() => setCopied(''), 2000)
  }

  // Copying the SVG stays free; taking the FILE needs a free account.
  // See src/hooks/useExportGate.js.
  // Every format goes through the same gate. `format` is a described format from
  // utils/iconDownload.js; the result tells the button what to show.
  const handleDownload = async (format) => {
    if (!serializedOutput) return { status: 'none' }
    if (format.kind === 'png' && !isPro) { tryPro('export-png', null, { caption: 'PNG at 1x, 2x and 4x' }); return { status: 'none' } }
    if (!(await requireExportAccount('download this icon'))) return { status: 'cancelled' }
    const file = downloadFileName(activeIcon?.name, format)
    // The button only has room for "Retry", so the toast says what happened and what to do.
    const failed = () => {
      const message = format.kind === 'png' ? 'Couldn’t make the PNG. Try again, or pick SVG.' : 'Couldn’t make the file. Try again.'
      window.dispatchEvent(new CustomEvent('uil4b:toast', { detail: { message, type: 'error' } }))
      return { status: 'failed' }
    }
    try {
      if (format.kind === 'svg') {
        saveBlobAs(new Blob([serializedOutput], { type: 'image/svg+xml' }), file)
      } else {
        // The PNG is the icon drawn at `px`, so it is serialised at that size: a
        // Relative stroke keeps its share of the icon at every scale, a Fixed one keeps
        // its pixels. A plain icon takes the ink the stage shows because a PNG has no
        // `currentColor` to inherit.
        const svg = serializeCustomizedSvg(baseSvgText, {
          size: format.px, color: isColoredPack ? undefined : (color || themeInk),
          stroke, isStroke, absStroke, cap, join, rotate, flipH, flipV,
        })
        // The server reduces the markup to the allow-listed subset, sets its size and draws
        // the PNG; the browser saves the bytes it answers with.
        const made = await requestGlyphExport({ kind: 'icon-png', svg, px: format.px })
        if (made.status === 'pro-required') { tryPro('export-png', null, { caption: 'PNG at 1x, 2x and 4x' }); return { status: 'none' } }
        if (made.status === 'signed-out') { await requireExportAccount('download this icon'); return { status: 'none' } }
        if (made.status !== 'ok') return failed()
        const blob = glyphPngBlob(made)
        if (!blob) return failed()
        saveBlobAs(blob, file)
      }
      return { status: 'done', file }
    } catch { return failed() }
  }
  const pickDownloadFormat = (id) => { setDlFormat(id); writeDownloadFormat(id) }

  // The animated file is the markup the Pro-checked route served, untouched. The
  // customiser's own markup has been through the sanitiser, which drops the
  // animation, so this asks the glyph store for the original instead.
  const showAnimatedDownload = offersAnimatedDownload(activeIcon?.pack, isPro)
  const [animDl, setAnimDl] = useState('idle')
  const animDlTimer = useRef(0)
  useEffect(() => () => clearTimeout(animDlTimer.current), [])
  const handleAnimatedDownload = async () => {
    if (!showAnimatedDownload || animDl === 'building') return
    if (!(await requireExportAccount('download this animated icon'))) return
    clearTimeout(animDlTimer.current)
    setAnimDl('building')
    let next = 'failed'
    try {
      const blob = animatedDownloadBlob(await fetchSvgText(activeIcon.pack, activeIcon.name))
      if (blob) {
        saveBlobAs(blob, animatedDownloadFileName(activeIcon.name))
        next = 'done'
      }
    } catch { /* shown as failed below */ }
    setAnimDl(next)
    animDlTimer.current = setTimeout(() => setAnimDl('idle'), next === 'done' ? 1600 : 4000)
  }

  // Saving is a two-step flow: pick a project, then write. Signed-out users are
  // gated to login first — projects are account-scoped, so the per-project save
  // cap can't be enforced without one.
  const handleSave = () => {
    if (!activeIcon || !baseSvgText) return
    if (!user) { promptSaveLogin(); return }
    setSavePickerOpen(true)
  }

  // ANTI-TAMPER: the per-project cap is enforced BEFORE any compute — an
  // over-cap non-Pro save routes to checkout with no record built and the
  // Custom store never written.
  const handleSaveToProject = (projectId) => {
    if (!activeIcon || !baseSvgText) return
    const existing = readCustomIcons()
    const used = existing.filter(r => r.projectId === projectId).length
    if (!isPro && used >= saveLimit) { setSavePickerOpen(false); openInNewTab('/plans'); return }
    const base = activeIcon.custom ? activeIcon.base : (activeIcon.cdn || activeIcon.d ? activeIcon.name : 'icon')
    const { iteration, name } = nextCustomName(base, existing)
    const colored = isColoredPack || !!color || (activeIcon.pasted === true && !isStroke)
    const svg = serializeCustomizedSvg(baseSvgText, { size, color: (!isColoredPack && color) || undefined, stroke, isStroke, absStroke, cap, join, rotate, flipH, flipV })
    const record = {
      ...newCustomIconStamp(),
      base, iteration, name, projectId,
      pack: activeIcon.pack || null, cdn: !!activeIcon.cdn,
      svg, color: isColoredPack ? '' : (color || ''), size, stroke, absStroke, cap, join, isStroke, colored,
      // Stamp the unit. Records without it predate the pixel fix and stored
      // `stroke` in viewBox units; `customIconStrokePx` converts those on read,
      // and this marker is what stops a converted value being converted twice.
      strokeUnit: STROKE_UNIT_REF,
    }
    setSavePickerOpen(false)
    setNewProjOpen(false)
    setNewProjName('')
    if (!writeCustomIcons([record, ...existing])) { setSavedState('error'); return }
    addRecentIcon(recentPayload(activeIcon), 'edit')
    setSavedProjectId(projectId)
    setSavedState('saved')
  }

  // "New" in the picker: a 4th free project is the upgrade moment — close the
  // picker and surface the projects gate instead of a dead-end error.
  const handleNewProject = () => {
    if (!isPro && projects.length >= projectLimit) {
      setSavePickerOpen(false)
      showProGate('projects')
      return
    }
    setNewProjOpen(true)
  }

  const handleCreateAndSave = () => {
    const name = newProjName.trim()
    if (!name) return
    try {
      const id = saveProject(name, { blank: true })
      handleSaveToProject(id)
    } catch (err) {
      setSavePickerOpen(false)
      // Not the cap: the account's list is still loading or did not load, and nothing was created.
      if (isCountUnknownError(err) || isNotSavedError(err)) { setSavedState('error'); return }
      showProGate('projects')
    }
  }

  // Reset every control to its opening default (a fresh, un-edited icon).
  const handleReset = () => {
    const d = CUSTOMISER_DEFAULTS
    setSize(d.size)
    setCustomOpen(false)
    setLastCustom(null)
    setSizeText(String(d.size))
    setClampedTo(null)
    setColor(d.color)
    strokeTouched.current = false
    rememberStroke(null)
    setStroke(strokeBase)
    setWeightCustom(false)
    setAbsStroke(d.absStroke)
    setCap(d.cap)
    setJoin(d.join)
    setSplitOpen(false)
    setRotate(d.rotate)
    setFlipH(d.flipH)
    setFlipV(d.flipV)
    markDirty()
    // The button hides once nothing differs, so focus goes to the first control.
    requestAnimationFrame(() => railRef.current?.querySelector('[role="radio"][aria-checked="true"]')?.focus())
  }

  // A Free viewer pressing a Pro control: nothing changes, and the popup names that one feature
  // beside this icon drawn the way they tried. The control is focused first (Safari does not
  // focus a button on click), so closing the popup hands focus back to it.
  const sizeRangeCaption = `Any size from ${CUSTOM_SIZE_MIN} to ${CUSTOM_SIZE_MAX}px`
  const tryPro = (key, el, { cap: tryCap = cap, join: tryJoin = join, caption } = {}) => {
    const copy = tryCopy(key)
    if (!copy) return
    el?.focus?.()
    const proofSvg = (proofCap, proofJoin) => baseSvgText ? serializeCustomizedSvg(baseSvgText, {
      size: PROOF_PX, color: isColoredPack ? undefined : (color || themeInk),
      stroke: zoomedStroke({ px: stroke, absolute: absStroke, drawSize: PROOF_PX, exportSize: PROOF_PX }),
      isStroke, absStroke, cap: proofCap, join: proofJoin, rotate, flipH, flipV,
    }) : ''
    const svg = proofSvg(tryCap, tryJoin)
    const freeSvg = proofSvg(cap, join)
    const plate = proofGround(ground, theme)
    // These three show what the plan adds as a picture of the feature itself; the line styles
    // show the viewer's own icon before and after.
    const visual = !!svg && ['custom-size', 'export-png', 'line-ends-corners'].includes(key)
    // The line styles differ at the ends and corners of a stroke, which a whole icon at 64px
    // hides. Both sides draw one chunky zigzag, so every end and corner reads.
    const isLineKey = key === 'line-sharp' || key === 'line-crisp'
    const ink = isColoredPack ? themeInk : (color || themeInk)
    const zigzag = (zCap, zJoin) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-3 -3 30 30" width="${PROOF_PX}" height="${PROOF_PX}" fill="none" stroke="${ink}" stroke-width="5" stroke-linecap="${zCap}" stroke-linejoin="${zJoin}" stroke-miterlimit="4"><path d="M5 18L10 7L15 17L19 6"/></svg>`
    const proof = visual ? (
      <ProVisual kind={key} src={svgToDataUri(freeSvg)} plate={plate} cellSrc={(c, j) => svgToDataUri(proofSvg(c, j))} />
    ) : svg ? (
      <>
        <div className="ui-pro-proof-art" style={plate}>
          <img src={svgToDataUri(svg)} width={PROOF_PX} height={PROOF_PX} alt="" />
        </div>
        {caption && <p className="ui-pro-proof-cap">{caption}</p>}
      </>
    ) : undefined
    openProModal({ gate: copy.gate, title: copy.title, subtitle: copy.subtitle, lock: copy.lock, reason: copy.reason, visualRight: true, proof,
      proofPair: svg && !visual ? [
        { src: svgToDataUri(isLineKey ? zigzag(cap, join) : freeSvg), label: 'Your style', style: plate },
        { src: svgToDataUri(isLineKey ? zigzag(tryCap, tryJoin) : svg), label: caption || 'Pro style', style: plate, pro: true },
      ] : undefined })
  }

  const checkedSizeRadio = () => railRef.current?.querySelector('[role="radio"][aria-checked="true"]')

  // ── The size rail ──
  const railSizes = ICON_SIZE_PRESETS
  // Custom is chosen, or the size is one the rail has no cell for.
  const customShown = customOpen || !railSizes.includes(size)
  const customValue = !railSizes.includes(size) ? size : lastCustom
  // A viewer who is not Pro sees the Pro tag on Custom until it holds a size.
  const customTagged = !isPro && !(customShown && customValue != null)
  // The tagged chip is the Pro prompt at every width; only a chip that already holds a size opens the field.
  const customPrompts = customTagged
  const pickPreset = (n) => {
    setSize(n); setCustomOpen(false); setSizeText(String(n)); setClampedTo(null); markDirty()
  }
  // A pointer press on Custom goes straight into the field (flushSync, so the field
  // exists while the press is still the user gesture and a phone raises its keyboard).
  // A keyboard press or an arrow key leaves focus on the radio; Tab goes in.
  const pickCustom = (e) => {
    if (customPrompts) { tryPro('custom-size', e.currentTarget, { caption: sizeRangeCaption }); return }
    const pointer = e.detail > 0
    if (!customShown) {
      const next = lastCustom ?? size
      const open = () => { setCustomOpen(true); setSize(next); setSizeText(String(next)); setClampedTo(null); markDirty() }
      if (pointer) flushSync(open); else open()
    }
    if (pointer) { sizeInputRef.current?.focus(); sizeInputRef.current?.select() }
  }
  const commitSize = (text, fromEnter) => {
    const parsed = parseCustomSize(text)
    if (!parsed) { setSizeText(String(size)); setClampedTo(null); return }
    const { value, clamped } = parsed
    if (!isPro && !isPresetSize(value)) { setSizeText(String(size)); setClampedTo(null); tryPro('custom-size', sizeInputRef.current, { caption: sizeRangeCaption }); return }
    setClampedTo(clamped ? value : null)
    setSizeText(String(value))
    setSize(value)
    markDirty()
    if (railSizes.includes(value)) {
      setCustomOpen(false)
      // The field is going away; Enter keeps the keyboard where the person is.
      if (fromEnter) requestAnimationFrame(() => checkedSizeRadio()?.focus())
    } else {
      setCustomOpen(true)
      setLastCustom(value)
    }
  }
  const stepSize = (dir, big) => {
    const base = parseCustomSize(sizeText)?.typed ?? size
    const next = Math.min(CUSTOM_SIZE_MAX, Math.max(CUSTOM_SIZE_MIN, base + dir * (big ? 10 : 1)))
    if (!isPro && !isPresetSize(next)) { tryPro('custom-size', sizeInputRef.current, { caption: sizeRangeCaption }); return }
    setSize(next); setSizeText(String(next)); setClampedTo(null); markDirty()
    if (!isPresetSize(next)) setLastCustom(next)
  }
  const onSizeKey = (e) => {
    if (e.key === 'Enter') { e.preventDefault(); commitSize(sizeText, true) }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); stepSize(e.key === 'ArrowUp' ? 1 : -1, e.shiftKey) }
    else if (e.key === 'Escape') {
      // Escape cancels the field and never closes the editor: an uncommitted edit goes back, and
      // focus moves to the size radio, so the next Escape closes the editor as everywhere else.
      e.preventDefault(); e.stopPropagation()
      setSizeText(String(size)); setClampedTo(null)
      sizeCancelRef.current = true // the blur this focus move causes must not commit the edit just cancelled
      checkedSizeRadio()?.focus()
      sizeCancelRef.current = false
    }
  }
  // Keep the field clear of the pinned foot, and of the keyboard where the visual
  // viewport reports it.
  const revealSizeField = useCallback(() => {
    const row = sizeRowRef.current
    const root = panelRef.current
    if (!row || !root) return
    const foot = root.querySelector('.ied-ft')
    // The nearest ancestor that really scrolls. The stage column does not, so there may be none.
    let scroller = row.parentElement
    while (scroller && scroller !== root && !(scroller.scrollHeight > scroller.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(scroller).overflowY))) scroller = scroller.parentElement
    if (!scroller || scroller === root) return
    const vv = window.visualViewport
    const floor = Math.min(foot ? foot.getBoundingClientRect().top : Infinity, vv ? vv.offsetTop + vv.height : Infinity) - 16
    const over = row.getBoundingClientRect().bottom - floor
    if (over > 0) scroller.scrollTop += over
  }, [])
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv || !customShown) return undefined
    const onResize = () => { if (document.activeElement === sizeInputRef.current) revealSizeField() }
    vv.addEventListener('resize', onResize)
    return () => vv.removeEventListener('resize', onResize)
  }, [customShown, revealSizeField])
  // True while any control differs from what handleReset sets.
  const edited = size !== CUSTOMISER_DEFAULTS.size || color !== CUSTOMISER_DEFAULTS.color
    || stroke !== strokeBase || absStroke !== CUSTOMISER_DEFAULTS.absStroke
    || cap !== CUSTOMISER_DEFAULTS.cap || join !== CUSTOMISER_DEFAULTS.join
    || rotate !== CUSTOMISER_DEFAULTS.rotate || flipH !== CUSTOMISER_DEFAULTS.flipH
    || flipV !== CUSTOMISER_DEFAULTS.flipV

  // Back steps out of an open picker first (false: the editor stays open), then closes the editor
  // and stays in the library. Unsaved edits are kept for the next time this icon is opened.
  useCloseOnBack(true, () => {
    // A popup over the editor has a Back step of its own on a phone only; elsewhere it closes as on Escape.
    const at = document.activeElement
    const over = at?.closest(CHILD_OVERLAY)
    if (over && !over.contains(panelRef.current) && !panelRef.current?.contains(over)) {
      at.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
      return false
    }
    if (savePickerOpen) { closeSavePicker(); return false }
    if (splitOpen) { setSplitOpen(false); endsRowRef.current?.focus(); return false }
    if (savedState !== 'saved' && (touched || edited || pasted || pasteText)) {
      keptEdits.set(keptKey, { size, color, stroke, absStroke, cap, join, rotate, flipH, flipV, pasted, pasteText })
    }
    onClose()
    return true
  })

  const savedProjectName = useMemo(() => {
    if (!savedProjectId) return null
    return projects.find(p => p.id === savedProjectId)?.name || null
  }, [savedProjectId, projects])

  // Projects that already hold a saved copy of THIS base icon — surfaced at the
  // foot of the popup so opening the original still tells you where your edited
  // versions live.
  const savedInProjects = useMemo(() => {
    if (!activeIcon || activeIcon.custom || activeIcon.pasted) return []
    const names = new Set()
    for (const r of readCustomIcons()) {
      if (r.base !== activeIcon.name || (r.pack || null) !== (activeIcon.pack || null) || !r.projectId) continue
      const p = projects.find(x => x.id === r.projectId)
      if (p) names.add(p.name)
    }
    return [...names]
    // savedState: re-check after each save so the note appears immediately.
  }, [activeIcon, projects, savedState]) // eslint-disable-line react-hooks/exhaustive-deps

  // The Save button's words. The full label is always the accessible name; a saved button also
  // carries `hv`, which the stylesheet swaps in on hover and focus where hover exists
  // ("Save to another project"), so a tap never latches it.
  const saveLabel = savedState === 'saved'
    ? { full: savedProjectName ? `Saved to ${savedProjectName}` : 'Saved to Custom Icons', hv: 'Save to another project', glyph: 'check' }
    : savedState === 'error' ? { full: 'Couldn’t save. Retry', short: 'Retry', glyph: 'alert' }
      : activeIcon?.custom ? { full: 'Save as new', short: 'Save', glyph: 'folder-plus' }
        : { full: 'Save to project', short: 'Save', glyph: 'folder-plus' }

  const title = addMode && !activeIcon ? 'Add a custom icon.' : (activeIcon?.name || 'Customise')
  // "{Pack}, {weight}" under the name: the pack lives here on a touch screen, where the grid shows it on hover only.
  const packName = activeIcon
    ? (activeIcon.custom ? 'Custom icon' : activeIcon.pasted ? 'Pasted SVG' : (WEIGHT_PACK_NAMES[activeIcon.pack] || PACK_LABELS[activeIcon.pack] || GRID_ONLY_PACK_LABELS[activeIcon.pack] || activeIcon.pack || ''))
    : ''
  // The sub-line names the style only when it is known: the pack's own style label (Regular,
  // Fill, Duo...) when the icon has styles, else "Regular" for line art. Fill art is not
  // called "solid": a fill-drawn outline (Phosphor Regular) is not solid.
  const currentStyle = styleTiles.find(t => t.current)?.label
  // The pack word only: a colour note in a pack's menu label ("Logos (colour)") is not part of its name.
  const headSub = !activeIcon ? '' : [packName.replace(/\s*\(colou?r\)$/i, ''), ownColours || caps.waiting ? '' : (currentStyle || (isStroke ? 'Regular' : ''))].filter(Boolean).join(', ')
  const codeBytes = useMemo(() => (serializedOutput ? new TextEncoder().encode(serializedOutput).length : 0), [serializedOutput])

  // The inspector scrolls on its own. The head draws its bottom hairline once it has scrolled, and the
  // foot its top hairline while more lies under the fold (icon-editor.css). The attributes are set
  // straight on the elements, so reading them never renders; they are re-read on scroll, when the
  // inspector resizes, and when its content changes.
  useEffect(() => {
    const root = panelRef.current
    const scroller = root?.querySelector('#ied-scroll')
    const head = root?.querySelector('.ied-hd')
    const foot = root?.querySelector('.ied-ft')
    if (!scroller || !head || !foot) return undefined
    let frame = 0
    const measure = () => {
      frame = 0
      head.toggleAttribute('data-on', scroller.scrollTop > 1)
      foot.toggleAttribute('data-on', scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop > 1)
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure) }
    measure()
    scroller.addEventListener('scroll', schedule, { passive: true })
    const resized = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule)
    const changed = new MutationObserver(schedule)
    resized?.observe(scroller)
    changed.observe(scroller, { childList: true, subtree: true, characterData: true })
    return () => {
      cancelAnimationFrame(frame)
      scroller.removeEventListener('scroll', schedule)
      resized?.disconnect()
      changed.disconnect()
      head.removeAttribute('data-on')
      foot.removeAttribute('data-on')
    }
  }, [activeIcon])

  // While the save sheet covers the editor on a phone, everything beneath it is inert.
  const lockBase = (savePickerOpen || splitOpen) && onSheet

  // A ground chip: a label on a pill. The card's group (768+) and the Preview ground section
  // (phones) both draw it; the stylesheet shows one.
  const groundChip = (g) => (
    <button
      key={g.id}
      type="button"
      role="radio"
      aria-checked={ground === g.id}
      tabIndex={ground === g.id ? 0 : -1}
      className="ied-bgb"
      data-g={g.id}
      onClick={() => chooseGround(g.id)}
    ><span className="ied-vh">{g.label}</span></button>
  )
  // The Custom size field: it sits in the size row, after the Custom chip.
  const exportFormat = effectiveFormat(dlFormat, size)
  const fileName = downloadFileName(activeIcon?.name, exportFormat)
  // The one export size the stage caption and the file chip both read: the PNG scale when a PNG is chosen.
  const exportPx = exportFormat.kind === 'png' ? exportFormat.px : size
  const customRowEl = (
    <div className="ied-cus" ref={sizeRowRef}>
      <div className="ied-cus-in">
        <div className="ied-cus-row">
          <label className="ied-vh" htmlFor="ied-size-input">Custom size</label>
          <span className="ied-numf">
            <input
              id="ied-size-input"
              ref={sizeInputRef}
              className="ied-in"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              enterKeyHint="done"
              autoComplete="off"
              spellCheck={false}
              value={sizeText}
              aria-describedby={clampedTo ? 'ied-size-range ied-size-note' : 'ied-size-range'}
              onChange={(e) => { setSizeText(e.target.value.replace(/\D/g, '').slice(0, 5)); setClampedTo(null) }}
              onKeyDown={onSizeKey}
              onFocus={(e) => { e.currentTarget.select(); requestAnimationFrame(revealSizeField) }}
              onBlur={() => { if (!sizeCancelRef.current && sizeText !== String(size)) commitSize(sizeText, false) }}
            />
            <span className="px" aria-hidden="true">px</span>
          </span>
          <span className="ied-vh" id="ied-size-range">From <span className="ied-num">{CUSTOM_SIZE_MIN}</span> to <span className="ied-num">{CUSTOM_SIZE_MAX}px</span></span>
        </div>
        {clampedTo && (
          <p className="ied-cus-clamp" id="ied-size-note" role="status">
            Sizes go from <span className="ied-num">{CUSTOM_SIZE_MIN}</span> to <span className="ied-num">{CUSTOM_SIZE_MAX}px</span>. Set to <span className="ied-num">{clampedTo}px</span>.
          </p>
        )}
      </div>
    </div>
  )
  // The jump row (phone sheet): the way down to the settings below the fold, each button showing its
  // current value. Stroke and Line style only exist for line icons.
  const jumpTo = (sectionId, focusSel, id) => {
    if (id) setJumpCur(id)
    const scroller = document.getElementById('ied-scroll')
    const target = document.getElementById(sectionId)
    if (!scroller || !target) return
    // The tapped tab stays current while its own scroll runs: the scroll passes the sections above it.
    if (id) {
      jumpHoldRef.current = id
      const release = () => { if (jumpHoldRef.current === id) jumpHoldRef.current = '' }
      scroller.addEventListener('scrollend', release, { once: true })
      setTimeout(release, 1200)
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    scroller.scrollTo({ top: scroller.scrollTop + target.getBoundingClientRect().top - scroller.getBoundingClientRect().top - 8, behavior: reduced ? 'auto' : 'smooth' })
    target.querySelector(focusSel)?.focus({ preventScroll: true })
  }
  // The tabs under the card read the sheet's position (aria-current follows the scroll).
  const [jumpCur, setJumpCur] = useState('')
  const jumpHoldRef = useRef('')
  const jumps = [
    ...(colourRow !== 'none' ? [{ id: 'colour', label: 'Colour', value: colourRow === 'original' ? 'Original' : choice === 'text' ? 'Default' : choice === 'custom' ? 'Custom' : choiceName, section: 'ied-sec-colour', focus: '.ied-chip, .ied-chips button', aria: 'Go to Colour' }] : []),
    ...(isStroke ? [
      { id: 'stroke', label: 'Weight', value: `${stroke}px`, section: 'ied-sec-stroke', focus: '.ied-seg button[tabindex="0"]', aria: `Go to Weight, ${stroke} pixels` },
      { id: 'line', label: 'Line style', value: lineStyle?.name || 'Custom', section: 'ied-sec-line', focus: '.ied-tile[tabindex="0"], .ied-seg button', aria: `Go to Line style, ${lineStyle?.name || 'custom'}` },
    ] : []),
    { id: 'rotate', label: 'Rotate', value: `${rotate}°`, section: 'ied-sec-rotate', focus: '.ied-ib', aria: `Go to Rotate and flip, ${rotate ? `rotated ${rotate} degrees` : 'not rotated'}` },
    { id: 'code', label: 'Code', value: `${codeBytes.toLocaleString('en-AU')} ${codeBytes === 1 ? 'byte' : 'bytes'}`, section: 'ied-sec-code', focus: '.ied-disc', aria: `Go to SVG code, ${codeBytes.toLocaleString('en-AU')} ${codeBytes === 1 ? 'byte' : 'bytes'}` },
  ]

  return (
    <div className="ied-overlay" style={groundVars(theme)} onMouseDown={onClose}>
      <div
        className={`ied${activeIcon ? '' : ' ied--paste'}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ied-title"
        ref={panelRef}
        tabIndex={-1}
        data-lenis-prevent
        onMouseDown={(e) => e.stopPropagation()}
      >
        {/* On the phone this is a bottom sheet (icon-editor.css): the grabber is its handle. The
            head comes first in the source so the tab order matches the sheet's top-to-bottom order;
            the desktop grid places every part explicitly. */}
        <div className="ied-gb" aria-hidden="true" />
        <div className="ied-hd" inert={lockBase || undefined}>
          <div className="ied-hd-text">
            <h2 className="ied-title" id="ied-title">{title}</h2>
            {headSub && <p className="ied-note">{headSub}</p>}
          </div>
          {/* The live icon, shown only while the keyboard has folded the card away (data-kb="tight"). */}
          {onSheet && activeIcon && (railArt[24] || railArt[16]) && (
            <span className="ied-hic" aria-hidden="true"><SizeArt markup={railArt[24] || railArt[16]} style={{ '--art': '24px' }} /></span>
          )}
          <div className="ied-hd-act">
            {/* Reset changes the controls and shows only once something differs. It stays before
                Close in the tab order. */}
            {activeIcon && edited && (
              <button type="button" className="ied-tn" onClick={handleReset}>Reset</button>
            )}
            <button type="button" className="ied-x" onClick={onClose} aria-label="Close customiser">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        </div>

        {activeIcon && (
          <div className="ied-stagecol" data-g={ground} inert={lockBase || undefined}>
            {/* The stage card: the ground fills it, the ground chips sit top left, the file the
                Download button hands over bottom left, the icon in the middle. */}
            <div className="ied-card" data-g={ground}>
            <div className="ied-grounds" ref={groundGroupRef} role="radiogroup" aria-label="Background" onKeyDown={steerRadios}>
              {GROUND_OPTS.map(g => groundChip(g))}
            </div>
            <span className="ied-fchip" title={fileName}>
              <span className="ied-nm"><span className="st">{fileName.slice(0, fileName.lastIndexOf('.'))}</span><span className="ex">{fileName.slice(fileName.lastIndexOf('.'))}</span></span>
            </span>

            {/* A contrast note sits over the stage's top edge. The visually hidden live region
                below is always in the DOM, so a note that arrives is announced in full. */}
            {contrastNote && (
              <div className="ied-contrast">
                <p>Hard to see on this background.</p>
                {contrastNote.suggest && (
                  <button type="button" className="ied-tn" onClick={() => fixGround(contrastNote.suggest)}>
                    Show on {contrastNote.suggest === 'light' ? 'Light' : 'Dark'}
                  </button>
                )}
              </div>
            )}
            <div className="ied-vh" aria-live="polite">
              {contrastNote && <p>{choiceName} is hard to see on this background.</p>}
            </div>

            <div className="ied-fig">
              <div className="ied-fig-in">
                <div className={`ied-ground ied-ground--${ground}${stageHalo ? ` ied-ground--${stageHalo}` : ''}`} ref={stageRef}>
                  {rendersInline ? (
                    <>
                      <div ref={hostRef} className="ied-stage-host" aria-hidden="true" />
                      {!baseSvgText && !loadErr && stageWait}
                      {!baseSvgText && <StageMsg failed={loadErr} onRetry={retryLoad} />}
                    </>
                  ) : (
                    <>
                      {shownSrc ? (
                        <img
                          className="ied-stage-img"
                          src={shownSrc}
                          width={inspectPx}
                          height={inspectPx}
                          alt={activeIcon.name}
                          onLoad={brandKey ? onStageImgLoad : undefined}
                          style={imageError ? { visibility: 'hidden' } : undefined}
                        />
                      ) : imageError ? (
                        <span className="ied-stage-img" style={{ width: inspectPx, height: inspectPx }} aria-hidden="true" />
                      ) : stageWait}
                      {(!shownSrc || imageError) && <StageMsg failed={imageError} onRetry={retryLoad} />}
                    </>
                  )}
                </div>
                <p className="ied-note ied-cap">Drawn large to inspect. {exportPx === size ? 'Exports' : `The ${exportFormat.mark} PNG exports`} at <span className="ied-num">{exportPx}px</span>.</p>
              </div>
            </div>

            </div>

            {/* The export size: chips for the presets and Custom (a Pro control for Free), and the
                px field once Custom holds a size. */}
            <div className="ied-sizes" ref={railRef}>
              <span className="ied-sizes-lb" aria-hidden="true">Export size, drawn at real pixels</span>
              <div className="ied-sizes-rail" role="radiogroup" aria-label="Export size" onKeyDown={steerRadios}>
                {railSizes.map(n => {
                  const on = !customShown && size === n
                  return (
                    <button
                      key={n}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      aria-label={`${n} pixels`}
                      tabIndex={on ? 0 : -1}
                      className="ied-cell-s"
                      data-s={n}
                      onClick={() => pickPreset(n)}
                    >
                      <SizeArt markup={railArt[n]} style={{ '--art': `${n}px` }} />
                      <span className="ied-sz-n">{n}{on && <svg className="ied-sz-tick" aria-hidden="true" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>}</span>
                    </button>
                  )
                })}
                <button
                  type="button"
                  role="radio"
                  aria-checked={customShown}
                  aria-label={`${customShown && customValue != null ? `Custom, ${customValue} pixels` : 'Custom'}${customTagged ? ', Pro' : ''}`}
                  tabIndex={customShown ? 0 : -1}
                  className="ied-cell-s ied-cell-s--custom"
                  data-opens-popup={customPrompts ? '' : undefined}
                  onClick={pickCustom}
                >
                  <span className="ied-size-art ied-sz-word">Custom</span>
                  <span className="ied-sz-n">
                    {customTagged && <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M7 11V8a5 5 0 0 1 10 0v3 M5 11h14v9H5z" /></svg>}
                    {customTagged ? 'Pro' : customShown ? <svg className="ied-sz-tick" aria-hidden="true" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg> : null}
                  </span>
                </button>
              </div>
              {customShown && customRowEl}
            </div>
          </div>
        )}

        {/* Phones: underlined tabs between the card and the settings, the way down to each section. */}
        {onSheet && activeIcon && (
          <div className="ied-jump" role="group" aria-label="Jump to a setting" inert={lockBase || undefined}>
            {jumps.map(j => (
              <button key={j.id} type="button" className="ied-jb" aria-label={j.aria} aria-current={(jumpCur || jumps[0]?.id) === j.id ? 'true' : undefined} onClick={() => jumpTo(j.section, j.focus, j.id)}>{j.label}{j.value ? <small>{j.value}</small> : null}</button>
            ))}
          </div>
        )}

        <div
          className="ied-scroll"
          id="ied-scroll"
          data-hide={savePickerOpen ? 'true' : undefined}
          inert={savePickerOpen || (splitOpen && onSheet) || undefined}
          onScroll={onSheet && activeIcon ? (e) => {
            if (jumpHoldRef.current) return
            const sc = e.currentTarget
            const box = sc.getBoundingClientRect()
            // At the foot of the sheet the last sections cannot reach the top: the lowest one in view is current.
            const atEnd = sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 2
            let cur = jumps[0]?.id
            for (const j of jumps) {
              const el = document.getElementById(j.section)
              const top = el ? el.getBoundingClientRect().top - box.top : Infinity
              if (top <= 48 || (atEnd && top < box.height)) cur = j.id
            }
            if (cur && cur !== jumpCur) setJumpCur(cur)
          } : undefined}
        >
          {!activeIcon ? (
            <div className="ied-paste">
              <p className="ied-note">Paste the full <code>&lt;svg&gt;…&lt;/svg&gt;</code> markup. Tune it here, then copy it or save it to a project.</p>
              <textarea
                className="ied-ta"
                value={pasteText}
                onChange={(e) => { setPasteText(e.target.value); setPasteErr(false) }}
                placeholder="<svg xmlns=&quot;http://www.w3.org/2000/svg&quot; …>…</svg>"
                aria-label="SVG markup"
                spellCheck={false}
                onKeyDown={(e) => {
                  // Escape leaves the field and keeps the pasted markup; the next Escape closes the editor.
                  if (e.key === 'Escape' && pasteText) { e.preventDefault(); e.stopPropagation(); e.currentTarget.blur(); panelRef.current?.focus?.() }
                }}
              />
              {pasteErr && <p className="ied-err" role="alert">That doesn’t look like valid SVG. Paste the full &lt;svg&gt;…&lt;/svg&gt;.</p>}
            </div>
          ) : (
            <div className="ied-secs">
              {/* The phone sheet shows the contrast note here, at the head of the inspector,
                  where the wide dialog draws it over the stage (hidden by the stylesheet). */}
              {contrastNote && (
                <div className="ied-ctrow">
                  <p>Hard to see on this background.</p>
                  {contrastNote.suggest && (
                    <button type="button" className="ied-tn" onClick={() => fixGround(contrastNote.suggest)}>
                      Show on {contrastNote.suggest === 'light' ? 'Light' : 'Dark'}
                    </button>
                  )}
                </div>
              )}
              {colourRow !== 'none' && (<div className="ied-colsec" id="ied-sec-colour">
                <div className="ied-lblrow">
                  <label className="ied-lbl" id="ied-colour-label">Colour</label>
                  {colourRow === 'original' ? (
                    <span className="ied-val">Original colours</span>
                  ) : colourRow === 'wait' ? (
                    <span className="ied-val">&nbsp;</span>
                  ) : (
                    <span className="ied-val ied-hex">{choice !== 'text' ? color.toUpperCase() : brandPaint ? String(brandPaint).toUpperCase() : '\u00a0'}</span>
                  )}
                </div>
                {colourRow !== 'original' && (colourRow !== 'wait' || ghostColour) && (
                  <>
                    {/* Four choices, exactly one selected. Default is the file's currentColor (no
                        colour written); the rest write a hex. A brand logo's first choice is Original:
                        no colour written, the art's own paint kept. */}
                    <div
                      className={colourRow === 'wait' ? `ied-chips ${ghostProps.className}` : 'ied-chips'}
                      {...(colourRow === 'wait' ? { 'aria-hidden': true, inert: true } : { role: 'radiogroup', 'aria-labelledby': 'ied-colour-label', onKeyDown: steerRadios })}
                    >
                      <button
                        type="button"
                        role="radio"
                        aria-checked={choice === 'text'}
                        tabIndex={choice === 'text' ? 0 : -1}
                        className="ied-chip"
                        onClick={() => { setColor(''); markDirty() }}
                      >
                        {brandPaint
                          ? <span className="ied-sw" style={{ background: brandPaint }} aria-hidden="true" />
                          : <span className="ied-sw ied-sw--text" aria-hidden="true" />}
                        <span>{isDuotone || brandPaint ? 'Original' : 'Default'}</span>
                      </button>
                      {[['black', 'Black', '#000000'], ['white', 'White', '#ffffff']].map(([id, label, hex]) => (
                        <button
                          key={id}
                          type="button"
                          role="radio"
                          aria-checked={choice === id}
                          tabIndex={choice === id ? 0 : -1}
                          className="ied-chip"
                          onClick={() => { setColor(hex); markDirty() }}
                        >
                          <span className="ied-sw" style={{ background: hex }} aria-hidden="true" />
                          <span>{label}</span>
                        </button>
                      ))}
                      {/* Portalled to <body>: the inspector scrolls on its own, and an inline panel hung
                          off the fourth chip would be cut off by it. */}
                      <ColorPickerPop
                        portal
                        value={color || (brandPaint?.[0] === '#' ? brandPaint : themeInk)}
                        onChange={(v) => { setColor(v); markDirty() }}
                        triggerClassName="ied-chip"
                        popClassName="ied-cpop"
                        triggerProps={{ role: 'radio', 'aria-checked': choice === 'custom', 'aria-expanded': undefined, 'aria-haspopup': undefined, 'data-opens-popup': '', tabIndex: choice === 'custom' ? 0 : -1 }}
                        triggerChildren={(
                          <>
                            <span className={`ied-sw${choice === 'custom' ? '' : ' ied-sw--empty'}`} style={choice === 'custom' ? { background: color } : undefined} aria-hidden="true" />
                            <span>Custom</span>
                          </>
                        )}
                      />
                    </div>
                    <p className={colourRow === 'wait' ? 'ied-note ied-colnote ied-wait' : 'ied-note ied-colnote'} {...(colourRow === 'wait' ? { 'aria-hidden': true } : {})}>
                      {choice === 'text' && brandPaint
                        ? 'The file keeps its own colour. Pick another to recolour it.'
                        : choice === 'text' && isDuotone
                        ? 'Two tones: the accent is the same colour at lower opacity.'
                        : choice === 'text'
                        ? <>The file uses <code>currentColor</code>, so it follows the surrounding text.</>
                        : 'The file keeps this colour wherever you use it.'}
                    </p>
                  </>
                )}
              </div>)}

              {/* The line controls are in the panel only when this icon has lines. Art without lines
                  gets one sentence instead, and a way to the pack's line style where there is one. */}
              {(isStroke || ghostLines) && (
                <div id="ied-sec-stroke" {...(isStroke ? {} : ghostProps)}>
                  {/* The `px` unit is half the fix: the control reports the width the exported
                      file actually measures, at any size. */}
                  <div className="ied-lblrow">
                    <span className="ied-lbl" id="ied-weight-label">Weight</span>
                    <span className="ied-val ied-num">{String(Number(stroke.toFixed(2)))}px</span>
                  </div>
                  <div className="ied-seg ied-wseg" id="ied-stroke" role="radiogroup" aria-labelledby="ied-weight-label" onKeyDown={steerRadios}>
                    {[...weightPresets.map(([key, name, v]) => ({ key, name, on: !weightIsCustom && weightNow === key, pick: () => { setWeightCustom(false); strokeTouched.current = true; setStroke(v); rememberStroke(v); markDirty() } })),
                      { key: 'custom', name: 'Custom', on: weightIsCustom, pick: () => setWeightCustom(true) }].map(o => (
                      <button
                        key={o.key}
                        type="button"
                        role="radio"
                        aria-checked={o.on}
                        tabIndex={o.on ? 0 : -1}
                        data-w={o.key}
                        onClick={o.pick}
                      >{o.name}</button>
                    ))}
                  </div>
                  {weightIsCustom && (
                    /* Escape in the custom weight fields leaves them for the Weight control, as the size
                       field does, and never closes the editor (a draft the field is holding cancels first). */
                    <div className="ied-wcustom" onKeyDown={(e) => {
                      if (e.key !== 'Escape' || e.defaultPrevented) return
                      e.preventDefault(); e.stopPropagation()
                      document.querySelector('#ied-stroke [aria-checked="true"]')?.focus()
                    }}>
                      <IedStroke
                        id="ied-stroke-range"
                        value={stroke}
                        reset={strokeBase}
                        onChange={(v) => { strokeTouched.current = true; setStroke(v); rememberStroke(v); markDirty() }}
                      />
                      {/* Relative: the stroke is a share of the icon and follows the Size and the PNG
                          scale. Fixed: it keeps its pixels at every Size and PNG scale. */}
                      <div className="ied-seg" role="radiogroup" aria-label="Stroke scaling" aria-describedby="ied-stroke-note" onKeyDown={steerRadios}>
                        {[['Relative', false], ['Fixed', true]].map(([name, abs]) => (
                          <button
                            key={name}
                            type="button"
                            role="radio"
                            aria-checked={absStroke === abs}
                            tabIndex={absStroke === abs ? 0 : -1}
                            onClick={() => { setAbsStroke(abs); markDirty() }}
                          >{name}</button>
                        ))}
                      </div>
                    </div>
                  )}
                  <p id="ied-stroke-note" className="ied-note">
                    {strokeCaption.prefix}<b>{strokeCaption.effect}</b>{strokeCaption.suffix}
                  </p>
                  {caps.note && <p className="ied-note">{caps.note}</p>}
                </div>
              )}
              {!isStroke && (caps.note || ghostNote) && (
                <div id="ied-sec-stroke" className="ied-sec-note" {...(caps.note ? {} : ghostProps)}>
                  <p id="ied-stroke-note" className="ied-note">{caps.note || NOTE_FILL}</p>
                </div>
              )}

              {(isStroke || ghostLines) && (
                <div id="ied-sec-line" {...(isStroke ? {} : ghostProps)}>
                  <div className="ied-lblrow">
                    <span className="ied-lbl" id="ied-line-label">Line style</span>
                  </div>
                  {/* Each tile draws the icon being edited in its own style. Pressing a Pro
                      tile previews it for a free viewer; the export block below is what holds
                      the file back. */}
                  <div className="ied-tiles" role="radiogroup" aria-labelledby="ied-line-label" onKeyDown={steerRadios}>
                    {LINE_STYLES.map((s, i) => {
                      const on = lineStyle?.id === s.id
                      return (
                        <button
                          key={s.id}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          aria-label={s.pro && !isPro ? `${s.name}, Pro` : s.name}
                          aria-describedby={`ied-line-note-${s.id}`}
                          tabIndex={on || (!lineStyle && i === 0) ? 0 : -1}
                          className="ied-tile"
                          data-style={s.id}
                          onClick={(e) => pickLineStyle(s, e.currentTarget)}
                        >
                          <LineArt markup={lineArt[s.id] || ''} />
                          <span className="nm">
                            {s.name}
                            {s.pro && !isPro && <span className="ied-tag"><svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M7 11V8a5 5 0 0 1 10 0v3 M5 11h14v9H5z" /></svg>Pro</span>}
                          </span>
                          <span className="nm nt" id={`ied-line-note-${s.id}`}>{s.note}</span>
                        </button>
                      )
                    })}
                  </div>
                  {/* The tiles pair an end with a corner. This row opens the grid that sets them
                      apart; a pair no tile draws leaves every tile unselected and names itself here. */}
                  <button
                    type="button"
                    className="ied-ec"
                    ref={endsRowRef}
                    aria-haspopup="true"
                    aria-expanded={splitOpen}
                    aria-controls="ied-line-split"
                    onClick={() => {
                      if (splitOpen) { setSplitOpen(false); return }
                      setSplitOpen(true)
                      // The grid is a popover (768+) or a bottom sheet (phones); focus goes to the chosen pair.
                      requestAnimationFrame(() => document.querySelector('#ied-line-split [role="radio"][tabindex="0"]')?.focus({ preventScroll: true }))
                    }}
                  >
                    <span className="l">Ends and corners</span>
                    {!lineStyle && <span className="t">{LINE_ENDS.find(o => o.v === cap)?.name}, {LINE_CORNERS.find(o => o.v === join)?.name.toLowerCase()}</span>}
                    <svg className="ied-ec-caret" viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" /></svg>
                  </button>
                </div>
              )}

              <div className="ied-rot" id="ied-sec-rotate">
                <div className="ied-rot-l">
                  <span className="ied-lbl" id="ied-rot-label">Rotate and flip</span>
                  <span className="ied-num ied-val" aria-hidden="true">{rotate}°</span>
                  {/* Polite and always mounted, so each press of Rotate is announced. */}
                  <span className="ied-vh" role="status">{rotate ? `Rotated ${rotate} degrees` : 'Not rotated'}</span>
                </div>
                <div className="ied-rot-b" role="group" aria-labelledby="ied-rot-label">
                  <button type="button" className="ied-ib" aria-label="Rotate left" title="Rotate left" onClick={() => { setRotate(r => (r + 270) % 360); markDirty() }}>
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.5-5.8" /><path d="M4 4v4.5h4.5" /></svg>
                  </button>
                  <button type="button" className="ied-ib" aria-label="Rotate right" title="Rotate right" onClick={() => { setRotate(r => (r + 90) % 360); markDirty() }}>
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.5-5.8" /><path d="M20 4v4.5h-4.5" /></svg>
                  </button>
                  <button type="button" className="ied-ib ied-ib--gap" aria-label="Flip horizontally" title="Flip horizontally" aria-pressed={flipH} onClick={() => { setFlipH(f => !f); markDirty() }}>
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 7l5 5-5 5z M21 7l-5 5 5 5z M12 20v2 M12 14v2 M12 8v2 M12 2v2" /></svg>
                  </button>
                  <button type="button" className="ied-ib" aria-label="Flip vertically" title="Flip vertically" aria-pressed={flipV} onClick={() => { setFlipV(f => !f); markDirty() }}>
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M17 3l-5 5-5-5z M17 21l-5-5-5 5z M4 12H2 M10 12H8 M16 12h-2 M22 12h-2" /></svg>
                  </button>
                </div>
              </div>

              {/* Other styles come after the controls, so Colour is on screen when the editor opens. */}
              {styleTiles.length > 1 && (
                <StylesSection
                  tiles={styleTiles}
                  fullName={`${activeIcon.pack}:${activeIcon.name}`}
                  packLabel={/^icon-park-/.test(activeIcon.pack) ? 'IconPark' : packName}
                  ink={ownColours ? undefined : themeInk}
                  onPick={onPick}
                />
              )}
              {Array.isArray(icon?.alts) && icon.alts.length > 0 && <AltsSection selfId={icon.id} alts={icon.alts} onPick={onPick} />}

              <div id="ied-sec-code">
                <button
                  type="button"
                  className="ied-disc"
                  aria-expanded={codeOpen}
                  aria-controls="ied-code"
                  onClick={() => setCodeOpen(o => !o)}
                >
                  <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" /></svg>
                  SVG code
                  <span className="ied-bytes ied-val"><span className="ied-num">{codeBytes.toLocaleString('en-AU')}</span> {codeBytes === 1 ? 'byte' : 'bytes'}</span>
                </button>
                {codeOpen && (
                  <div className="ied-code" id="ied-code">
                    <div className="ied-code-hd">
                      <span className="ied-val">{size} × {size}</span>
                      <button
                        type="button"
                        className="ied-tn"
                        onClick={handleCopyCode}
                        disabled={!baseSvgText}
                        aria-busy={!baseSvgText && !loadErr}
                        aria-label={copied === 'code' ? undefined : 'Copy SVG code'}
                      >{!baseSvgText ? (loadErr ? 'Unavailable' : 'Loading…') : copied === 'code' ? 'Copied!' : 'Copy'}</button>
                    </div>
                    <pre tabIndex={0} role="region" aria-label="SVG code"><code>{serializedOutput}</code></pre>
                  </div>
                )}
              </div>

              {savedInProjects.length > 0 && (
                <p className="ied-note">
                  Saved in {savedInProjects.length === 1 ? 'project' : 'projects'}: <b>{savedInProjects.join(', ')}</b>
                </p>
              )}

              {similarList.length > 0 && (
                <SimilarSection
                  key={currentId}
                  list={similarList}
                  own={!!ownColours || activeIcon.pack === 'logos'}
                  srcFor={s => buildSvgUrl(API_HOSTS[0], s.pack, s.name, { size: 24, color: ownColours ? undefined : themeInk })}
                  onPick={onPick}
                />
              )}
            </div>
          )}
        </div>

        {/* Ends and corners: a popover beside its row on 768+, a bottom sheet over a scrim on phones.
            Escape (the editor-wide handler) closes it and returns focus to the row. */}
        {activeIcon && isStroke && (
          <div
            className="ied-mxw"
            hidden={!splitOpen}
            onMouseDown={(e) => { if (onSheet && e.target === e.currentTarget) setSplitOpen(false) }}
          >
            <div
              className="ied-mx"
              id="ied-line-split"
              role={onSheet ? 'dialog' : undefined}
              aria-modal={onSheet ? 'true' : undefined}
              aria-label={onSheet ? 'Ends and corners' : undefined}
              ref={(el) => {
                // Beside the row, right-aligned, flipping above when there is no room below.
                const row = endsRowRef.current
                const root = panelRef.current
                if (!el || !row || !root || onSheet || !splitOpen) return
                const box = root.getBoundingClientRect()
                const r = row.getBoundingClientRect()
                const w = el.offsetWidth
                el.style.left = `${Math.min(Math.max(r.right - box.left - w, 12), box.width - w - 12)}px`
                const h = el.offsetHeight
                let top = r.bottom - box.top + 8
                if (top + h > box.height - 8) top = Math.max(8, r.top - box.top - 8 - h)
                el.style.top = `${top}px`
              }}
            >
              {onSheet ? <h3 className="ied-mx-t">Ends and corners</h3> : <p className="ied-mx-h" id="ied-mx-label">Ends across, corners down</p>}
              <div className="ied-mx-grid" role="radiogroup" aria-label={onSheet ? 'Ends across, corners down' : undefined} aria-labelledby={onSheet ? undefined : 'ied-mx-label'} onKeyDown={steerRadios}>
                <span />
                {LINE_ENDS.map(o => <span key={o.v} className="ied-mx-col" aria-hidden="true">{o.name}</span>)}
                {LINE_CORNERS.map(c => (
                  <Fragment key={c.v}>
                    <span className="ied-mx-row" aria-hidden="true">{c.name}</span>
                    {LINE_ENDS.map(o => {
                      const on = cap === o.v && join === c.v
                      const pairPro = !isPro && isProLineStyle(o.v, c.v)
                      const named = lineStyleOf(o.v, c.v)
                      return (
                        <button
                          key={o.v}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          aria-label={`${o.name} ends, ${c.name.toLowerCase()} corners${pairPro ? ', Pro' : ''}`}
                          tabIndex={on || (!lineStyle && o.v === 'round' && c.v === 'round') ? 0 : -1}
                          className="ied-mx-cell"
                          data-pair={`${o.v}|${c.v}`}
                          data-opens-popup={pairPro ? '' : undefined}
                          onClick={(e) => pickEndsCorners(e.currentTarget, o.v, c.v)}
                        >
                          <LineArt markup={pairArt[`${o.v}|${c.v}`] || ''} />
                          {named && <small>{named.name}</small>}
                          {pairPro && <svg className="lkc" aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M7 11V8a5 5 0 0 1 10 0v3 M5 11h14v9H5z" /></svg>}
                        </button>
                      )
                    })}
                  </Fragment>
                ))}
              </div>
              {!isPro && <p className="ied-note">Round with round is free. Pro opens every other mix.</p>}
              {onSheet && <button type="button" className="ied-pri ied-mx-done" onClick={() => { setSplitOpen(false); endsRowRef.current?.focus() }}><span>Done</span></button>}
            </div>
          </div>
        )}

        {activeIcon && savePickerOpen && (
          <div className="ied-spn" id="ied-spn" role="group" aria-labelledby="ied-spt">
            <div className="ied-spn-hd">
              <button type="button" className="ied-x" id="ied-spb" aria-label="Back to the editor" onClick={closeSavePicker}>
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
              </button>
              <p id="ied-spt">Save to a project</p>
            </div>
            <p className="ied-note">
              {Number.isFinite(saveLimit)
                ? <>Pick where this icon lives. {saveLimit} icons in each project, free. <button type="button" className="ig-custom-hint-link" onClick={() => openInNewTab('/plans')}>See what Pro adds</button></>
                : 'Pick where this icon lives.'}
            </p>
            {projects.map((p) => {
              const used = projectCounts[p.id] || 0
              const full = !isPro && used >= saveLimit
              return (
                <button
                  key={p.id}
                  type="button"
                  className="ied-pj"
                  aria-haspopup={full ? 'dialog' : undefined}
                  title={full ? `This project is at the free limit of ${saveLimit} icons.` : undefined}
                  onClick={() => { if (full) { setSavePickerOpen(false); showProGate('saves', { used, limit: saveLimit }) } else handleSaveToProject(p.id) }}
                >
                  <span>{p.name}</span>
                  <span className="tg">
                    {full && 'Full '}
                    {Number.isFinite(saveLimit) ? `${used} of ${saveLimit} icons` : `${used} icons`}
                  </span>
                </button>
              )
            })}
            {/* New-project path: naming is required, so the create button stays disabled until a
                name is typed. A 4th free project routes to the upgrade gate instead (handleNewProject). */}
            {newProjOpen ? (
              <div className="ied-newp">
                <label className="ied-small-label" htmlFor="ied-newp-name">Project name (required)</label>
                <div className="ied-newp-row">
                  <input
                    id="ied-newp-name"
                    className="ied-in"
                    type="text"
                    value={newProjName}
                    onChange={(e) => setNewProjName(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') handleCreateAndSave() }}
                    maxLength={60}
                    autoFocus
                  />
                  <button type="button" className="ied-tn" disabled={!newProjName.trim()} onClick={handleCreateAndSave}>
                    Create &amp; save
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" className="ied-pj ied-newp" onClick={handleNewProject}>
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
                <span>New project</span>
                {!isPro && Number.isFinite(projectLimit) && (
                  <span className="tg">{projects.length} of {projectLimit} projects</span>
                )}
              </button>
            )}
            {!newProjOpen && projects.length === 0 && <p className="ied-note">Your projects will show here.</p>}
            <div className="ied-spa">
              {!isPro && <Link className="ied-tn" to="/plans" target="_blank" rel="noopener">See Pro</Link>}
              <button type="button" className="ied-tn" onClick={closeSavePicker}>Cancel</button>
            </div>
          </div>
        )}

        <div className="ied-ft" data-hide={savePickerOpen && activeIcon ? 'true' : undefined} inert={savePickerOpen && activeIcon ? true : undefined}>
          {!activeIcon ? (
            <div className="ied-foot-add">
              <button type="button" className="ied-ghost" onClick={onClose}>Cancel</button>
              <button type="button" className="ied-pri ied-pr" onClick={applyPaste}><span>Add to stage</span></button>
            </div>
          ) : (
            <>
              {savedState === 'saved' && (
                <p className="ied-fe-sv"><FooterGlyph name="check" />{saveLabel.full}</p>
              )}
              {showAnimatedDownload && (
                <button
                  type="button"
                  className="ied-tn ied-anim"
                  style={{ flex: '1 1 100%', width: '100%', marginBottom: 8 }}
                  onClick={handleAnimatedDownload}
                  aria-disabled={animDl === 'building' || undefined}
                  aria-busy={animDl === 'building' || undefined}
                >
                  <FooterGlyph name="download" />
                  <span>{animDl === 'done' ? 'Downloaded' : animDl === 'failed' ? 'Couldn’t download. Try again' : <>{ANIMATED_DOWNLOAD.label}<AccountHint /></>}</span>
                </button>
              )}
              {showAnimatedDownload && (
                <span className="sr-only" role="status">
                  {animDl === 'done' ? `Downloaded ${animatedDownloadFileName(activeIcon?.name)}` : animDl === 'failed' ? 'Couldn’t make the animated file. Try again.' : ''}
                </span>
              )}
              <div className="ied-foot-row" data-sv={savedState === 'saved' ? 'true' : undefined}>
                <SplitDownload
                  format={dlFormat}
                  size={size}
                  disabled={!baseSvgText}
                  loading={!baseSvgText && !loadErr}
                  isPro={isPro}
                  signedOut={!user && !authLoading}
                  folded={footFolded}
                  onPick={pickDownloadFormat}
                  onDownload={handleDownload}
                />
                <button
                  type="button"
                  id="ied-save"
                  className={`ied-tn ied-sv${savedState === 'saved' ? ' saved' : ''}`}
                  onClick={handleSave}
                  disabled={!baseSvgText}
                  aria-busy={!baseSvgText && !loadErr}
                  aria-expanded={savePickerOpen}
                  aria-controls="ied-spn"
                  aria-label={saveLabel.full}
                  title={saveLabel.full}
                >
                  <FooterGlyph name={saveLabel.glyph} />
                  {saveLabel.short ? (
                    <span className="nm"><span className="nm-l">{saveLabel.full}</span><span className="nm-s" aria-hidden="true">{saveLabel.short}</span></span>
                  ) : (
                    <span className="nm">{saveLabel.full}</span>
                  )}
                  {saveLabel.hv && <span className="hv">{saveLabel.hv}</span>}
                </button>
              </div>

              <div className="ied-foot-pill">
                <button
                  ref={primaryRef}
                  type="button"
                  className="ied-pri ied-pr"
                  onClick={handleCopySvg}
                  disabled={!baseSvgText}
                  aria-busy={!baseSvgText && !loadErr}
                  aria-label={copied === 'svg' ? undefined : 'Copy SVG'}
                >
                  <span>{copied === 'svg' ? 'Copied!' : 'Copy SVG'}</span>
                  <span className={`ied-pchip${copied === 'svg' ? ' is-copied' : ''}`} aria-hidden="true">
                    <svg className={`ied-g${copied === 'svg' ? '' : ' on'}`} viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><rect x="8.5" y="8.5" width="11" height="11" rx="2.5" /><path d="M15.5 8.5V7A2.5 2.5 0 0 0 13 4.5H7A2.5 2.5 0 0 0 4.5 7v6A2.5 2.5 0 0 0 7 15.5h1.5" /></svg>
                    <svg className={`ied-g${copied === 'svg' ? ' on' : ''}`} viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
                  </span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

// ── Collection cache ──────────────────────────────────────────────────────────
// Parsed catalogues survive remounts in memory and reloads in localStorage.
// Each caller applies its own style filter to the unfiltered names.
const COLLECTION_CACHE = new Map()
// Does this pack's loaded catalogue list this name? Used by the end-band tease, whose built-in drawings keep
// names a pack may since have renamed. A pack not loaded yet lists nothing, so nothing is drawn for it.
const packListsName = (prefix, name) => !!COLLECTION_CACHE.get(prefix)?.names?.includes(name)

// Browse functions take false (plain), true (Try again) or 'chip' (a pack or group chip click).
// Only 'chip' carries the retry floor; Try again requests at once.
const retryOptions = (retry) => ({ manualRetry: !!retry, chipRetry: retry === 'chip' })

// /collection is the one endpoint the API rate-limits hard (about six requests in a
// few seconds is refused for an hour, every prefix at once), so at most two are in
// flight and the default "All packs" listing never uses it: see src/data/iconHeads.js.
const collectionGate = createLimiter(2)
// info=1 includes registry attribution in the same catalogue request.
// The answer comes from the same-origin snapshot first (public/iconify/collections/,
// recorded by scripts/snapshot-icon-collections.mjs), so a first visit with an
// empty cache asks Iconify for no pack lists. A pack with no snapshot falls
// through to the live request, with iconifyFetch's cache and back-off.
// When the request fails and nothing is stored, the committed head of the pack
// stands in (marked `sample`, never cached) so the pack still shows live glyphs.
const getPublicCollectionNames = createCollectionLoader({
  cache: COLLECTION_CACHE,
  fetchEntry: async (pack, { refused } = {}) => {
    let d = await fetchCollectionSnapshot(pack)
    if (!d) {
      d = await collectionGate(async () => {
        const stop = refused?.()
        if (stop) throw stop
        const r = await fetchWithFallback(`/collection?prefix=${pack}&info=1`, 6000)
        return r.json()
      })
    }
    return { names: collectionToNames(d), title: d.title || pack, credit: iconifyCredit(d) }
  },
  lastResort: async (pack) => {
    const head = await loadPackHead(pack)
    return { names: head.names, title: head.title, credit: null, sample: true }
  },
})
// The animated sets' listing comes from the server's Pro check, and is kept in
// memory only: a Pro-only catalogue is never written to localStorage, where the
// next account on this browser could read it.
const getAnimatedCollectionNames = createCollectionLoader({
  cache: COLLECTION_CACHE,
  storage: () => null,
  // A session or plan problem is the viewer's to fix, and an answer dropped as
  // stale is not a failure of the service: neither starts the retry cooldown.
  cooldownExempt: (error) => isPackScopedFailure(classifyAnimatedFailure(error)),
  fetchEntry: async (pack) => {
    const d = await animatedIcons.collection(pack)
    // An answer that lands after the viewer left Pro is dropped, not cached.
    if (!animatedTierIsPaid()) throw staleAnimatedAnswer()
    return { names: collectionToNames(d), title: d.title || pack, credit: iconifyCredit(d) }
  },
})
const getCollectionNames = (pack, options) => (
  isAnimatedPack(pack) ? getAnimatedCollectionNames(pack, options) : getPublicCollectionNames(pack, options)
)
// failed(pack) asks the loader that owns the pack whether its last request failed.
getCollectionNames.failed = (pack) => (
  isAnimatedPack(pack) ? getAnimatedCollectionNames : getPublicCollectionNames
).failed(pack)

// The names the default "All packs" listing starts from for one pack. Regular weight
// (the default) never asks /collection: the catalogue this session already holds if
// there is one, else the pack's committed head, which is what keeps a visit from
// spending the API's /collection allowance on twenty-five packs at once. Another
// weight needs names the head leaves out, and only the packs that draw it, so only
// those are requested. `degraded` marks names standing in for a refresh that failed.
function defaultPackNames(pack, weight, manualRetry) {
  if (weight === 'regular') {
    const live = COLLECTION_CACHE.get(pack)
    if (live) return Promise.resolve({ names: live.names })
    return loadPackHead(pack).then(({ names }) => ({ names }))
  }
  if (!WEIGHT_RULES[weight]?.[pack]) return Promise.resolve({ names: [] })
  return getCollectionNames(pack, { ...retryOptions(manualRetry), allowSample: false })
    .then(({ names }) => ({ names, degraded: getCollectionNames.failed(pack) }))
}

/** Forget everything fetched for the animated sets (the viewer is no longer Pro). */
const forgetAnimatedSets = () => purgeAnimatedCaches({
  byPack: [COLLECTION_CACHE, GLYPH_ASKED, GLYPH_RETRY_AFTER],
  keyed: [GLYPH_BODY, GLYPH_BOX, GLYPH_URI, GLYPH_FAILS, GLYPH_MISSING, svgTextCache, svgTextReady, glyphCache],
})

/** The licence the registry answered for this pack, or null if it never has. */
const liveCredit = (pack) => COLLECTION_CACHE.get(pack)?.credit || null

const PAGE_SIZE = 120
// Cells mounted per frame when a page is revealed (PAGE_SIZE / 3).
const REVEAL_CHUNK = 40

const SOFT_NOTICE_COPY = {
  partial: 'Some icon sets couldn’t load.',
  stale: 'Couldn’t refresh this set. Showing the copy saved on this device.',
  sample: 'Couldn’t load the whole set. Showing its first icons.',
}

function firstPageReady(count, settled, total, pageSize, timedOut = false) {
  return (timedOut && count > 0) || count >= pageSize || settled >= total
}

/* ── THE PACK MENU, AS DATA ──────────────────────────────────────────────────

   It was twenty-four hand-written <option> elements. Tiering it that way would
   have meant writing the lock marker onto each one by hand — twenty-four places
   to forget one, and nothing to stop a new pack being added to the menu without
   a marker. As a list the marker is applied in ONE expression, driven by the
   table, so a pack's menu entry and its gate can never disagree.

   The second job: the locked panel has to NAME the pack the visitor picked, and
   these are the only human names the product has for them. `iconPackTiers.js`
   deliberately holds no labels — it is about entitlement, not vocabulary.

   Order and pack labels are what the hand-written menu rendered. The interface
   packs are ONE group, "Interface", stroke packs first and the fill-only ones
   after. Headings carry no style word ("line", "filled", "coloured"): the
   Weight and Coloured chips own those words, and a heading repeating one beside
   a pack that cannot do it (Material under "filled" with Fill struck through,
   Simple Icons under "coloured") contradicts the chip. `vscode-icons` and `token-branded` are in ICON_GROUPS but were never offered
   here as individual packs; they reach the grid through the Coloured chip, and
   that is unchanged. */
const PACK_MENU = [
  {
    label: 'Interface',
    packs: [['lucide', 'Lucide'], ['tabler', 'Tabler'], ['iconoir', 'Iconoir'], ['heroicons', 'Heroicons'], ['ph', 'Phosphor'], ['mdi', 'Material Design'], ['material-symbols', 'Material Symbols'], ['solar', 'Solar'], ['fa6-solid', 'Font Awesome'], ['bxs', 'BoxIcons'], ['mingcute', 'MingCute'], ['carbon', 'Carbon'], ['fluent', 'Fluent UI'], ['pixelarticons', 'Pixelarticons'], ['radix-icons', 'Radix Icons'], ['bi', 'Bootstrap Icons'], ['iconamoon', 'IconaMoon'], ['icon-park-outline', 'IconPark Outline'], ['icon-park-solid', 'IconPark Solid'], ['icon-park-twotone', 'IconPark Two-tone'], ['stash', 'Stash Icons'], ['glyphs', 'Glyphs'], ['lets-icons', 'Lets Icons'], ['mynaui', 'Myna UI Icons'], ['majesticons', 'Majesticons'], ['mage', 'Mage Icons'], ['akar-icons', 'Akar Icons'], ['gravity-ui', 'Gravity UI'], ['ant-design', 'Ant Design'], ['tdesign', 'TDesign'], ['ion', 'Ionicons'], ['hugeicons', 'Hugeicons']],
  },
  {
    label: 'Brand logos',
    packs: [['logodev', 'Real brand logos (Logo.dev)'], ['simple-icons', 'Simple Icons'], ['logos', 'Logos (colour)'], ['devicon', 'Devicon'], ['skill-icons', 'Skill Icons']],
  },
  {
    label: 'Flags',
    packs: [['circle-flags', 'Circle Flags'], ['flag', 'Flag Icons'], ['flagpack', 'Flagpack'], ['cif', 'Currency Flags']],
  },
  {
    label: 'Flat & emoji',
    packs: [['flat-color-icons', 'Flat Color Icons'], ['twemoji', 'Twemoji'], ['noto', 'Noto Emoji'], ['fluent-emoji', 'Fluent Emoji'], ['openmoji', 'OpenMoji']],
  },
  {
    label: 'Animated',
    packs: [['line-md', 'Line MD (animated)'], ['svg-spinners', 'SVG Spinners (animated)'], ['meteocons', 'Meteocons (animated)']],
  },
]
const PACK_LABELS = Object.fromEntries(PACK_MENU.flatMap(g => g.packs))
const GRID_ONLY_PACK_LABELS = { 'vscode-icons': 'VSCode Icons', 'token-branded': 'Web3 Icons' }
const gridPackLabel = (p) => GRID_ONLY_PACK_LABELS[p] || PACK_LABELS[p] || ''
const packLabel = (p) => PACK_LABELS[p] || p
// The pack an icon is sorted under for the "Pack" sort: the label the grid's pack headings use ('' for a custom icon, sorted last).
const iconPackSortKey = (icon) => {
  const p = packOf(icon)
  return p ? (icon.logo ? 'Logo.dev' : gridPackLabel(p)) : ''
}

// The Corners facet. A judgement call per pack (how its strokes and joins end), not data the icon service sends, so a
// pack in neither list is left out while Corners is set. It filters the list the page already holds.
const CORNER_PACKS = {
  rounded: ['lucide', 'tabler', 'iconoir', 'heroicons', 'ph', 'solar', 'mingcute', 'mynaui', 'iconamoon', 'hugeicons', 'mage', 'akar-icons', 'stash', 'lets-icons', 'fluent'],
  sharp: ['carbon', 'pixelarticons', 'radix-icons', 'gravity-ui', 'bi', 'majesticons', 'tdesign', 'ant-design'],
}
const CORNER_OPTIONS = [{ value: 'any', label: 'Any corners' }, { value: 'rounded', label: 'Rounded' }, { value: 'sharp', label: 'Sharp' }]
const STYLE_WEIGHTS = [{ value: 'fill', label: 'Filled' }, { value: 'bold', label: 'Bold' }, { value: 'duo', label: 'Duotone' }]
// The weight an icon name draws in, read from the same rules the weight filter uses ('regular' when none match).
const weightOfIcon = (pack, name) => ['bold', 'fill', 'duo'].find((w) => WEIGHT_RULES[w][pack]?.(name)) || 'regular'
// Match my style needs this many recent copies or edits before it has anything to go on.
const MATCH_MIN_USES = 3

/* ── THE CREDIT FOR THE GRID ─────────────────────────────────────────────────

   WHERE IT RENDERS. This page reports the packs on screen (creditRows, below the
   grid's state) to the footer through `onCredits`, and the footer draws the
   notice (components/library/IconCredits.jsx). A pack with no row in
   iconPackCredits.js is one a Pro search reached outside the twenty-five this
   product curates; creditRows credits it by its prefix, linked to the Iconify
   set page, which states that set's licence. Firing a /collection for it would
   be more precise and would also put an unbounded number of extra requests
   behind a keystroke, on the one surface in this app with a measured history of
   being rate-limited.

   WHAT THIS REPLACES. The whole product used to carry one
   attribution string: the `<p className="ig-attrib">` further down, rendered
   only when `pack === 'logodev'`. Every other set on this screen was uncredited,
   and the one credit that existed vanished the moment the visitor changed packs.

   THAT IS NOT A STYLE POINT. `solar` and `fa6-solid` are CC-BY-4.0 and both sit
   on the FREE tier, so a signed-out visitor is shown Attribution-licensed work
   on first paint; `twemoji` (CC-BY-4.0) and `openmoji` (CC-BY-SA-4.0) are the
   same obligation on Pro. Attribution is a condition of those grants. logo.dev's
   free tier separately requires its link wherever its logos appear — which is
   why this line names the packs ON SCREEN rather than a fixed list, and why it
   renders in every state of the surface including the gated one, the empty one
   and the offline one. A credit with a condition on it is not a credit.

   WHY IT NAMES WHAT IS IN VIEW RATHER THAN ALL 25. Crediting a set whose icons
   are not on the screen is noise, and noise is what teaches people to stop
   reading the line that also carries the four that matter. /credits carries the
   full list, permanently, and this line links to it. */

/* The fallback grid names its packs by LABEL rather than by prefix:
   renderLocal() sets `pack: PACKS[i.p]`, and window.PACKS maps 'L' to 'Lucide'.
   Those 120 built-in icons are still Lucide, Tabler, Iconoir, Heroicons and
   Simple Icons and still owe their notices, so a label is resolved back to its
   prefix instead of five packs going uncredited on the one screen that is
   already apologising for something. */
const PREFIX_BY_LABEL = Object.fromEntries(
  Object.entries(PACK_LABELS).map(([prefix, label]) => [label, prefix]),
)
const toPrefix = (p) => (ICON_PACK_CREDITS[p] ? p : PREFIX_BY_LABEL[p] || p)

/** Every pack represented in the given lists, in first-appearance order. */
function packsOnScreen(...lists) {
  const seen = new Set()
  const out = []
  for (const list of lists) {
    for (const icon of list || []) {
      if (!icon?.pack) continue
      const prefix = toPrefix(icon.pack)
      if (seen.has(prefix)) continue
      seen.add(prefix)
      out.push(prefix)
    }
  }
  return out
}

// The word a locked control carries. 'Pro' and 'Log in' are both already this
// app's own labels — 'Pro' is the tag LockedTease prints on every locked row,
// 'Log in' is what the nav trigger says — so nothing new is being coined here.
// A pack the viewer CAN see carries no marker at all: a badge on everything is
// a badge that says nothing.
const lockMark = (prefix, tier) => (canSeePack(prefix, tier) ? '' : tierOf(prefix) === 'paid' ? 'Pro' : 'Log in')

/* ── THE WALL ────────────────────────────────────────────────────────────────

   The same band the Palette and Prompt libraries put at the end of their free
   rows (`.lockt-cta`, global.css), rendered here rather than through
   components/library/LockedTease because that component hard-wires its button
   to openProModal — and half of this surface's walls ask for a free ACCOUNT,
   not a purchase. The class names are shared so the three libraries look like
   one product.

   References, and what each decided:

   The capped grid is real rows first, then one line and one button. Every icon
     inside the cap is real and fully working, so the signed-out grid holds 60
     usable icons rather than 60 teasers, and the band sits after them rather
     than over them. The only blur is on the extra rows IconEndBand draws past
     the cap (see IconEndTease): those are decoration, not results.

   A common pattern puts the plan word on the FILTER as well as on the card —
     a left-hand category list carries a "Business" badge next to the category
     itself. That is `lockMark` above: the pack menu and the group chips say which tier a set
     needs BEFORE it is chosen, so nothing is a dead end you discover by
     clicking.

   Some sites cap the signed-out grid, with a counter-example: the real grid
     sits behind a "Log in to see more" dialog raised the moment you scroll.
     This wall raises
     nothing on its own — the account dialog opens when the button is PRESSED,
     never on arrival or on scroll.

   There is no persistent plan banner. A signed-in free viewer sees markers on
     the controls, and the upgrade band only at the true end of their results
     (a search, a pack or a group), never as a standing strip or during an
     endless scroll. See endBandKind in utils/iconEndBand.js.

   NOT A FAILED LOAD, and not the refused state either. `.ig-notice` — "Couldn't
   reach the icon service" — is a plain row with a Try again button and means
   the network said no. This is the gallery closing block (GalleryEndGate) naming the plan
   and means the product said no. The two never render together: a gated scope
   never asks for anything, so there is nothing for the service to refuse. */
// The wall's words for a SIGNED-OUT visitor on a Pro scope. Logging in is the way in, but it does
// not open a Pro set, so the copy says so before the button does. Kept here rather than in
// data/iconPackTiers.js, which the entry chunk imports and which sits at the bulk-data budget.
// "pack" stays out of the wall's words: the pack menu beside it already owns that word.
const GATE_COPY_PRO_ANON = {
  heading: (label) => `${label} comes with Pro`,
  body: 'Log in to get started. Pro opens brand logos, flags, emoji files and the coloured sets.',
  action: 'Log in',
  secondary: 'See what Pro adds',
}

// What the wall says under its heading, per kind of scope. The shared copy names brand marks and flags
// whatever was picked, which is wrong on Animated; this names what the chosen scope holds.
const GATE_BODY = {
  coloured: 'Pro unlocks coloured brand marks, flags and flat icons.',
  animated: 'Pro unlocks the animated sets: Line MD, Spinners and Meteocons.',
}
function gateBodyFor({ need, kind, anon, fallback }) {
  if (need === 'free') return 'It’s free, and you keep your place.'
  const line = GATE_BODY[kind]
  if (!line) return fallback
  return anon ? `Log in to get started. ${line}` : line
}

// Which sample the wall draws: the locked scope's own look, never a fetched icon.
function gateSampleKind({ category, group, pack }) {
  if (category === 'animated' || group === 'animated' || isAnimatedPack(pack)) return 'animated'
  if (category === 'coloured' || group === 'brands' || group === 'flags' || group === 'flat' || COLORED_PACKS.has(pack)) return 'coloured'
  return 'plain'
}

// Eight small original drawings per kind, 24 viewBox. Static and bundled: choosing a locked scope still
// makes no request. Coloured ones are flat fills (data-fill), animated ones are frozen frames of the
// loops the set draws, plain ones are line icons.
const GATE_SAMPLE_SETS = {
  coloured: [
    <svg key="a" viewBox="0 0 24 24"><circle data-fill cx="12" cy="12" r="9" /></svg>,
    <svg key="b" viewBox="0 0 24 24"><rect data-fill x="3" y="6" width="5.5" height="12" /><rect x="9.5" y="6" width="5" height="12" fill="none" /><rect data-fill x="15.5" y="6" width="5.5" height="12" opacity=".55" /></svg>,
    <svg key="c" viewBox="0 0 24 24"><path data-fill d="M12 2.5l8 4.5v10l-8 4.5-8-4.5V7z" /></svg>,
    <svg key="d" viewBox="0 0 24 24"><path data-fill d="M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2.5h8.5A1.5 1.5 0 0 1 21 9v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18z" /></svg>,
    <svg key="e" viewBox="0 0 24 24"><rect data-fill x="3.5" y="5" width="17" height="15.5" rx="2.5" /><rect x="3.5" y="9" width="17" height="1.6" fill="var(--bg-0)" stroke="none" /></svg>,
    <svg key="f" viewBox="0 0 24 24"><circle data-fill cx="12" cy="12" r="9.5" /><path d="M10 8.2v7.6l6-3.8z" fill="var(--bg-0)" stroke="none" /></svg>,
    <svg key="g" viewBox="0 0 24 24"><path data-fill d="M4 5h16a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 20 17h-8l-5 4v-4H4a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 4 5z" /></svg>,
    <svg key="h" viewBox="0 0 24 24"><path data-fill d="M12 20.5l-1.4-1.3C5.9 15 3 12.4 3 9.1 3 6.5 5 4.5 7.5 4.5c1.7 0 3.3.8 4.5 2.3 1.2-1.5 2.8-2.3 4.5-2.3C19 4.5 21 6.5 21 9.1c0 3.3-2.9 5.9-7.6 10.1z" /></svg>,
  ],
  animated: [
    <svg key="a" viewBox="0 0 24 24"><path d="M12 3a9 9 0 1 0 9 9" /></svg>,
    <svg key="b" viewBox="0 0 24 24"><circle data-fill cx="5" cy="12" r="2" /><circle data-fill cx="12" cy="12" r="2" opacity=".6" /><circle data-fill cx="19" cy="12" r="2" opacity=".3" /></svg>,
    <svg key="c" viewBox="0 0 24 24"><path d="M6 20v-6M12 20V6M18 20v-10" /></svg>,
    <svg key="d" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M7.8 12.4l3 3 5.4-6" /></svg>,
    <svg key="e" viewBox="0 0 24 24"><circle cx="12" cy="12" r="2.5" /><circle cx="12" cy="12" r="6" opacity=".6" /><circle cx="12" cy="12" r="9.5" opacity=".3" /></svg>,
    <svg key="f" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4" /><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" /></svg>,
    <svg key="g" viewBox="0 0 24 24"><path d="M7 18.5h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7.1 9.6 4.5 4.5 0 0 0 7 18.5z" /></svg>,
    <svg key="h" viewBox="0 0 24 24"><path d="M6.5 3.5h11M6.5 20.5h11M8 3.5c0 4 3 5 4 8.5-1 3.5-4 4.5-4 8.5M16 3.5c0 4-3 5-4 8.5 1 3.5 4 4.5 4 8.5" /></svg>,
  ],
  plain: [
    <svg key="a" viewBox="0 0 24 24"><path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" /></svg>,
    <svg key="b" viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M20 20l-4.9-4.9" /></svg>,
    <svg key="c" viewBox="0 0 24 24"><path d="M12 20.5l-1.4-1.3C5.9 15 3 12.4 3 9.1 3 6.5 5 4.5 7.5 4.5c1.7 0 3.3.8 4.5 2.3 1.2-1.5 2.8-2.3 4.5-2.3C19 4.5 21 6.5 21 9.1c0 3.3-2.9 5.9-7.6 10.1z" /></svg>,
    <svg key="d" viewBox="0 0 24 24"><path d="M12 3.5l2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-2.9-5.3 2.9 1.1-6L3.4 9.8l6-.8z" /></svg>,
    <svg key="e" viewBox="0 0 24 24"><path d="M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2.5h8.5A1.5 1.5 0 0 1 21 9v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18z" /></svg>,
    <svg key="f" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4" /><path d="M4 20.5c.8-4 4-6 8-6s7.2 2 8 6" /></svg>,
    <svg key="g" viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 9.5h17M8 3v4M16 3v4" /></svg>,
    <svg key="h" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>,
  ],
}

// The locked scope's look, blurred, with the lock and a plain label sharp over it. 24 cells drawn from the
// eight, stepped by 5 so neighbours differ. Decorative: it rides the gate's aria-hidden fade, the heading
// and the button carry the meaning. The blur is a still filter, so reduced motion has nothing to switch off.
function IconGateSample({ kind }) {
  const set = GATE_SAMPLE_SETS[kind] || GATE_SAMPLE_SETS.plain
  return (
    <div className="ig-gate-sample">
      <div className="ig-gate-sample-grid">
        {Array.from({ length: 24 }, (_, i) => (
          <span className="ig-gate-sample-cell" key={i}>{set[(i * 5) % set.length]}</span>
        ))}
      </div>
    </div>
  )
}

// A pack or group this viewer cannot open: the same closing block as the end of
// the grid, over a blurred bundled sample of what is locked. Nothing of the locked
// scope is fetched; the sample is drawn from this file.
function IconGateWall({ heading, body, action, onAction, kind, secondary, onSecondary, sampleKind }) {
  return (
    <GalleryEndGate
      kind={kind}
      id="ig-gate-h"
      className={`ig-gate ig-gate--${kind}`}
      heading={heading}
      body={body}
      live="copy"
      primary={{ label: action, onClick: onAction }}
      secondary={secondary ? { label: secondary, to: '/plans', onClick: onSecondary } : undefined}
      fade={<IconGateSample kind={sampleKind} />}
    />
  )
}

/* ── THE END OF THE GRID ─────────────────────────────────────────────────────
   The closing block at the bottom of the results is the shared GalleryEndGate
   (components/library): one display sentence, one dim line, one filled pill
   and, where a second way on is true, a text link. This function only maps the
   icon library's states onto it.

   `kind` is 'anon' or 'free' (see endBandKind), or 'search' for the band a
   search raises for matches above the viewer's tier (see searchTeaseBand); that
   one speaks as a status, since it can stand in for the empty message. `to`
   makes the primary control a link to /plans; without it the primary control is
   a button that calls `onAction`. `tease` is the faded rows above the copy: the
   signed-out band fills it with IconEndTease while browsing; a search and the
   free band leave it empty. A blurred row for free viewers is passed here, as long as it
   holds no markup of a pack that viewer may not load (see
   src/utils/lockedPreview.js). */
function IconEndBand({ kind, heading, body, names, action, onAction, to, secondary, onSecondary, tease }) {
  return (
    <GalleryEndGate
      kind={kind}
      id="ig-end-h"
      heading={heading}
      body={body}
      detail={names}
      live={kind === 'search' ? 'copy' : kind === 'anon' ? 'body' : undefined}
      primary={{ label: action, to, onClick: onAction }}
      secondary={secondary ? { label: secondary, onClick: onSecondary } : undefined}
      fade={tease || undefined}
    />
  )
}

/* Two rows of blurred icons that continue the grid past the cap. They use a
   grid of their own (the live grid's column count, passed in) rather than the
   `.ig` class, so anything that looks up the results grid still finds exactly
   one. The glyphs are
   path strings already compiled into the bundle and belong to packs a signed-out
   viewer may browse (see pickTeaseIcons), so this makes no request and holds
   nothing gated. The cells carry no name, no pack and no title, are not
   focusable, take no pointer events and are hidden from assistive tech: the
   band below says the same thing in words and holds the one way in. */
function IconEndTease({ cells, cols, cellH }) {
  return (
    <div className="ig-end-tease" aria-hidden="true"
      style={{ '--ig-end-cols': cols, ...(cellH ? { '--ig-end-cell-h': `${cellH}px` } : null) }}>
      {cells.map((cell, i) => {
        const { row } = teaseCellPlace(i, cols)
        return (
          <span key={cell.key} className="ig-end-cell" data-row={row}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"
              strokeLinecap="round" strokeLinejoin="round" focusable="false">
              <path d={cell.d} />
            </svg>
          </span>
        )
      })}
    </div>
  )
}

// The markup a tile copies or saves, without opening the editor: a saved icon's own file, a pack icon's
// artwork, or the built-in set's path wrapped in a standalone SVG. Rejects when the artwork cannot be had.
async function tileSvgText(icon) {
  if (icon.custom && icon.svg) return icon.svg
  if (icon.cdn) return fetchSvgText(icon.pack, icon.name)
  if (icon.d) {
    const paint = icon.filled ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"'
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" ${paint}><path d="${icon.d}"/></svg>`
  }
  throw new Error('No artwork for this icon')
}

// The right-click menu of a library tile. `items` are { id, label, run }; `at` is the viewport point it
// opens at, moved back inside the viewport once measured. Up and Down move, Enter runs, Escape closes
// and hands focus back to the tile, and a press outside closes it.
function TileMenu({ items, at, onClose }) {
  const ref = useRef(null)
  const [pos, setPos] = useState({ left: at.x, top: at.y })
  const [active, setActive] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const m = 8
    const { width, height } = el.getBoundingClientRect()
    setPos({
      left: Math.max(m, Math.min(Number.isFinite(at.x) ? at.x : m, window.innerWidth - width - m)),
      top: Math.max(m, Math.min(Number.isFinite(at.y) ? at.y : m, window.innerHeight - height - m)),
    })
  }, [at.x, at.y])
  useEffect(() => { ref.current?.querySelectorAll('[role="menuitem"]')[active]?.focus() }, [active])
  useEffect(() => {
    const away = (e) => { if (!ref.current?.contains(e.target)) onClose(false) }
    const leave = () => onClose(false)
    document.addEventListener('pointerdown', away, true)
    window.addEventListener('resize', leave)
    window.addEventListener('scroll', leave, true)
    return () => {
      document.removeEventListener('pointerdown', away, true)
      window.removeEventListener('resize', leave)
      window.removeEventListener('scroll', leave, true)
    }
  }, [onClose])
  const onKeyDown = (e) => {
    const n = items.length
    if (e.key === 'ArrowDown') setActive((active + 1) % n)
    else if (e.key === 'ArrowUp') setActive((active - 1 + n) % n)
    else if (e.key === 'Home') setActive(0)
    else if (e.key === 'End') setActive(n - 1)
    else if (e.key === 'Escape') onClose(true)
    else if (e.key === 'Tab') onClose(true)
    else return
    e.preventDefault()
    e.stopPropagation()
  }
  return createPortal(
    <div ref={ref} className="ic-menu" role="menu" aria-label="Icon actions" style={pos} onKeyDown={onKeyDown} onContextMenu={(e) => e.preventDefault()}>
      {items.map((it, i) => (
        <button
          key={it.id}
          type="button"
          role="menuitem"
          className="ic-menu-row"
          data-act={it.id}
          tabIndex={i === active ? 0 : -1}
          onMouseEnter={() => setActive(i)}
          onClick={() => { onClose(true); it.run() }}
        >{it.label}</button>
      ))}
    </div>,
    document.body,
  )
}

// The "Cleared N <noun>(s)" toast with an Undo action, shared by the two Clear-all buttons.
const toastCleared = (count, noun, undo) => {
  const message = count === 1 ? `Cleared 1 ${noun}` : `Cleared ${count} ${noun}s`
  window.dispatchEvent(new CustomEvent('uil4b:toast', { detail: { message, type: 'info', action: { label: 'Undo', onAction: undo } } }))
}

export default function IconLibrary({ onCopy, onCatalogue, onCredits }) {
  const { isPro, plan, planKnown } = useSubscription()
  const { user, loading: authLoading } = useAuth()
  const { requireLogin } = useLoginPrompt()
  // The built-in set (public/icons-data.js), empty until it has loaded.
  const builtin = useBuiltinIcons()
  const navigate = useNavigate()

  /* ── WHAT THIS VIEWER MAY ASK FOR ────────────────────────────────────────
     Derived once, here, and every fetch path below is scoped by it. The check
     sits BEFORE the request rather than on the rendered cell, which is the
     discipline src/utils/lockedPreview.js exists to enforce: a locked thing's
     payload never reaches the browser. Fetch-then-hide would leak the markup
     AND spend the rate limit the batched fetch exists to avoid.

     TWO RESOLUTIONS, AND ONLY ONE IS WORTH WAITING FOR.

     `authLoading` is local and fast — onAuthStateChanged answers from the
     persisted session — and until it does, "is there an account" is genuinely
     unknown, so the first browse waits for it (the init effect below). Guessing
     would paint a signed-in visitor the 60-icon sample and the "free account"
     wall for a beat, which is the product telling them something untrue.

     BILLING IS NOT WAITED FOR, deliberately. `isPro` arrives from a Firestore
     snapshot that can be slow, and on a hung connection it never arrives at
     all; blocking the grid on it would trade a working page for a correct one.
     It does not need to be waited for, because a loading `isPro` is FALSE, and
     false lands on 'free' — narrower than the truth, never wider. A Pro viewer
     browses ten packs for a moment and then twenty-five when the snapshot
     lands, and the widening costs nothing: COLLECTION_CACHE and GLYPH_ASKED
     dedupe every pack the first pass already fetched. */
  const tier = viewerTier({ user, isPro, resolving: authLoading })
  const allowedPacks = useMemo(() => visiblePacks(ALL_PACKS, tier), [tier])
  const canSee = useCallback((p) => canSeePack(p, tier), [tier])
  // The signed-out cap: 60 icons rounded up to whole grid rows, spread evenly so
  // all five outlined packs are represented — see ANON_ICON_CAP for why it is
  // not a flat slice. The number depends on the measured column count, which
  // changes with the window, so the lists are fetched and held at the widest the
  // cap can be (ANON_ICON_CEILING) and the grid trims them to whole rows at
  // render (`icons` below). A resize then re-trims what is already held, and
  // refetches nothing.
  const capped = tier === 'anon'
  const perPackCap = capped ? anonPerPack(ALL_PACKS, ANON_ICON_CEILING) : ALL_INITIAL_PER_PACK
  const capList = useCallback((list) => (capped ? list.slice(0, anonListMax(ALL_PACKS)) : list), [capped])
  // The grid's column count, read off the live grid (see the measuring effect
  // further down); null until it has been laid out.
  const [gridCols, setGridCols] = useState(null)
  const anonCap = anonCapForCols(gridCols)

  // Free-tier custom-icon allowance (Pro → Infinity). Single source: the plan.
  const customIconLimit = plan?.limits?.['custom-icons'] ?? Infinity
  const [fetchedIcons, setIcons] = useState([])      // full result set (browse or search)
  // What the grid shows. Signed out, the fetched set trimmed to whole rows of the
  // measured columns; everyone else sees it all. Memoised so the list keeps its
  // identity until the set or the column count changes.
  //
  // THE SORT (utils/librarySort.js, shared with the Emoji library). It orders the WHOLE filtered set here,
  // before `shown` slices a page off it, so scrolling and "show more" carry on in the same order, and it runs
  // AFTER the signed-out trim so the sample keeps its five-pack spread. Recommended hands back the very same
  // array, so today's order (and the identity this memo had) is untouched.
  const [sort] = useLibrarySort()
  const sortedIcons = useMemo(
    () => sortLibraryList(
      capped ? capAnonList(fetchedIcons, anonCap) : fetchedIcons,
      sort,
      { nameOf: (icon) => icon.name, packOf: iconPackSortKey },
    ),
    [capped, fetchedIcons, anonCap, sort],
  )
  const [visible, setVisible] = useState(PAGE_SIZE)
  // A new order starts from its first page, like any other change to the list.
  const sortSeen = useRef(sort)
  useEffect(() => {
    if (sortSeen.current === sort) return
    sortSeen.current = sort
    setVisible(PAGE_SIZE)
  }, [sort])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  /* The catalogue is on screen but not all of it, and the notice says which:
     'partial' (some packs of a listing did not load), 'stale' (the saved copy of
     this pack stands in for a refresh that failed) or 'sample' (only the first
     names of this pack could be had). Quieter than `loadError`, which means
     nothing live or saved could be shown at all and the built-in set replaced it. */
  const [softNotice, setSoftNotice] = useState(null)
  /* Why an animated set cannot be shown, when the reason is the viewer's session
     or plan rather than the icon service: 'auth' (sign in again) or 'forbidden'
     (the plan does not include the set). Scoped to the animated pack on screen:
     it never touches `loadError` or `cdnOk`, so the other packs and the next
     search carry on as normal. Cleared wherever a new listing starts. */
  const [animatedNotice, setAnimatedNotice] = useState(null)
  /* The category and the style choice inside it come from the URL once, on mount (?category=, ?style=; see
     iconStateFromParams). They are read here, ahead of the state below, so the first browse already has them. */
  const [searchParams, setSearchParams] = useSearchParams()
  const location = useLocation()
  const [urlStart] = useState(() => iconStateFromParams(searchParams))
  const [query, setQuery] = useState(urlStart.q)
  const [pack, setPack] = useState(urlStart.pack)
  // The weight is read through a ref by the browse functions, so choosing one
  // can re-run the current scope in the same tick (see applyScope).
  const [weight, setWeight] = useState(urlStart.weight)
  const weightRef = useRef(urlStart.weight)
  const [group, setGroup] = useState(urlStart.group)   // active cross-pack collection, or null
  // The category control: all | coloured | animated | editable. 'all' whenever `group` is null; outside All the style
  // choice is derived from `group` (Coloured types) or `pack` (Animated sets, Editable packs), never stored twice.
  const [category, setCategory] = useState(urlStart.category)
  // The built-in fallback reads the category through a ref: a handler sets it and browses in the same tick, before
  // the state has rendered. Every category change goes through chooseCategory so the two never disagree.
  const categoryRef = useRef(urlStart.category)
  const chooseCategory = (next) => { categoryRef.current = next; setCategory(next) }
  const facet = category === 'coloured'
    ? (STYLE_OPTIONS.coloured.some((o) => o.id === group) ? group : '')
    : category === 'all' ? '' : (categoryPacks(category).includes(pack) ? pack : '')
  const [source, setSource] = useState('all')  // all | group | pack | custom | search
  const sourceRef = useRef(source)
  useEffect(() => { sourceRef.current = source }, [source])
  /* The pack or group the viewer chose and may not have: `{ kind, label, need }`
     where `need` is 'free' (an account opens it) or 'paid' (Pro does). Set by
     the browse functions INSTEAD of fetching, never after one — so a gated
     scope costs zero requests and `loadError` stays false, which is what keeps
     "you cannot have this" and "the service refused" two distinguishable
     states. Null whenever the current scope is one the viewer may browse. */
  const [gated, setGated] = useState(null)
  // How many icons of the open pack are held back for Pro: { pack, n }. Drives the quiet notice under the pack menu.
  const [proHeld, setProHeld] = useState({ pack: '', n: 0 })
  /* What the search on screen matched in sets this viewer cannot open:
     `{ free, paid, total, capped, labels, query }` (summariseLockedMatches plus
     the query it answers), or null.
     Counts and names only, never a glyph. Cleared as a new search starts and
     set only for a viewer below Pro; the band that reads it is chosen by
     searchTeaseBand further down. */
  const [searchTease, setSearchTease] = useState(null)
  // A count still on its way: the empty message waits for it rather than
  // showing "No icons match" a moment before the band takes its place.
  const [teasePending, setTeasePending] = useState(false)
  // What a misspelt search was read as: `{ query, word }`, the text it answers and the words
  // searched. Only the result count names it.
  const [searchRead, setSearchRead] = useState(null)
  // The search field, for the `/` shortcut and Escape.
  const searchInputRef = useRef(null)
  // An ephemeral draft handed over from the homepage icon preview. Read during
  // render and re-validated HERE before anything is applied, so a tampered,
  // stale or already-consumed record simply opens the normal editor state
  // instead. The draft only preselects an icon, size and stroke; authentication,
  // free limits and Pro checks below remain the sole authority over what may be
  // done with it. The commit effect further down empties the slot exactly once,
  // so a reload or a second visit inherits nothing.
  const [selected, setSelected] = useState(() => {
    const draft = validateIconDraft(readIconDraft())
    if (!draft) return null
    return {
      id: `${draft.pack}:${draft.name}`,
      pack: draft.pack,
      name: draft.name,
      cdn: true,
      draftSize: draft.size,
      draftStroke: draft.stroke,
    }
  })
  const [addMode, setAddMode] = useState(false)
  // The element that had focus when the editor opened, and the icon it opened on. Kept across a
  // swap to a Similar icon, so closing can still hand focus back (see IconCustomizer).
  const editorOpenerRef = useRef(null)
  const noteEditorOpener = (icon) => {
    if (selected || addMode) return
    editorOpenerRef.current = { el: document.activeElement, key: icon ? iconCellKey(icon) : null }
  }
  const [recents, setRecents] = useState(() => getRecentIcons())
  // Corners filters the held list on the client. Match my style lifts the tiles of the pack and weight the visitor
  // uses most to the front under Best match only; it is session-only and off until switched on, and the style it
  // matches is read once when it is switched on so the grid does not reshuffle after every copy.
  const [corners, setCorners] = useState('any')
  const [matchStyle, setMatchStyle] = useState(null)
  const icons = useMemo(() => {
    let list = sortedIcons
    if (corners !== 'any') {
      const packsOf = CORNER_PACKS[corners]
      list = list.filter((icon) => packsOf.includes(packOf(icon)))
    }
    if (matchStyle && sort === 'recommended') {
      const fits = (icon) => packOf(icon) === matchStyle.pack && weightOfIcon(packOf(icon), icon.name) === matchStyle.weight
      list = [...list.filter(fits), ...list.filter((icon) => !fits(icon))]
    }
    return list
  }, [sortedIcons, corners, matchStyle, sort])
  const timer = useRef(null)
  const firstPageTimer = useRef(null)
  const [firstPageTimeout, setFirstPageTimeout] = useState(null)
  useEffect(() => {
    if (!firstPageTimeout) return
    firstPageTimer.current = setTimeout(firstPageTimeout, 2500)
    return () => clearTimeout(firstPageTimer.current)
  }, [firstPageTimeout])
  const cdnOk = useRef(null)
  const reqId = useRef(0)            // guards against out-of-order async responses
  const didInit = useRef(false)
  const sentinelRef = useRef(null)
  const retryRef = useRef(null)     // re-runs the last browse for the error banner
  const lastTier = useRef(null)     // the tier the current listing was fetched at

  const renderLocal = useCallback((q, packFilter) => {
    // The built-in set loads on demand (utils/iconsBuiltin.js). If this is asked for
    // before it has arrived, wait for it, and drop the answer if a newer browse started meanwhile.
    const data = builtinIcons()
    if (!data) {
      const rid = reqId.current
      loadBuiltinIcons().then(() => { if (rid === reqId.current && builtinIcons()) renderLocal(q, packFilter) })
      return
    }
    const localIcons = data.icons
    const PACKS = data.packs
    const pm = { tabler: 'T', lucide: 'L', iconoir: 'I', heroicons: 'H', 'simple-icons': 'S' }
    // THE BUILT-IN SET IS TIERED TOO, and it has to be read through the CODE
    // rather than through `PACKS`: window.PACKS maps 'L' to the display name
    // 'Lucide', not to the Iconify prefix the tier table is keyed on. The five
    // codes invert to five prefixes, and `simple-icons` — the only brand pack
    // in the fallback — is the one this actually removes for a non-Pro viewer.
    //
    // No request is involved either way (these are path strings compiled into
    // the bundle), so this is not about the network. It is about the fallback
    // showing the same library the catalogue would have: a viewer who cannot
    // browse Simple Icons online must not find it here when the service blinks.
    const prefixOf = { T: 'tabler', L: 'lucide', I: 'iconoir', H: 'heroicons', S: 'simple-icons' }
    const pc = pm[packFilter] || ''
    // Inside a category the fallback keeps to that category's packs. Animated and Coloured hold no built-in pack, so
    // the grid goes empty under the outage notice rather than showing static icons the category does not hold.
    const scope = categoryPacks(categoryRef.current)
    // Every word of the query, in any order, in the name or its category.
    const { words } = planSearch(q, loadedLexicon())
    const filtered = capList(localIcons.filter(i =>
      (!packFilter || i.p === pc) &&
      canSee(prefixOf[i.p] || i.p) &&
      (!scope || scope.includes(prefixOf[i.p] || i.p)) &&
      (!words.length || localMatches(`${i.n} ${i.c}`, words))
    ))
    setIcons(filtered.map(i => ({
      id: i.n,
      name: i.n,
      pack: PACKS[i.p] || i.p,
      d: i.d,
      filled: i.p === SOLID_BUILTIN_PACK,
      cdn: false
    })))
    setVisible(PAGE_SIZE)
    // Reached when the icon SERVICE refused (a 429 was measured), not when the
    // browser is offline; the notice above the grid says what happened.
    setLoading(false)
  }, [canSee, capList])

  /* ── WHEN THE CATALOGUE ANSWERS AND THE GLYPHS DO NOT ────────────────────

     The outage work built a real refused-state — "Couldn't reach
     the icon service — showing built-in icons", a Try again button, and the
     built-in set underneath — and keyed it on the CATALOGUE requests failing.

     The library was also failing a way that state cannot see: all 24 /collection requests returned
     200 while every individual glyph .svg came back 429 from Cloudflare
     (error 1015, rate limited by IP). The API answers a rate-limited glyph
     with text/plain, the browser had asked for an image, so ORB blocks it and
     the <img> just fails. Result: the app believed the service was healthy,
     the masthead pill read "Live library connected", and the grid showed 120
     blank cells with nothing said about it.

     A glyph <img> failing tells us nothing on its own — a single icon can be
     missing from a pack. A BATCH of them failing is the service refusing, so
     the count is what carries the meaning. Past the threshold this flips the
     SAME loadError the catalogue path sets, so the notice, the built-in grid
     and the masthead pill all come from one flag and cannot disagree. */
  const glyphFails = useRef(0)
  const noteGlyphFailure = useCallback(() => {
    // Already in the fallback, or the catalogue itself already failed.
    if (cdnOk.current === false) return
    glyphFails.current += 1
    // Eight is past coincidence and well inside one screen of a 120-cell grid,
    // so the swap happens while the user is still looking at the first page.
    if (glyphFails.current < 8) return
    cdnOk.current = false
    setLoadError(true)
    renderLocal('', '')
  }, [renderLocal])

  // Load EVERY pack by default, progressively. Fire all /collection requests in
  // parallel but append per-pack as each resolves (never Promise.all-block), and
  // keep pack order as lists arrive. Hold the skeleton until a page is ready
  // or all packs settle, with a timeout for slow packs.
  const browseAll = useCallback(function browseAll(manualRetry = false) {
    const rid = ++reqId.current
    retryRef.current = () => browseAll(true)
    setSource('all'); setGroup(null); chooseCategory('all'); setPack(''); setGated(null)
    setLoadError(false); setSoftNotice(null); setAnimatedNotice(null)
    setVisible(PAGE_SIZE)
    // ALLOWED, NOT ALL. This is the line that decides how many packs a visit
    // lists: a signed-out visit lists five instead of twenty-five, and never
    // names a gated pack in a URL.
    const lists = allowedPacks.map(() => [])

    // Warm-cache fast path: if every pack is already cached (e.g. returning to
    // "All packs" after browsing a single pack), paint synchronously with no
    // network and no skeleton flash.
    if (allowedPacks.every(p => COLLECTION_CACHE.has(p))) {
      cdnOk.current = true
      allowedPacks.forEach((p, idx) => {
        const names = keepWeight(p, COLLECTION_CACHE.get(p).names, weightRef.current, null, tier).slice(0, perPackCap)
        lists[idx] = names.map(n => ({ id: `${p}:${n}`, pack: p, name: n, cdn: true }))
      })
      const merged = capList(lists.flat())
      setIcons(merged)
      setLoading(false)
      return
    }

    setLoading(true)
    setIcons([])
    let settled = 0
    let okCount = 0
    let holding = true
    const pageSize = Math.min(PAGE_SIZE, perPackCap * allowedPacks.length)
    const reveal = (timedOut = false) => {
      // Once a page is out, a late call (the 2.5 s timer arms after a render, so
      // it can fire once every pack has settled) must not set the empty `lists`
      // over what is on screen, the built-in set included.
      if (rid !== reqId.current || !holding) return
      const count = lists.reduce((sum, list) => sum + list.length, 0)
      if (firstPageReady(count, settled, allowedPacks.length, pageSize, timedOut)) {
        clearTimeout(firstPageTimer.current)
        holding = false
        setIcons(capList(lists.flat()))
        setLoading(false)
      }
    }
    setFirstPageTimeout(() => () => reveal(true))
    let degraded = 0
    allowedPacks.forEach((p, idx) => {
      defaultPackNames(p, weightRef.current, manualRetry)
        .then(({ names: raw, degraded: wasDegraded }) => {
          if (rid !== reqId.current) return
          cdnOk.current = true
          okCount++
          if (wasDegraded) degraded++
          const names = keepWeight(p, raw, weightRef.current, null, tier).slice(0, perPackCap)
          lists[idx] = names.map(n => ({ id: `${p}:${n}`, pack: p, name: n, cdn: true }))
          // Default sort = pack-by-pack: lists stays in allowedPacks order and
          // each pack's icons are contiguous, so flat() groups every pack
          // together (Lucide block, then Tabler, …) regardless of which request
          // resolves first — no round-robin interleave.
          //
          // AND THAT IS WHY THE SIGNED-OUT CAP IS PER PACK, not a slice of the
          // merged list: at 250 a pack a flat slice(0, 60) is sixty consecutive
          // Lucide icons and the sample shows one set of the five it is meant
          // to introduce. `perPackCap` is 12 for a signed-out viewer, so all
          // five land inside the cap.
          const merged = capList(lists.flat())
          // Keep the reserved skeleton intact until reveal exposes the first page.
          if (!holding) setIcons(merged)
        })
        .catch(() => { degraded++ /* this pack failed — others may still resolve */ })
        .finally(() => {
          if (rid !== reqId.current) return
          settled++
          reveal()
          if (settled === allowedPacks.length) {
            // Nothing at all to show is the only case that swaps in the built-in set.
            if (okCount === 0) { cdnOk.current = false; setLoadError(true); renderLocal('', '') }
            else if (degraded > 0) setSoftNotice('partial')
          }
        })
    })
  }, [renderLocal, allowedPacks, perPackCap, capList, tier])

  /* ── REFUSING A SCOPE COSTS NOTHING ──────────────────────────────────────
     The whole point of the gate: the browse functions call this INSTEAD of
     fetching, so a locked pack is never named in a URL and the rate limit is
     never touched on its behalf.

     `reqId` is bumped first. A browse that was already in flight when the
     visitor picked a locked pack would otherwise resolve a moment later and
     paint its icons straight over the wall — the stale-response hazard this
     file already guards everywhere else, reached by a new route.

     `retryRef` is cleared for the same reason the notice is suppressed below:
     there is nothing to retry. Leaving the previous browse's retry armed would
     hand the "Try again" button a function that fetches a pack the viewer
     cannot have.

     `need` is the tier that would OPEN it — 'free' when an account is enough,
     'paid' when it is Pro — not the tier the viewer is in. */
  const refuseScope = useCallback((label, need) => {
    reqId.current++
    retryRef.current = null
    setGated({ label, need })
    setIcons([]); setVisible(PAGE_SIZE)
    setLoading(false); setLoadError(false); setSoftNotice(null); setAnimatedNotice(null)
  }, [])

  /* A FAILED ANIMATED LISTING, WHEN THE CAUSE IS THE SESSION OR THE PLAN. The
     grid stays empty and the notice says which, without touching `loadError`
     or `cdnOk`: the icon service is fine, and the next search in any other pack
     must still go to it. Returns false for any other cause so the caller can
     show its usual unreachable state. A stale answer (the viewer left Pro while
     it was in flight) is dropped without a notice; the tier change is already
     re-running the browse. */
  const failAnimatedScope = useCallback((error) => {
    const kind = classifyAnimatedFailure(error)
    if (!isPackScopedFailure(kind)) return false
    setIcons([]); setVisible(PAGE_SIZE)
    setLoading(false)
    if (kind !== 'stale') setAnimatedNotice(kind)
    return true
  }, [])

  // The narrowest tier that would open at least one of these packs. A group
  // whose every pack is Pro asks for Pro; one that mixes asks for the cheaper
  // of the two, because that is the true answer to "what do I need for this?"
  const needFor = useCallback((packs) => (
    packs.some(p => !canSee(p) && tierOf(p) === 'free') ? 'free' : 'paid'
  ), [canSee])

  // Logo.dev pack — a curated grid of popular brands. No network: the logos are
  // <img> URLs resolved lazily by the browser as cells scroll into view.
  const browseLogos = useCallback(function browseLogos() {
    reqId.current++            // cancel any in-flight browse
    retryRef.current = browseLogos
    setSource('pack'); setGroup(null); chooseCategory('all'); setPack('logodev'); setGated(null)
    setLoadError(false); setSoftNotice(null); setAnimatedNotice(null)
    setIcons(LOGODEV_BRANDS.map(b => ({ id: `logodev:${b.domain}`, pack: 'logodev', name: b.name, ref: b.domain, logo: true })))
    setVisible(PAGE_SIZE)
    setLoading(false)
  }, [])

  // Logo.dev search — Logo.dev's image API resolves ANY company by name, so a
  // query returns curated matches first plus a direct lookup for the raw term
  // (deduped), meaning even brands not in the curated list still resolve.
  const searchLogos = useCallback((q) => {
    reqId.current++
    setSource('pack'); setGroup(null); chooseCategory('all'); setPack('logodev'); setGated(null)
    setLoadError(false); setSoftNotice(null); setAnimatedNotice(null)
    const term = (q || '').trim()
    if (term.length < 2) { browseLogos(); return }
    const lower = term.toLowerCase()
    const hits = LOGODEV_BRANDS.filter(b => b.name.toLowerCase().includes(lower) || b.domain.includes(lower))
    const results = hits.map(b => ({ id: `logodev:${b.domain}`, pack: 'logodev', name: b.name, ref: b.domain, logo: true }))
    const directRef = term.includes('.') ? lower : term
    if (!results.some(r => r.ref.toLowerCase() === directRef.toLowerCase())) {
      results.unshift({ id: `logodev:${directRef}`, pack: 'logodev', name: term, ref: directRef, logo: true })
    }
    setIcons(results)
    setVisible(PAGE_SIZE)
    setLoading(false)
  }, [browseLogos])

  // Browse an entire icon set via the /collection endpoint.
  // Browse one pack, optionally narrowed by an active collection chip — pack
  // and chip are independent filters that compose (chip = style within pack).
  const browsePack = useCallback(function browsePack(packFilter, groupKey = null, manualRetry = false) {
    groupKey = ICON_GROUPS[groupKey] ? groupKey : null
    setSource('pack'); setGroup(groupKey || null)
    // "All packs" first: the empty string is not a pack and must never be put
    // to the tier table, which would read it as an unknown prefix and refuse it.
    if (!packFilter) { browseAll(manualRetry); return }
    // BEFORE the logodev branch and before any fetch. Logo.dev makes no Iconify
    // request, but it does resolve 48 <img> from img.logo.dev — a payload for a
    // paid pack, on a commercial API keyed to our token. Same gate, same place.
    if (!canSee(packFilter)) { refuseScope(packLabel(packFilter), tierOf(packFilter) === 'free' ? 'free' : 'paid'); return }
    setGated(null)
    if (packFilter === 'logodev') { browseLogos(); return }
    const rid = ++reqId.current
    retryRef.current = () => browsePack(packFilter, groupKey, true)
    setLoading(true); setLoadError(false); setSoftNotice(null); setAnimatedNotice(null); glyphFails.current = 0
    // The pack's head may stand in for a failed request only when it holds what is
    // being asked for: it is Regular-weight names, so not for another weight.
    const allowSample = weightRef.current === 'regular' || drawnWeight(groupKey, weightRef.current) === 'regular'
    getCollectionNames(packFilter, { ...retryOptions(manualRetry), allowSample })
      .then(({ names: raw, sample }) => {
        if (rid !== reqId.current) return
        cdnOk.current = true
        // A saved or partial list is still shown when its refresh failed; the notice and Try again stay up.
        if (getCollectionNames.failed(packFilter)) setSoftNotice(sample ? 'sample' : 'stale')
        setProHeld({ pack: packFilter, n: tier === 'paid' ? 0 : proOnlyIconCount(packFilter, raw) })
        const names = capList(keepWeight(packFilter, raw, weightRef.current, groupKey, tier))
        // A weight this pack does not draw is an empty answer, not a failure:
        // the built-in fallback would show Regular glyphs under a Bold label.
        if (!names.length && weightRef.current !== 'regular' && !groupKey) {
          setIcons([]); setVisible(PAGE_SIZE); setLoading(false)
          return
        }
        if (!names.length) { renderLocal('', packFilter); return }
        setIcons(names.map(n => ({ id: `${packFilter}:${n}`, pack: packFilter, name: n, cdn: true })))
        setVisible(PAGE_SIZE)
        setLoading(false)
      })
      .catch((error) => {
        if (rid !== reqId.current) return
        if (isAnimatedPack(packFilter) && failAnimatedScope(error)) return
        // An animated set failing for any other reason is still a failure of
        // this scope alone: it must not switch the other packs to the fallback.
        if (!isAnimatedPack(packFilter)) cdnOk.current = false
        setLoadError(true)
        renderLocal('', packFilter)
      })
  }, [renderLocal, browseAll, browseLogos, canSee, capList, refuseScope, failAnimatedScope, tier])

  // Browse a whole collection (chip): fetch every pack in the group and
  // round-robin interleave them so the grid mixes packs.
  const browseGroup = useCallback(function browseGroup(groupKey, manualRetry = false) {
    const g = ICON_GROUPS[groupKey]
    if (!g) { browseAll(); return }
    // A GROUP IS GATED PACK BY PACK, NOT AS A BLOCK. "Brand logos" is four packs
    // and a free viewer may have none of them, so the chip is a wall; a mixed
    // group would fetch only the members the viewer is entitled to and say so
    // in its own "· N packs" count. There is no mixed group today — the tier
    // line happens to fall on group boundaries — but the arithmetic is written
    // for the table rather than for today's contents, so moving one pack in
    // iconPackTiers.js cannot silently produce a group that fetches what it
    // must not.
    const packs = g.packs.filter(canSee)
    if (!packs.length) { setSource('group'); setGroup(groupKey); setPack(''); refuseScope(g.label, needFor(g.packs)); return }
    const rid = ++reqId.current
    retryRef.current = () => browseGroup(groupKey, true)
    setSource('group'); setGroup(groupKey); setPack(''); setGated(null)
    setLoading(true); setLoadError(false); setSoftNotice(null); setAnimatedNotice(null); glyphFails.current = 0
    // The first failure is kept: when the animated sets all refuse, the cause (session or plan) decides the notice.
    let firstError = null
    Promise.all(packs.map(p =>
      getCollectionNames(p, retryOptions(manualRetry))
        .then(({ names }) => ({ names: keepWeight(p, names, weightRef.current, groupKey, tier).sort().slice(0, PER_PACK_CAP), pack: p, ok: !getCollectionNames.failed(p) }))
        .catch((error) => { firstError = firstError || error; return { names: [], pack: p, ok: false } })
    ))
      .then(results => {
        if (rid !== reqId.current) return
        // The animated sets failing for the session or the plan is the animated notice, not the icon service being down.
        if (groupKey === 'animated' && !results.some(r => r.ok || r.names.length) && failAnimatedScope(firstError)) return
        // The built-in set replaces the grid only when no pack gave anything to show.
        if (!results.some(r => r.ok || r.names.length)) { cdnOk.current = false; setLoadError(true); renderLocal('', ''); return }
        cdnOk.current = true
        if (results.some(r => !r.ok)) setSoftNotice('partial')
        const lists = results.map(r => r.names.map(n => ({ id: `${r.pack}:${n}`, pack: r.pack, name: n, cdn: true })))
        // Share the anonymous allowance per pack; a final slice could hide later packs.
        const groupCap = capped ? Math.ceil(ANON_ICON_CEILING / packs.length) : PER_PACK_CAP
        const merged = concatenatePackLists(lists, groupCap)
        if (!merged.length) { renderLocal('', ''); return }
        setIcons(merged)
        setVisible(PAGE_SIZE)
        setLoading(false)
      })
      .catch(() => {
        if (rid !== reqId.current) return
        cdnOk.current = false
        setLoadError(true)
        renderLocal('', '')
      })
  }, [renderLocal, canSee, capped, needFor, refuseScope, failAnimatedScope, browseAll, tier])

  // Custom Icons category. Free accounts get a real allowance (see
  // customIconLimit), so the store is read for everyone; Pro just lifts the cap.
  //
  // NEVER GATED BY PACK TIER, at any tier, and that is deliberate rather than
  // an omission: these are the visitor's OWN icons. They carry their own inline
  // markup (`icon.svg`), so nothing here is fetched and nothing here belongs to
  // a pack we sell. `setGated(null)` is the line that guarantees it — reaching
  // My Icons always clears a wall rather than inheriting one.
  const browseCustom = useCallback(function browseCustom() {
    retryRef.current = browseCustom
    reqId.current++            // cancel any in-flight browse
    setSource('custom'); setGroup(null); chooseCategory('all'); setPack(''); setGated(null)
    setQuery(''); setLoadError(false); setSoftNotice(null); setAnimatedNotice(null)
    // Cleaned on the way in: whatever is in storage is not trusted. The symbols go in
    // before the list is set, so the first render of a cell already finds its `#id`.
    const list = cleanCustomIcons(readCustomIcons())
    registerCustomSymbols(list)
    setIcons(list.map(c => ({ ...c, custom: true, id: c.key })))
    setVisible(PAGE_SIZE)
    setLoading(false)
  }, [])

  /* ── THE MATCHES THIS VIEWER CANNOT OPEN YET ─────────────────────────────
     Called once the viewer's own search has answered. A viewer below Pro gets
     ONE more /search, scoped to the packs they may not browse. The ids are
     reduced to a summary (counts and pack labels) and dropped, with one
     exception: a signed-out viewer keeps up to 24 NAMES from free-tier packs
     for the one free row (freeRowIcons). Nothing here fetches a glyph; the row
     asks for its own few, from free-tier packs only, and the band draws
     built-in glyphs only. Pro, brand, blocked and animated packs' drawings
     still never reach the browser (src/utils/lockedPreview.js).

     No request for Pro, for a single pack filter, or once the icon service has
     failed. It is guarded by `reqId` like the search itself, so an answer for a
     query the viewer has left never lands. A failed probe is silent: the
     search stands as it is and no band is drawn. `mainIds` are the ids the
     viewer's own search returned, for the Pro-only names of packs they CAN
     browse (Carbon's logo-*) that the grid dropped. */
  const probeLockedMatches = useCallback((q, packFilter, groupKey, mainIds, rid) => {
    if (tier === 'paid' || packFilter || cdnOk.current === false) return
    const weight = drawnWeight(groupKey, weightRef.current)
    const key = searchTeaseKey({ tier, group: groupKey, weight, query: q })
    // The summary carries the query it answers, so the band never names a newer one.
    const land = (summary) => setSearchTease(summary && { ...summary, query: q })
    if (SEARCH_TEASE_CACHE.has(key)) { land(SEARCH_TEASE_CACHE.get(key)); return }
    const probed = lockedSearchPacks({
      packs: ALL_PACKS, tier, packFilter, groupPacks: groupKey ? ICON_GROUPS[groupKey].packs : null,
    })
    const finish = (probeIds) => {
      const accept = (p, n) => matchesWeight(p, n, weight) && isRealMatch(`${p}:${n}`, q)
      const counted = summariseLockedMatches({
        probeIds, probed, mainIds, tier, limit: API_LIMIT, labelOf: packLabel, accept,
      })
      // A signed-out visitor also gets the NAMES of matches in free-account packs,
      // for the one free row above the band (see freeRowIcons). Names only: the
      // drawings are asked for later, for the few the row shows, and for no other
      // locked pack.
      const row = tier === 'anon'
        ? freeRowCandidates({ probeIds, probed, accept })
        : []
      const summary = counted && row.length ? { ...counted, row } : counted
      if (SEARCH_TEASE_CACHE.size >= SEARCH_TEASE_CACHE_MAX) SEARCH_TEASE_CACHE.delete(SEARCH_TEASE_CACHE.keys().next().value)
      SEARCH_TEASE_CACHE.set(key, summary)
      if (rid === reqId.current) { land(summary); setTeasePending(false) }
    }
    if (!probed.length) { finish([]); return }
    setTeasePending(true)
    const params = new URLSearchParams()
    params.set('prefixes', probed.join(','))
    params.set('query', q)
    params.set('limit', String(API_LIMIT))
    fetchWithFallback(`/search?${params.toString()}`)
      .then(r => r.json())
      .then(d => { if (Array.isArray(d?.icons)) finish(d.icons); else if (rid === reqId.current) setTeasePending(false) })
      // A missing count is no band, never an error.
      .catch(() => { if (rid === reqId.current) setTeasePending(false) })
  }, [tier])

  const doSearch = useCallback(function doSearch(q, scope = {}, manualRetry = false) {
    q = (q || '').trim()
    const { pack: packFilter = '', group: requestedGroup = null } = scope
    const groupKey = ICON_GROUPS[requestedGroup] ? requestedGroup : null
    setSearchTease(null)
    setTeasePending(false)
    setSearchRead(null)
    // THE SEARCH BOX WAS THE HOLE. Left unscoped, /search answers from the whole
    // Iconify registry — type "apple" signed out and the old code would have
    // handed back simple-icons:apple, logos:apple and twemoji:apple, three packs
    // this viewer may not browse, fetched and painted. So the scope is decided
    // HERE, before the request, and again on the way back.
    if (packFilter && !canSee(packFilter)) { setSource('search'); refuseScope(packLabel(packFilter), tierOf(packFilter) === 'free' ? 'free' : 'paid'); return }
    if (groupKey && !ICON_GROUPS[groupKey].packs.some(canSee)) { setSource('search'); refuseScope(ICON_GROUPS[groupKey].label, needFor(ICON_GROUPS[groupKey].packs)); return }
    setGated(null)
    // Brand logos resolve locally (curated list + name/domain lookup) — never
    // hit the Iconify /search endpoint for the Logo.dev pack.
    if (packFilter === 'logodev') { searchLogos(q); return }
    if (!q || q.length < 2) {
      if (packFilter) browsePack(packFilter, groupKey)
      else if (groupKey) browseGroup(groupKey)
      else browseAll()
      return
    }
    // A search inside a category with nothing in it is an empty answer, not a reason to fall back to the built-in
    // set: that set is monochrome and would put icons in Coloured and Animated that the category does not hold.
    const noMatch = () => {
      if (!groupKey) { renderLocal(q, packFilter); return }
      setIcons([]); setVisible(PAGE_SIZE); setLoading(false)
    }
    // An animated set is searched in the names the server listed for it, never by
    // asking the Iconify /search endpoint, which would put its prefix in a browser request.
    // The Animated category with no set chosen searches all three of its sets the same way.
    const animatedPacks = isAnimatedPack(packFilter)
      ? [packFilter]
      : (!packFilter && groupKey === 'animated' ? ICON_GROUPS.animated.packs.filter(canSee) : null)
    if (animatedPacks) {
      const rid = ++reqId.current
      retryRef.current = () => doSearch(q, scope)
      setSource('search')
      setLoading(true); setLoadError(false); setSoftNotice(null); setAnimatedNotice(null); glyphFails.current = 0
      setIcons([]); setVisible(PAGE_SIZE) // the last query's results are not this query's: skeletons until it answers
      // Inside a category the artwork is Regular, as in every group scope.
      const searchWeight = drawnWeight(groupKey, weightRef.current)
      Promise.all([lexiconSoon(), ...animatedPacks.map(p => getCollectionNames(p).then(({ names }) => ({ pack: p, names })))])
        .then(([lex, ...results]) => {
          if (rid !== reqId.current) return
          // The names are hyphenated, so "up arrow" has to match arrow-up: every word, in any order.
          const { words, query: read } = planSearch(q, lex)
          if (read !== tokenise(q).join(' ')) setSearchRead({ query: q, word: read })
          cdnOk.current = true
          const lists = results.map(({ pack: p, names }) => names
            .filter(n => localMatches(n, words) && matchesWeight(p, n, searchWeight))
            .map(n => ({ id: `${p}:${n}`, pack: p, name: n, cdn: true })))
          const items = capList(lists.length > 1 ? concatenatePackLists(lists, PER_PACK_CAP) : lists[0])
          if (!items.length) { noMatch(); return }
          setIcons(items)
          setVisible(PAGE_SIZE)
          setLoading(false)
        })
        .catch((error) => {
          if (rid !== reqId.current) return
          if (failAnimatedScope(error)) return
          // Not the session or plan: the same unreachable state as before, but an
          // animated set failing must not switch every other pack to the fallback.
          setLoadError(true)
          renderLocal(q, packFilter)
        })
      return
    }
    // After a failed request typing answers from the built-in set without asking
    // again, but Try again is the visitor asking on purpose, so it always goes out.
    if (cdnOk.current === false && !manualRetry) {
      renderLocal(q, packFilter)
      return
    }
    const rid = ++reqId.current
    retryRef.current = () => doSearch(q, scope, true)
    setSource('search')
    setLoading(true); setLoadError(false); setSoftNotice(null); setAnimatedNotice(null); glyphFails.current = 0
    setIcons([]); setVisible(PAGE_SIZE) // as above: no stale results under the new words
    // Pack and chip compose: a set pack narrows the endpoint, the chip narrows
    // the collection of results; chip alone fans out to the
    // whole collection's packs.
    const params = new URLSearchParams()
    if (packFilter) params.set('prefix', packFilter)
    else if (groupKey) params.set('prefixes', ICON_GROUPS[groupKey].packs.filter(canSee).join(','))
    // NO `prefixes` FOR PRO, and that is not an oversight. An unscoped search
    // reaches every set Iconify carries, not only our twenty-five, and a Pro
    // visitor has always had that — narrowing it here to "our list" would be
    // taking a capability away in the name of a gate that does not apply to
    // them. Every narrower tier is scoped to exactly what it may browse.
    else if (tier !== 'paid') params.set('prefixes', allowedPacks.join(','))
    // Keep the shared synonym/plural/correction path and its scope/query cache.
    // Its literal request now holds the concept expansion; a single-term query
    // still makes exactly the requests the shared helper made before.
    let terms = []
    let literalQuery = ''
    let lists = null
    const scopeKey = `lib|${params.toString()}`
    const pendingTerms = new Map()
    const fetchTerm = (term) => {
      const key = term.toLowerCase()
      if (pendingTerms.has(key)) return pendingTerms.get(key)
      const askParams = new URLSearchParams(params)
      askParams.set('query', term)
      askParams.set('limit', String(API_LIMIT))
      const pending = fetchWithFallback(`/search?${askParams.toString()}`)
        .then(r => r.json())
        .then(d => (Array.isArray(d?.icons) ? d.icons : []))
      pendingTerms.set(key, pending)
      return pending
    }
    const fetchIds = (words) => {
      if (terms.length > 1 && words === literalQuery) {
        // Only the literal term is required: its failure fails the search. A stem that
        // fails (a rate limit under the burst) is dropped and the rest still answer.
        const [literal, ...stems] = terms
        return Promise.all([fetchTerm(literal), Promise.allSettled(stems.map(fetchTerm))])
          // A related word brings only names it is really in: `paw` is asked for with pet, not pawn.
          .then(([first, rest]) => [...new Set([first, ...rest.map((r, i) => (r.status === 'fulfilled'
            ? r.value.filter(id => holdsSynonym(id, tokenise(stems[i]), tokenise(literal), lists?.known)) : []))].flat())])
      }
      return fetchTerm(words).then(answer => [...new Set(answer)])
    }
    lexiconSoon()
      .then((lexicon) => {
        if (rid !== reqId.current) return null
        // Misspelt words are asked for as the words meant; the box keeps what was typed.
        lists = lexicon
        const plan = planSearch(q, lexicon)
        literalQuery = plan.query
        terms = expandQuery(plan.query === tokenise(q).join(' ') ? q : plan.query).terms
        return searchIcons({ query: q, scopeKey, fetchIds, packOrder: ALL_PACKS, packs: (params.get('prefix') ?? params.get('prefixes'))?.split(',') ?? null, lexicon })
      })
      .then((answer) => {
        if (!answer || rid !== reqId.current) return
        const { ids, query: read } = answer
        cdnOk.current = true
        // The word lists came too late to read the search with: if they read it another way, search again.
        if (!lists) {
          loadLexicon().then((late) => {
            if (late && rid === reqId.current && planSearch(q, late).query !== read) doSearch(q, scope)
          })
        }
        if (read !== tokenise(q).join(' ')) setSearchRead({ query: q, word: read })
        probeLockedMatches(read === tokenise(q).join(' ') ? q : read, packFilter, groupKey, ids, rid)
        if (!ids.length) { noMatch(); return }
        // THE SECOND CHECK, on the way back. `prefixes` above is a request the
        // API is asked to honour; this is the one we enforce. A proxy that drops
        // the parameter, a future API that widens it, a cached answer from a
        // wider scope — none of them can put a gated pack into the grid, because
        // the filter is applied to what ARRIVED rather than to what was asked
        // for. Same reasoning as the SANITISE_KEYS whitelist in lockedPreview.js:
        // the gate is the filter, the request is only a convenience.
        const matches = ids
          .map(id => { const [p, n] = id.split(':'); return { id, pack: p, name: n, cdn: true } })
          .filter(ic => canSee(ic.pack))
          // A pack's Pro-only icons (Carbon's logo-*) are left out for everyone below Pro.
          .filter(ic => canSeeIcon(ic.pack, ic.name, tier))
          // An unscoped Pro search can name an animated set. Its glyphs only load
          // through the server's Pro check, so a direct hit is left out of this list.
          .filter(ic => !isAnimatedPack(ic.pack))
        const searchWeight = drawnWeight(groupKey, weightRef.current)
        const eligible = matches.filter(ic => matchesSearchWeight(ic.pack, ic.name, searchWeight, matchesWeight))
        const glyphs = collapseGlyphs(eligible.map(ic => ic.id), searchWeight, matches.map(ic => ic.id))
        const collapsed = glyphs.map(ic => ic.id)
        // Best match ordering applies across packs only. A group or pack-filtered search keeps the
        // order searchIcons built.
        const ranked = !groupKey && !packFilter
          ? rankIcons(collapsed, { concept: expandQuery(read).concept, query: read, copyCounts: readIconSearchCopyCounts() })
          : collapsed
        const byId = new Map(glyphs.map(glyph => {
          const [pack, name] = glyph.id.split(':')
          return [glyph.id, { ...glyph, pack, name, cdn: true }]
        }))
        const ordered = ranked.map(id => byId.get(id))
        const items = groupKey
          ? orderIconsByPack(capList(ordered), ICON_GROUPS[groupKey].packs)
          : capList(ordered)
        if (!items.length) { noMatch(); return }
        setIcons(items)
        setVisible(PAGE_SIZE)
        setLoading(false)
      })
      .catch(() => {
        if (rid !== reqId.current) return
        cdnOk.current = false
        setLoadError(true)
        renderLocal(q, packFilter)
      })
  }, [renderLocal, browsePack, browseGroup, browseAll, searchLogos, probeLockedMatches, canSee, capList, needFor, refuseScope, failAnimatedScope, tier, allowedPacks])

  // Consume the homepage draft on commit — see the `selected` initialiser above.
  useEffect(() => { consumeIconDraft() }, [])

  // Tell the masthead whether the grid under it is the CATALOGUE or the
  // built-in fallback. IconEmojiLibrary's status pill used to read
  // navigator.onLine alone, so with every Iconify host refusing (429/403)
  // it said "Live library connected" in green directly
  // above the notice saying the icon service could not be reached. `loadError`
  // is the same flag that renders that notice, so the pill and the notice can
  // never disagree again. Reported through a callback rather than lifted,
  // because the fetch lifecycle (reqId, cdnOk, the retry ref) lives here.
  useEffect(() => { onCatalogue?.(loadError ? 'fallback' : 'live') }, [loadError, onCatalogue])

  // The licence rows for every set on screen, reported up to the footer's notice.
  // UNCONDITIONAL, on purpose: the saved and recently-copied grids under My
  // Icons are the same third-party glyphs under another heading, the Recent rail
  // sits above every state including the gated one, and the offline grid is
  // Lucide, Tabler, Iconoir, Heroicons and Simple Icons. There is no state of
  // this page that shows somebody else's work and owes nothing, so no condition
  // gates this report. It runs after every render because a set's licence can
  // arrive from the registry after its icons are on screen; the signature check
  // keeps the parent from re-rendering unless a row actually changed.
  const creditSig = useRef('')
  useEffect(() => {
    if (!onCredits) return
    const rows = creditRows(packsOnScreen(icons, recents), liveCredit)
    const sig = JSON.stringify(rows)
    if (sig === creditSig.current) return
    creditSig.current = sig
    onCredits(rows)
  })

  // The animated-icon cache drops any answer that lands while the viewer is not
  // on Pro, so it has to hear the tier before the browse effects below ask for
  // anything. Effects run in the order written: this one stays above them.
  useEffect(() => { setAnimatedTier(tier) }, [tier])

  // Initial load: every pack this viewer may browse, so the grid shows the
  // breadth they actually have on first paint.
  //
  // `authLoading` is the one thing held for — see the note at the top of this
  // component. The skeleton the grid already draws covers the wait, which is a
  // local read of the persisted session rather than a round trip.
  useEffect(() => {
    if (didInit.current || authLoading) return
    didInit.current = true
    lastTier.current = tier
    // Call browseAll directly — not via setTimeout. A deferred timer gets
    // cancelled by this effect's StrictMode cleanup before it can fire, and the
    // didInit guard then blocks the remount from rescheduling, so the initial
    // browse never runs (grid stuck on skeletons). browseAll dedupes via reqId.
    // A category or style in the URL opens that scope (a signed-out viewer meets its wall, as a locked pack does).
    // A search in the URL (a reload, or Back) runs again in the same scope.
    if (urlStart.q.trim()) { preloadIconLexicon(); doSearch(urlStart.q, { pack: urlStart.pack, group: urlStart.group }) }
    else if (urlStart.pack) browsePack(urlStart.pack, urlStart.group)
    else if (urlStart.group) browseGroup(urlStart.group)
    else browseAll()
  }, [browseAll, browsePack, browseGroup, doSearch, urlStart, authLoading, tier])

  /* ── WHEN ENTITLEMENT CHANGES UNDER A LIVE PAGE ──────────────────────────
     Signing in, signing out and the billing snapshot landing all move the tier
     without a navigation, and the grid must follow — otherwise a visitor who
     signs in from the wall's own button watches the wall stay put, which reads
     as the button not working.

     It re-runs the CURRENT scope rather than resetting to "All packs": the
     whole point of signing in at the Simple Icons wall is to see Simple Icons,
     and `pack` still holds it. Same shape as handleClearSearch, for the same
     reason — these four lines are the one place that knows how to restore a
     listing from the filter state.

     A narrowing tier (sign-out, a lapsed subscription) goes through exactly the
     same path, and lands on the wall instead of the grid because the browse
     functions ask the table again. Nothing needs to know which direction it
     moved. */
  useEffect(() => {
    if (!didInit.current || lastTier.current === tier) return
    lastTier.current = tier
    // Leaving Pro (sign-out, a lapsed plan) drops the animated sets' listing and glyphs.
    if (tier !== 'paid') forgetAnimatedSets()
    // An icon opened under the old tier closes if the new one cannot see it.
    if (selected?.cdn && !canSeeIcon(selected.pack, selected.name, tier)) setSelected(null)
    if (source === 'custom') browseCustom()
    else if (query.trim().length >= 2) doSearch(query, { pack, group })
    else if (pack) browsePack(pack, group)
    else if (group) browseGroup(group)
    else browseAll()
    // The scope is READ here, not depended on: this effect fires on a tier
    // change and on nothing else. Adding pack/group/query to the array would
    // re-browse on every keystroke, which is what the debounce exists to stop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tier])

  // Infinite scroll — reveal another page as the sentinel comes into view. The
  // `visible` dep makes the observer reconnect after each reveal so it keeps
  // draining while the sentinel stays inside the rootMargin (fixes the stall).
  //
  // A page is revealed REVEAL_CHUNK cells per frame, not all 120 in one commit:
  // mounting a whole page at once was one 65-95 ms task on a phone. The chain of
  // frames lives in a ref because each chunk changes `visible`, which re-runs the
  // effect below; its cleanup must not cancel the chain it is part of.
  //
  // `icons` itself is a dependency, not just its length: a replaced listing of
  // the same length ends the chain (the effect after this one) and must also
  // start a fresh observer. An observer only reports when the sentinel's
  // visibility changes, but a new one always reports once on observe(), so the
  // reveal restarts from the current `visible` instead of waiting for a scroll.
  //
  // THE SCROLL NEVER STOPS LOADING while the list has more: there is no page cap. What keeps a long scroll cheap is
  // that each page still arrives REVEAL_CHUNK cells per frame, and that the cells far above the window are swapped
  // for height-only ghosts (see `win` below), so the mounted cell count stays bounded however far the list runs.
  // The footer under a list this long is reached by the "Skip to the footer" link above the grid, not by scrolling.
  //
  // `visible` and `icons.length` are read through refs, not the closure. An
  // observer callback can already be queued when the last chunk lands, and it
  // still holds the revealPage built for the render before it: it would start a
  // second page from a stale count. The refs always hold the latest count, so a
  // late callback starts from where the reveal really is. They are written in
  // render so a stale passive effect can never move them back.
  const revealRef = useRef(0)
  const visibleRef = useRef(visible)
  const totalRef = useRef(icons.length)
  visibleRef.current = visible
  totalRef.current = icons.length
  const revealPage = useCallback(() => {
    if (revealRef.current) return
    const from = visibleRef.current
    const target = Math.min(from + PAGE_SIZE, totalRef.current)
    if (target <= from) return
    let upTo = from
    const step = () => {
      revealRef.current = 0
      upTo = Math.min(upTo + REVEAL_CHUNK, target)
      visibleRef.current = upTo
      setVisible(upTo)
      if (upTo < target) revealRef.current = requestAnimationFrame(step)
    }
    step()
  }, [])
  useEffect(() => {
    const el = sentinelRef.current
    if (!el) return
    // The LAST entry is the sentinel's state now. A browser queues one entry per frame and hands them over
    // together, oldest first, when the main thread was busy; acting on the first would take a stale "not on
    // screen" for the answer and leave the sentinel in view with nothing to move it on.
    const obs = new IntersectionObserver((entries) => {
      if (entries[entries.length - 1]?.isIntersecting) revealPage()
    }, { rootMargin: '600px' })
    obs.observe(el)
    return () => obs.disconnect()
  }, [icons, visible, revealPage])
  // A new listing (or leaving the page) ends any page still being revealed.
  useEffect(() => () => { cancelAnimationFrame(revealRef.current); revealRef.current = 0 }, [icons])

  const debounceSearch = useCallback((q, scope) => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => doSearch(q, scope), 300)
  }, [doSearch])

  // Takes the value, not the event: LibrarySearch hands its `onChange` a string,
  // and adapting at the call site with a fake `{ target: { value } }` would be a
  // shim nobody could read.
  //
  // An EMPTY value routes to handleClearSearch rather than through the debounce.
  // The shared field's own clear button calls onChange('') like any other edit,
  // and clearing has to do more than empty the box: cancel the in-flight
  // debounced search, then restore whichever listing was being browsed. Letting
  // '' fall through would leave a search running against nothing and strand the
  // user on the last result set.
  const handleQueryChange = (next) => {
    if (!next) { handleClearSearch(); return }
    // The synonym and spelling lists are a separate chunk; typing starts loading them.
    preloadIconLexicon()
    setQuery(next)
    debounceSearch(next, { pack, group })
  }

  // Keys in the search field. Enter searches now instead of waiting out the debounce.
  // Escape clears the field, or leaves it when it is already empty. It is handled here
  // rather than left to the browser, because only some browsers clear a search field on Escape.
  const handleSearchKeyDown = (event) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      const q = event.currentTarget.value.trim()
      if (!q) return
      clearTimeout(timer.current)
      doSearch(q, { pack, group })
    } else if (event.key === 'Escape') {
      event.preventDefault()
      if (event.currentTarget.value) handleClearSearch()
      else event.currentTarget.blur()
    }
  }

  // The "Search “house” instead" button of the empty state. Runs the other word
  // at once, in the scope already chosen, with no debounce: it is a press, not
  // typing.
  const handleTrySynonym = (word) => {
    clearTimeout(timer.current)
    setQuery(word)
    doSearch(word, { pack, group })
  }

  // From the nothing-found block, whose button goes away with it: focus moves to the search field.
  const clearFromEmpty = () => { handleClearSearch(); searchInputRef.current?.focus({ preventScroll: true }) }

  const handleClearSearch = () => {
    setQuery('')
    clearTimeout(timer.current)
    if (source === 'custom') browseCustom()
    else if (pack) browsePack(pack, group)
    else if (group) browseGroup(group)
    else browseAll()
  }

  // My icons is one toggle. Pressing it opens the local store; pressing it again
  // returns to All packs (weight kept, query and group cleared) rather than to
  // wherever the visitor was before.
  const handleMineToggle = () => {
    clearTimeout(timer.current)
    setQuery('')
    if (source === 'custom') browseAll('chip')
    else browseCustom()
  }

  // Search text, pack and collection chip are three independent filters that
  // compose — changing one never clears the others (My Icons excepted: it's a
  // local store, not a CDN scope).
  const handlePackChange = (p) => {
    clearTimeout(timer.current)
    const nextPack = p === 'all' ? '' : p
    // A pack the category cannot hold (Logo.dev is in none) returns the control to All, so the grid never answers
    // a different question from the one on screen.
    const allowed = categoryPacks(category)
    const leaves = !!(nextPack && allowed && !allowed.includes(nextPack))
    const nextCategory = leaves ? 'all' : category
    let nextGroup = leaves ? null : group
    // A Coloured type that does not hold the pack gives way to Coloured as a whole.
    if (nextCategory === 'coloured' && nextPack && !ICON_GROUPS[nextGroup]?.packs.includes(nextPack)) nextGroup = 'coloured'
    chooseCategory(nextCategory); setGroup(nextGroup); setPack(nextPack)
    // A pack that does not draw the chosen weight puts it back to Regular, so
    // the grid shows the pack rather than an empty answer to a question the
    // visitor asked of a different pack. Outside All the weight is only remembered, so it is left alone.
    if (nextCategory === 'all' && weightRef.current !== 'regular' && nextPack && !weightPacks(weightRef.current).includes(nextPack)) {
      weightRef.current = 'regular'
      setWeight('regular')
    }
    runScope(nextPack, nextGroup)
  }

  // Which weights the current scope can honour, and why not when it cannot.
  // "All packs" can show a weight when any pack the viewer may browse draws
  // it; a pack or group only when a pack within that scope does.
  const weightState = (w) => {
    const collection = ICON_GROUPS[group]
    const scope = collection
      ? collection.packs.filter((p) => allowedPacks.includes(p) && (!pack || p === pack))
      : pack && pack !== 'custom' ? [pack] : allowedPacks
    if (collection && !scope.some((p) => Object.values(WEIGHT_RULES).some((rules) => p in rules))) {
      return { ok: false, why: 'These icons come in one style' }
    }
    if (w === 'regular') return { ok: true }
    const drawn = weightPacks(w)
    const ok = scope.some((p) => drawn.includes(p))
    const who = drawn.map((p) => WEIGHT_PACK_NAMES[p]).join(', ')
    const label = ICON_WEIGHTS.find((x) => x.id === w).label
    // `say` is the visible line; `why` stays the chip's accessible name and tooltip.
    const alone = !collection && pack && pack !== 'custom'
    return {
      ok,
      why: ok ? (pack ? '' : `Drawn by ${who}`) : `${label} is drawn by ${who} only`,
      say: ok ? '' : alone ? `This pack has no ${label} weight.` : `${label} is drawn by ${who} only.`,
    }
  }
  // Run the scope the filter state now describes: a search when there is a query, else the pack, the group or All.
  // Collections browse original artwork without replacing the stored weight.
  const runScope = (nextPack, nextGroup) => {
    if (query.trim().length >= 2) doSearch(query, { pack: nextPack, group: nextGroup })
    else if (nextPack) browsePack(nextPack, nextGroup, 'chip')
    else if (nextGroup) browseGroup(nextGroup, 'chip')
    else browseAll('chip')
  }

  // The category control (All, Coloured, Animated, Editable). The search text is kept; the weight chosen in All is
  // remembered (weightRef is left alone) and comes back with All; the style choice inside the category starts empty.
  // The current pack stays when the new category can hold it, otherwise the scope goes to "All packs".
  const handleCategory = (next) => {
    // Pressing the pressed category (not All) turns it off, back to All.
    if (next === category) { if (next !== 'all') handleCategory('all'); return }
    clearTimeout(timer.current)
    const allowed = categoryPacks(next)
    let nextPack = pack && pack !== 'custom' && (!allowed || allowed.includes(pack)) ? pack : ''
    // Back in All, a pack that does not draw the remembered weight would answer a different question than the bar asks.
    if (next === 'all' && nextPack && weightRef.current !== 'regular' && !weightPacks(weightRef.current).includes(nextPack)) nextPack = ''
    const nextGroup = next === 'all' ? null : next
    chooseCategory(next); setGroup(nextGroup); setPack(nextPack)
    runScope(nextPack, nextGroup)
  }

  const handleIconClick = (icon) => {
    // Brand logos are raster (PNG/WebP) from Logo.dev, so they can't be edited in
    // the SVG customizer — clicking copies the high-res image URL instead.
    if (icon.logo) {
      trackIconCopy('logodev', icon.name)
      onCopy?.(logodevUrl(icon.ref, 512))
      return
    }
    noteEditorOpener(icon)
    setAddMode(false)
    setSelected(icon)
  }

  const handleAddIcon = () => {
    noteEditorOpener(null)
    setSelected(null)
    setAddMode(true)
  }

  const handleCloseCustomizer = useCallback(() => {
    setSelected(null)
    setAddMode(false)
    setRecents(getRecentIcons())
    if (source === 'custom') browseCustom()
  }, [source, browseCustom])

  // Clear-all for the two My Icons sections. Saved (custom) is Pro-only and wipes
  // the store; Recently copied is available to everyone and wipes the recents.
  const handleClearCustom = useCallback(() => {
    const before = readCustomIcons()
    if (!before.length || !writeCustomIcons([])) return
    setIcons([])
    // Undo puts the cleared icons back, keeping anything saved since. The sync layer sees the
    // store change like any other write, so the account copy follows.
    const undo = () => {
      const now = readCustomIcons()
      const have = new Set(now.map(r => r.key))
      if (!writeCustomIcons([...now, ...before.filter(r => !have.has(r.key))])) return
      window.dispatchEvent(new CustomEvent('vs-local-change'))
      if (sourceRef.current === 'custom') browseCustom()
    }
    toastCleared(before.length, 'saved icon', undo)
  }, [browseCustom])

  const handleClearRecents = useCallback(() => {
    const before = getRecentIcons()
    if (!before.length) return
    clearRecentIcons()
    setRecents([])
    // Undo puts the cleared icons back, in front of anything copied since.
    const undo = () => { restoreRecentIcons(before); setRecents(getRecentIcons()) }
    toastCleared(before.length, 'recent icon', undo)
  }, [])

  // The dropdown reflects the PACK filter only — an active chip leaves it on
  // "All packs" so the two filters read as independent.
  const selectValue = pack || 'all'

  const groupHeads = source === 'group' && sort !== 'az' && sort !== 'za'
  // Trim the displayed list before windowing so ghost indexes still count the
  // cells actually rendered. A newly reached pack gets at least one whole row.
  // The layout effect measures even an empty grid before the first paint.
  const shown = useMemo(() => {
    if (!groupHeads) return icons.slice(0, visible)
    if (!gridCols) return []
    const preview = []
    for (let start = 0; start < icons.length && start < visible;) {
      const p = packOf(icons[start])
      let end = start + 1
      while (end < icons.length && packOf(icons[end]) === p) end++
      const available = end - start
      const previewCount = Math.min(available, visible - start)
      const count = Math.min(available, Math.max(gridCols, Math.floor(previewCount / gridCols) * gridCols))
      preview.push(...icons.slice(start, start + count))
      start = end
    }
    return preview
  }, [groupHeads, icons, visible, gridCols])
  const hasMore = visible < icons.length
  const isMyIcons = source === 'custom'
  // Add icon lives on the My icons view, where the icons it makes are kept:
  // beside the Saved heading and under the empty state.
  const addIconButton = (
    <button type="button" className="ig-addbtn" onClick={handleAddIcon}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
      <span className="ig-addbtn-label">Add icon</span>
    </button>
  )

  /* ── MY ICONS IS NOT GATED. THE RECENT RAIL IS A DIFFERENT THING. ────────
     The SAVED half of My Icons carries each icon's own markup in the record
     (`icon.svg`) — it is the visitor's work, it asks the network for nothing,
     and no tier is consulted for it anywhere in this file. That is the rule the
     brief sets and it is kept literally.

     `recents` is not that. It is a list of REFERENCES — pack plus name — held
     in localStorage, which outlives a sign-out and a lapsed subscription. A
     reference to a pack the viewer can no longer browse cannot be drawn: the
     batch loader (correctly) refuses to fetch it, so the cell would sit on its
     `ig-glyph-wait` placeholder for ever. A permanent skeleton is the single
     worst outcome available here — it is the "cell that failed to load" this
     file has twice been fixed for — so the reference is dropped instead.
     Nothing of the visitor's is destroyed: recentIcons.js still holds it, and
     it reappears the moment the tier does. */
  // A built-in entry's fill is re-read from the built-in set (not the flag saved
  // with it), so an outline-only glyph is never drawn as a solid wedge.
  const visibleRecents = useMemo(
    () => recents
      .filter(r => !r.cdn || canSeeIcon(r.pack, r.name, tier))
      .map(r => (r.cdn ? r : { ...r, filled: recentIsFilled(r, builtin.icons) })),
    [recents, tier, builtin],
  )

  // Batch in the markup for whatever the grid is about to draw. Demand-driven:
  // the effect re-runs when `shown` grows (the sentinel raises `visible`) or the
  // browse changes, and `GLYPH_ASKED` means a pack is only ever asked for the
  // names it has not already been asked for. `glyphTick` exists to re-render
  // once a tranche lands — the caches are plain module Maps, so nothing else
  // would tell React the cells can paint.
  const [glyphTick, setGlyphTick] = useState(0)
  // Bumped once a failed pack's cool-down is over, so the effect below runs again
  // without waiting for a scroll. See GLYPH_RETRY_MAX.
  const [retryTick, setRetryTick] = useState(0)
  // MOUNTED, NOT PER-RUN. An `alive` flag cleared by this effect's own cleanup
  // looks like the right way to drop a stale response, and here it silently ate
  // every glyph on the page. `browseAll` appends a pack at a time, so `icons`
  // changes ~25 times during one load; each change re-ran this effect and its
  // cleanup cancelled the tick for the request still in flight. The bodies
  // landed in the cache, the names stayed marked as asked so nothing re-fetched
  // them, and no re-render was ever triggered — MEASURED at 127.0.0.1:5199 on
  // the first build of this change: 120 cells, 120 placeholders, 0 images, two
  // lucide batches both HTTP 200. A resolved tranche is never stale — the cache
  // is module-level and the markup is as good on run 25 as on run 1 — so the
  // only thing worth guarding is the component actually still being mounted.
  //
  // SET IT ON THE WAY IN, NOT JUST ON THE WAY OUT. `useRef(true)` plus a
  // cleanup that clears it is the shape everyone writes, and under StrictMode
  // it is wrong in exactly the way that is hardest to see: React mounts, runs
  // the cleanup against the simulated unmount, then mounts again — so the ref
  // is false for the whole real lifetime of the component and nothing ever sets
  // it back. MEASURED here: 120 lucide bodies in the cache, all 120 visible
  // cells wanting one of them, and not a single <img>, because every
  // `setGlyphTick` was skipped by a guard that thought the page had gone.
  const mountedRef = useRef(true)
  const retryTimerRef = useRef(0)
  // The wake-up for batches held back by a running back-off; separate from the
  // failed-batch timer so neither pushes the other later.
  const heldTimerRef = useRef(0)
  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false; clearTimeout(retryTimerRef.current); clearTimeout(heldTimerRef.current) }
  }, [])
  // `icons` and `visible`, NOT `shown`. `shown` is a fresh array on every render,
  // so depending on it re-runs this body for every unrelated state change in the
  // page — the customizer opening, a slider moving, a toast. It would be
  // harmless (the asked-set short-circuits it) but it would walk 120 icons each
  // time to decide it had nothing to do.
  useEffect(() => {
    // The refused state already owns the screen and is showing built-in icons;
    // asking again here would be the retry button's job, not a render's.
    if (cdnOk.current === false) return
    // COLLAPSE THE PROGRESSIVE LOAD INTO ONE PASS. `browseAll` sets `icons` once
    // per pack as each /collection resolves, so without this the first seconds
    // of a load would batch the 120 lucide icons that briefly fill the grid,
    // then batch again for the mixed set that replaces them — measured as 2
    // wasted requests for names nobody was looking at any more. One frame's
    // worth of settling is under the network round trip that follows it.
    const t = setTimeout(() => {
      // Each pack's full listing, in order: the tranches are cut from this, by
      // position, so an icon always belongs to the same request (see
      // glyphChunkPlan). Only icons the viewer may see are listed.
      const lists = new Map()
      const listed = new Set()
      for (const icon of icons) {
        if (!icon.cdn || icon.custom || icon.logo || isAnimatedPack(icon.pack)) continue
        if (!canSee(icon.pack) || !canSeeIcon(icon.pack, icon.name, tier)) continue
        const key = svgKey(icon.pack, icon.name)
        if (listed.has(key)) continue
        listed.add(key)
        if (!lists.has(icon.pack)) lists.set(icon.pack, [])
        lists.get(icon.pack).push(icon.name)
      }
      const refs = []
      // The Recent rail is drawn from a separate list that is never part of
      // `icons`, so it has to be named here or its glyphs would wait forever.
      // One page AHEAD of what is drawn, so the markup for the next page is
      // usually cached before infinite scroll appends it and each new cell
      // renders once, with its glyph, instead of once empty and again on arrival.
      for (const icon of [...icons.slice(0, visible + PAGE_SIZE), ...recents]) {
        if (!icon.cdn || icon.custom || icon.logo) continue
        // THE LAST LINE OF DEFENCE, and the only one that is unconditional.
        // Every browse path above already refuses to put a gated pack into
        // `icons`, so in a correct build this never fires. It is here because
        // this is the single function in the file that turns a pack name into a
        // request to api.iconify.design, and a gate that lives only in the four
        // callers is a gate a fifth caller can walk around. The Recent rail is
        // the concrete case: it is drawn from a DIFFERENT list, kept in
        // localStorage, which survives signing out — so a viewer who was Pro
        // yesterday has simple-icons names in there today, and without this
        // line the rail would fetch them.
        if (!canSee(icon.pack) || !canSeeIcon(icon.pack, icon.name, tier)) continue
        // Only a cell that still needs its markup sends a request. The request
        // that covers it is the whole chunk, though, not just this cell.
        const key = svgKey(icon.pack, icon.name)
        // A name the server would refuse is never sent: one such name fails its whole batch.
        if (isAnimatedPack(icon.pack) && !isAnimatedName(icon.name)) { GLYPH_MISSING.add(key); continue }
        if (GLYPH_BODY.has(key)) continue
        // A pack that just failed waits out its cool-down; a name that has
        // failed GLYPH_RETRY_MAX + 1 times is left alone for the session.
        if (Date.now() < (GLYPH_RETRY_AFTER.get(icon.pack) || 0)) continue
        if ((GLYPH_FAILS.get(key) || 0) > GLYPH_RETRY_MAX) continue
        if (askedFor(icon.pack).has(icon.name)) continue
        refs.push({ pack: icon.pack, name: icon.name })
      }
      // The animated sets are asked in their own batch size, straight from the
      // cells that need them: the server route is not cached like the public host.
      const wanted = []
      const plainRefs = []
      const animatedNames = new Map()
      for (const ref of refs) {
        if (!isAnimatedPack(ref.pack)) { plainRefs.push(ref); continue }
        if (!animatedNames.has(ref.pack)) animatedNames.set(ref.pack, [])
        animatedNames.get(ref.pack).push(ref.name)
      }
      for (const chunk of glyphChunkPlan(lists, plainRefs)) wanted.push(chunk)
      for (const [pack, names] of animatedNames) {
        for (let i = 0; i < names.length; i += ANIMATED_BATCH) wanted.push({ pack, names: names.slice(i, i + ANIMATED_BATCH) })
      }
      if (!wanted.length) return
      for (const { pack, names } of wanted) {
        const asked = askedFor(pack)
        for (const n of names) asked.add(n)
      }
      const jobs = wanted.map((chunk) => ({ pack: chunk.pack, names: chunk.names, done: loadGlyphBatchOutcome(chunk.pack, chunk.names) }))
      Promise.all(jobs.map(j => j.done)).then((results) => {
        if (!mountedRef.current) return
        setGlyphTick(n => n + 1)
        // EVERY request refused is the service refusing, not an icon missing.
        // A partial failure keeps the cells whose bodies did arrive, and hands
        // the failed batches' names back so a bounded retry can fill the rest.
        // A RETRY run that fails is a partial failure too, however many jobs it
        // held: one flag pack timing out twice must not swap the whole grid for
        // the built-in set, so only a first-time total refusal raises the notice.
        // A batch held back by a running back-off was never sent, so it counts as
        // refused for the notice but not as a failed try.
        const isHeld = (r) => r.kind === 'held'
        const allRefused = results.length > 0 && results.every(r => !r.ok)
        const isRetryRun = jobs.every(j => j.names.some(n => GLYPH_FAILS.has(svgKey(j.pack, n))))
        // An animated set failing says nothing about the icon service the other
        // packs use, so a refusal made up only of animated batches never counts
        // as the service refusing (and never sets cdnOk).
        const animatedOnly = jobs.every(j => isAnimatedPack(j.pack))
        const refusing = allRefused && !isRetryRun && !animatedOnly
        // A failure that belongs to the viewer's session or plan is neither a
        // retry candidate (waiting will not fix it) nor an outage.
        const scoped = (i) => !results[i].ok && isPackScopedFailure(results[i].kind)
        // Names that were never answered must not stay marked as asked, or a
        // later pass (the retry button, a scroll) would find nothing to request.
        const forgetAsked = (job) => { const asked = askedFor(job.pack); for (const n of job.names) asked.delete(n) }
        const animatedOutage = animatedOnly && allRefused && !isRetryRun && results.every(r => r.kind === 'transient')
        if (results.some(r => !r.ok) && !refusing && !animatedOutage) {
          let retry = false
          let heldFor = 0
          jobs.forEach((job, i) => {
            if (results[i].ok) return
            if (scoped(i)) { forgetAsked(job); return }
            if (isHeld(results[i])) {
              // Ask again when the back-off ends, with no failure recorded:
              // GLYPH_FAILS only counts requests Iconify actually answered badly.
              forgetAsked(job)
              const end = results[i].heldUntil || Date.now() + GLYPH_RETRY_MS
              GLYPH_RETRY_AFTER.set(job.pack, end)
              heldFor = Math.max(heldFor, end - Date.now())
              return
            }
            const asked = askedFor(job.pack)
            for (const n of job.names) {
              asked.delete(n)
              const key = svgKey(job.pack, n)
              const fails = (GLYPH_FAILS.get(key) || 0) + 1
              GLYPH_FAILS.set(key, fails)
              if (fails <= GLYPH_RETRY_MAX) retry = true
              else GLYPH_MISSING.add(key)
            }
            GLYPH_RETRY_AFTER.set(job.pack, Date.now() + GLYPH_RETRY_MS)
          })
          if (retry) {
            clearTimeout(retryTimerRef.current)
            retryTimerRef.current = setTimeout(() => { if (mountedRef.current) setRetryTick(n => n + 1) }, GLYPH_RETRY_MS + 50)
          }
          if (heldFor > 0) {
            clearTimeout(heldTimerRef.current)
            heldTimerRef.current = setTimeout(() => { if (mountedRef.current) setRetryTick(n => n + 1) }, heldFor + 50)
          }
          // 'forbidden' wins over 'auth': it is the one a retry cannot fix.
          const kinds = results.filter((r, i) => scoped(i) && r.kind !== 'stale').map(r => r.kind)
          if (kinds.length) setAnimatedNotice(kinds.includes('forbidden') ? 'forbidden' : 'auth')
        }
        if (animatedOutage) {
          jobs.forEach(forgetAsked)
          setLoadError(true)
          renderLocal('', jobs[0].pack)
        }
        if (refusing) {
          for (const { pack, names } of wanted) {
            const asked = askedFor(pack)
            for (const n of names) asked.delete(n)
          }
          cdnOk.current = false
          setLoadError(true)
          renderLocal('', '')
        }
      })
    }, 120)
    return () => clearTimeout(t)
  }, [icons, visible, recents, renderLocal, canSee, tier, retryTick])

  // The one read of `glyphTick`. The caches above are module-level Maps, so a
  // tranche landing changes nothing React can see; tying this callback's
  // identity to the counter is what lets a cell that first rendered blank
  // repaint with its markup.
  const glyphSrc = useCallback(
    (pack, name) => glyphSymbolRef(pack, name) || glyphDataUri(pack, name),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [glyphTick]
  )
  // `!loadError` WAS TOO STRONG, AND IT PUT BACK THE SILENCE THE EMPTY STATE
  // BELOW WAS ADDED TO END.
  //
  // The guard is right for one case: the catalogue could not be fetched and
  // there is nothing to search, where "No icons match" would blame the user's
  // word for the network's failure. But a load error does not mean an empty
  // page here — the surface falls back to 120 built-in icons and says so in the
  // notice above the grid. Searching those is an ordinary thing to do, and when
  // the word matches none of them the grid empties on the SEARCH's account, not
  // the service's.
  //
  // MEASURED at 1280 and 390, light, with the icon service
  // unreachable: `.ig` held 120 cells, typing "zzzqqqxyz" took it to 0, the
  // grid became `display:none`, and the ONLY live region left on the page was
  // the stale "Couldn't reach the icon service" notice. No empty state, no
  // count, nothing announced — a blank page under a banner about a different
  // problem. Typing "arrow" brought back 10, so the search was working fine.
  //
  // So the suppression now applies only while the user has not searched. With a
  // query the block below explains which of the two things went wrong, in the
  // sentence it already carries.
  //
  // THE SAME SILENCE WAS ALSO THERE FOR THE PACK AND COLLECTION
  // FILTERS, which is the half the fix above did not reach.
  //
  // The fallback set is 259 built-in icons and it does not cover every pack the
  // control offers. Measured at 1280 with the service unreachable, stepping
  // through all 24 selectable packs: 18 of them rendered an EMPTY GRID WITH NO
  // MESSAGE AT ALL — ph, mdi, material-symbols, solar, fa6-solid, bxs, logos,
  // devicon, skill-icons, circle-flags, flag, flagpack, cif, flat-color-icons,
  // twemoji, noto, fluent-emoji, openmoji. Only all, lucide, tabler, iconoir,
  // heroicons and simple-icons drew anything. Three quarters of that menu was a
  // control that appeared to do nothing, under a banner about a different
  // problem — the exact state the note above says this empty state exists to
  // end, reached by a different route.
  //
  // Narrowing to a pack or a collection is a user action, the same as typing,
  // so an empty result is an answer to it and deserves one. NO NEW SENTENCE:
  // the block below already carries "No icons to show — try another pack or
  // search." for the query-less case, which is exactly true here and blames
  // nobody. The outage notice stays above it and still explains the cause.
  //
  // AND NOT WHEN THE GRID IS EMPTY BECAUSE THE VIEWER MAY NOT HAVE
  // IT. "No icons to show — try another pack or search" is true of a pack that
  // holds nothing and false of one that holds thousands the visitor is not
  // entitled to; printing it over a gate would be the page blaming the
  // catalogue for a decision the product made. A gated scope has its own panel,
  // which says what it is and how to open it.
  const searchEmpty = !isMyIcons && !gated && !loading && !(teasePending && source === 'search') && icons.length === 0 && !animatedNotice
    && (!loadError || query.trim().length > 0 || !!pack || !!group)
  // The word the count names: the one meant, when what was typed was read as another.
  const searchedFor = searchRead && searchRead.query === query.trim() ? searchRead.word : query.trim()

  /* ── THE WALLS AND THE END BAND, AND WHICH ONE IS ON SCREEN ───────────────
     `gated` replaces the grid: the viewer asked for a set they may not have, so
     there is nothing to show and one thing to say.
     `endKind` picks the band that sits UNDER the grid: the viewer has everything
     they asked for, there is simply less of it, and the band says why. Signed
     out, it is the cap explanation plus a way in. Signed in on the free plan,
     it is an upgrade band shown only once the results have run out. Pro gets no
     band, and a gated scope never gets one (the wall is the whole answer). The
     rules live in endBandKind so they can be tested without rendering. */
  const endKind = endBandKind({
    tier, authLoading, planLoading: !planKnown, isMyIcons, gated, loading, resultCount: icons.length, hasMore,
  })
  /* A SEARCH THAT MATCHES MORE THAN THE VIEWER MAY OPEN SAYS SO, IN PLACE.
     `searchTease` counts the matches in sets above this viewer's tier. Where it
     is shown follows the page rather than adding a state of its own: instead of
     "No icons match" when the viewer's own sets hold nothing, under the grid once
     the results have run out (a free viewer's band is swapped for this more
     specific one), or inside the signed-out band that is already there. The
     summary is only read while the search is what is on screen, and `searchEmpty`
     is held back until auth and plan have settled, as endBandKind does, so a Pro
     viewer never sees the empty-state swap for a beat. */
  const teaseBand = searchTeaseBand({
    summary: source === 'search' ? searchTease : null,
    tier,
    endKind,
    searchEmpty: searchEmpty && !authLoading && planKnown,
  })
  useSearchEmpty('icons', source === 'search' && searchEmpty && teaseBand !== 'empty' && !loadError ? query : '')
  const teaseNeed = searchTeaseNeed(searchTease)
  const teaseWhere = searchTeaseWhere(searchTease)
  // A signed-out visitor on a Pro scope gets a log-in wall that says it is Pro (the
  // plans are the second link); a signed-in free viewer gets the Pro wall.
  const anonOnPro = !!gated && gated.need !== 'free' && tier === 'anon'
  const gateCopy = gated ? (gated.need === 'free' ? ICON_GATE_COPY.lockedFree : anonOnPro ? GATE_COPY_PRO_ANON : ICON_GATE_COPY.lockedPro) : null
  const gateSample = gated ? gateSampleKind({ category, group, pack }) : null
  const phone = useMediaQuery('(max-width: 640px)')
  const tablet = useMediaQuery('(max-width: 1099px)')
  const tinyPhone = useMediaQuery('(max-width: 359px)')
  const barMode = phone ? 'phone' : tablet ? 'tablet' : 'wide'

  // The bubble toolbar's facets, read off the scope state above (category, weight, group, pack). One applyScope
  // sets all four, then runs the scope once, so a facet that changes two of them never fetches twice.
  const applyScope = ({ category: nextCategory, weight: nextWeight, pack: nextPack, group: nextGroup }) => {
    clearTimeout(timer.current)
    chooseCategory(nextCategory); setGroup(nextGroup); setPack(nextPack)
    if (nextWeight !== weightRef.current) { weightRef.current = nextWeight; setWeight(nextWeight) }
    runScope(nextPack, nextGroup)
  }
  const lockOf = (packs) => (packs.some((p) => canSeePack(p, tier)) ? '' : packs.some((p) => tierOf(p) === 'free') ? 'Log in' : 'Pro')
  const keepPack = (packs) => (pack && pack !== 'custom' && (!packs || packs.includes(pack)) ? pack : '')

  const typeValue = category === 'animated' ? 'animated'
    : category === 'coloured' && (group === 'brands' || group === 'flags') ? group : 'any'
  const styleValue = category === 'coloured' && typeValue === 'any' ? 'colour' : category === 'all' && weight !== 'regular' ? weight : 'any'
  const savedOnly = isMyIcons ? 'Saved icons keep the style they were drawn in' : ''

  const handleStyle = (value) => {
    if (value === 'colour') {
      const keepType = typeValue === 'brands' || typeValue === 'flags'
      const nextGroup = keepType ? typeValue : 'coloured'
      applyScope({ category: 'coloured', weight: weightRef.current, pack: keepPack(ICON_GROUPS[nextGroup].packs), group: nextGroup })
    } else if (value === 'any') {
      // Any style leaves a Brands, Flags or Animated type alone; it only drops the weight and the Colour scope.
      if (typeValue !== 'any') applyScope({ category, weight: 'regular', pack, group })
      else applyScope({ category: 'all', weight: 'regular', pack: keepPack(null), group: null })
    } else {
      applyScope({ category: 'all', weight: value, pack: pack && weightPacks(value).includes(pack) ? pack : '', group: null })
    }
  }
  const styleOptions = [
    { value: 'any', label: 'Any style' },
    ...STYLE_WEIGHTS.map((o) => {
      // In All the scope in force decides (weightState); from another type the choice moves to All, so any pack the viewer may open counts.
      const state = category === 'all' ? weightState(o.value) : { ok: weightPacks(o.value).some((p) => allowedPacks.includes(p)), why: `${o.label} is drawn by ${weightPacks(o.value).map((p) => WEIGHT_PACK_NAMES[p]).join(', ')} only` }
      return { ...o, disabled: !!savedOnly || !state.ok, why: savedOnly || (state.ok ? '' : state.why) }
    }),
    { value: 'colour', label: 'Colour', mark: lockOf(ICON_GROUPS.coloured.packs) },
  ]

  const handleType = (value) => {
    if (value === 'any') {
      applyScope({ category: 'all', weight: weightRef.current, pack: keepPack(null), group: null })
    } else if (value === 'animated') {
      applyScope({ category: 'animated', weight: weightRef.current, pack: keepPack(ICON_GROUPS.animated.packs), group: 'animated' })
    } else {
      applyScope({ category: 'coloured', weight: weightRef.current, pack: keepPack(ICON_GROUPS[value].packs), group: value })
    }
  }
  const typeOptions = [
    { value: 'any', label: 'Any type' },
    { value: 'brands', label: 'Brands', mark: lockOf(ICON_GROUPS.brands.packs) },
    { value: 'flags', label: 'Flags', mark: lockOf(ICON_GROUPS.flags.packs) },
    { value: 'animated', label: 'Animated', mark: lockOf(ICON_GROUPS.animated.packs) },
  ]

  const packGroups = PACK_MENU.map((g) => {
    const marks = [...new Set(g.packs.map(([value]) => lockMark(value, tier)))]
    const uniform = marks.length === 1
    return { label: g.label, mark: uniform ? marks[0] : '', options: g.packs.map(([value, label]) => ({ value, label, mark: uniform ? '' : lockMark(value, tier) })) }
  })

  // Match my style: the pack and weight of the last 12 copies and edits that name one, when there are enough.
  const recentUses = useMemo(() => recents.filter((r) => r.cdn && r.pack).slice(0, 12), [recents])
  const myStyle = useMemo(() => {
    if (recentUses.length < MATCH_MIN_USES) return null
    const tally = new Map()
    for (const r of recentUses) {
      const key = `${r.pack}|${weightOfIcon(r.pack, r.name)}`
      tally.set(key, (tally.get(key) || 0) + 1)
    }
    const [best] = [...tally.entries()].sort((a, b) => b[1] - a[1])[0]
    const [bestPack, bestWeight] = best.split('|')
    const weightLabel = ICON_WEIGHTS.find((w) => w.id === bestWeight)?.label || ''
    return { pack: bestPack, weight: bestWeight, label: `${gridPackLabel(bestPack) || bestPack} ${weightLabel}`.trim() }
  }, [recentUses])
  const matchOn = !!matchStyle
  const matchControl = myStyle ? {
    on: matchOn,
    label: sort === 'recommended' ? myStyle.label : `${myStyle.label} (Best match only)`,
    onChange: (on) => setMatchStyle(on ? myStyle : null),
  } : null

  const sortList = useMemo(() => sortOptions(!!query.trim()), [query])
  const sortLabel = sortList.find((o) => o.value === sort)?.label || sortList[0].label
  const setCount = (styleValue !== 'any' ? 1 : 0) + (typeValue !== 'any' ? 1 : 0) + (category === 'editable' ? 1 : 0)
    + (pack ? 1 : 0) + (corners !== 'any' ? 1 : 0) + (matchOn ? 1 : 0)
  const moreCount = (pack ? 1 : 0) + (corners !== 'any' ? 1 : 0) + (matchOn ? 1 : 0)
  const handleClearAll = () => {
    setCorners('any'); setMatchStyle(null); setLibrarySort('recommended')
    applyScope({ category: 'all', weight: 'regular', pack: '', group: null })
  }
  const packName = pack ? gridPackLabel(pack) || packLabel(pack) : ''
  const labelOf = (list, v) => list.find((o) => o.value === v)?.label || ''
  // The grid's own focus decides which hint the status line carries.
  const [gridFocused, setGridFocused] = useState(false)
  useEffect(() => {
    const sync = () => setGridFocused(!!gridRef.current && gridRef.current.contains(document.activeElement))
    document.addEventListener('focusin', sync)
    document.addEventListener('focusout', sync)
    return () => { document.removeEventListener('focusin', sync); document.removeEventListener('focusout', sync) }
  }, [])
  // How many packs sit on the other side of the account boundary. Read off the
  // table rather than typed, so moving a pack moves the number.
  const freeSetCount = useMemo(() => visiblePacks(ALL_PACKS, 'free').length, [])
  // Every icon a free account opens, for the signed-out heading. From the pack lists, not typed.
  const freeIconCount = useMemo(() => iconsOpenTo(ALL_PACKS, 'free'), [])
  // How many packs Pro adds over a free account, derived the same way.
  const packsProAddsCount = useMemo(() => packsProAdds(ALL_PACKS), [])
  // The signed-out sample's sets, named under the gate so "outline sets" points at something real.
  const anonPackNames = useMemo(() => ALL_PACKS.filter((p) => tierOf(p) === 'anon').map(packLabel), [])
  // During a search the end band counts and names the sets the results came from.
  const resultPacks = useMemo(() => [...new Set(icons.map((i) => i.pack))], [icons])
  const openGate = useCallback((need) => {
    // The reason string follows the convention every gate in this app uses — a
    // short lowercase verb phrase naming the action, which LoginPopup renders
    // as "log in to <reason>". See hooks/useExportGate.js: no marketing
    // sentence is written at a call site.
    if (need === 'free') { requireLogin('browse every icon pack'); return }
    // `gate` is what trackUpgradeGate measures this wall as. Without it the
    // whole surface would report as the modal's own title.
    // A Pro pack's wall goes to /plans, reporting the
    // same gate id the modal used to.
    reportUpgradeGate('icon-pack-tier')
    navigate('/plans')
  }, [requireLogin, navigate])

  // Stable handlers for IconCell, so its memo holds across renders.
  // `handleIconClick` closes over most of the page's state; the cell calls it
  // through a ref that always holds the newest one.
  const pickRef = useRef(null)
  useEffect(() => { pickRef.current = handleIconClick })
  const onPick = useCallback((icon) => pickRef.current?.(icon), [])

  // ── The tile menu: Copy SVG, Copy name, Open in editor, Add to group ──
  // Each action goes the way the same thing does elsewhere: a copy is checked against the Free daily
  // allowance first (a refused one opens the same limit prompt), "Open in editor" is a tile press, and
  // "Add to group" asks for an account, then the project picker that enforces the project and per-project limits.
  const [tileMenu, setTileMenu] = useState(null)
  const [groupPick, setGroupPick] = useState(null)
  const menuReturnRef = useRef(null)
  const closeTileMenu = useCallback((restoreFocus) => {
    setTileMenu(null)
    if (restoreFocus) menuReturnRef.current?.focus?.({ preventScroll: true })
  }, [])
  const toast = (message, type = 'info') => window.dispatchEvent(new CustomEvent('uil4b:toast', { detail: { message, type } }))
  const copyTileSvg = async (icon) => {
    // Resolves to true when the copy landed, so the tile can show its tick (the menu ignores it).
    if (icon.logo) {
      trackIconCopy('logodev', icon.name)
      onCopy?.(logodevUrl(icon.ref, 512))
      window.dispatchEvent(new CustomEvent('uil4b:icon-copied', { detail: iconCellKey(icon) }))
      return true
    }
    let text
    try { text = await tileSvgText(icon) } catch { toast('Couldn’t load that icon. Try again.', 'error'); return false }
    let ok = await writeClipboard(text)
    if (ok) onCopy?.(text, { written: true })
    else if (onCopy) ok = (await onCopy(text)) === true
    if (!ok) return false
    trackIconCopy(icon.pack || null, icon.name || 'icon')
    addRecentIcon(recentPayload(icon), 'copy')
    setRecents(getRecentIcons())
    window.dispatchEvent(new CustomEvent('uil4b:icon-copied', { detail: iconCellKey(icon) }))
    return true
  }
  const copyTileName = async (icon) => {
    if (await writeClipboard(icon.name)) toast(`Copied ${icon.name}`)
  }
  const addTileToGroup = async (icon) => {
    if (!user && !(await requireLogin('save icons', { free: true, signup: true }))) return
    let svg
    try { svg = await tileSvgText(icon) } catch { toast('Couldn’t load that icon. Try again.', 'error'); return }
    setGroupPick({ entries: [{ ref: icon.pack ? `${icon.pack}:${icon.name}` : icon.name, svg }] })
  }
  const onMenu = useCallback((icon, at, trigger) => {
    menuReturnRef.current = trigger
    const items = icon.logo
      ? [
        { id: 'copy-svg', label: 'Copy image URL', run: () => copyTileSvgRef.current(icon) },
        { id: 'copy-name', label: 'Copy name', run: () => copyTileNameRef.current(icon) },
      ]
      : [
        { id: 'copy-svg', label: 'Copy SVG', run: () => copyTileSvgRef.current(icon) },
        { id: 'copy-name', label: 'Copy name', run: () => copyTileNameRef.current(icon) },
        { id: 'open', label: 'Open in editor', run: () => pickRef.current?.(icon) },
        { id: 'add-group', label: 'Add to group', run: () => addTileToGroupRef.current(icon) },
      ]
    setTileMenu({ items, at })
  }, [])
  // The menu outlives the render that built it, so its actions read the newest closures through refs.
  const copyTileSvgRef = useRef(null)
  const copyTileNameRef = useRef(null)
  const addTileToGroupRef = useRef(null)
  useEffect(() => {
    copyTileSvgRef.current = copyTileSvg
    copyTileNameRef.current = copyTileName
    addTileToGroupRef.current = addTileToGroup
  })
  // The hover prefetch is the customizer's head start, and it is the one
  // remaining path from a cell to api.iconify.design. A cell for a gated pack
  // should never be on screen; if one ever is, hovering it must not be what
  // fetches the markup every other path in this file refused to.
  const onCopyTile = useCallback((icon) => copyTileSvgRef.current(icon), [])
  const onWarm = useCallback((icon, now) => {
    if (!canSee(icon.pack)) return
    if (now) prefetchIconSvg(icon)
    else warmSoon(icon)
  }, [canSee])

  // Windowing state for the main grid: cells before `upTo` render as ghosts of
  // their measured height `h[idx]`, except `keep`, the focused cell, which stays
  // whole so keyboard focus is never swapped out from under the user. Reset
  // whenever the list itself is replaced (a new pack, group or query), since
  // positions then mean different icons.
  const gridRef = useRef(null)

  /* The signed-out grid is cut to whole rows, and the blurred rows under it
     must line up with its columns, so the column count is read from the live
     grid's resolved template and kept current as the page resizes (`gridCols`,
     declared with the cap). The height of a real cell is read the same way so
     the blurred rows sit on the grid's row pitch.
     Measured in a layout effect so the first paint already has the right row
     length: skeleton and loaded grid are both cut to the same whole rows, and
     nothing jumps when the numbers arrive. The state is only set when the
     value differs, so the observer firing after the cut changes the grid's
     height (the same columns, more rows) re-renders nothing. The columns come
     from the grid's width, never from how many cells it holds, so the cut
     cannot feed back into the count it was cut by.

     An empty grid still resolves its columns. */
  const [gridCellH, setGridCellH] = useState(null)
  useLayoutEffect(() => {
    if (gated || isMyIcons) return
    const grid = gridRef.current
    if (!grid) return
    const read = () => {
      const n = getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length
      if (n > 0) setGridCols(n)
      const h = grid.querySelector('.ic')?.getBoundingClientRect().height
      if (h > 0) setGridCellH(Math.round(h * 100) / 100)
    }
    read()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(read)
    observer.observe(grid)
    return () => observer.disconnect()
  }, [gated, isMyIcons])
  const teaseCols = gridCols
    || teaseColsFallback(typeof window !== 'undefined' && !!window.matchMedia?.('(max-width: 760px)').matches)
  // Built-in icons only, from packs this viewer may browse, and not repeating
  // anything already on screen. No network involved.
  // Only where the grid is being browsed: under a search they would read as wrong results, so a search
  // ends after its real matches and the band counts the rest in words.
  const wantsTease = endKind === 'anon' && source !== 'search'
  const teaseCells = useMemo(() => {
    if (!wantsTease) return []
    return pickTeaseIcons({
      icons: builtin.icons,
      shownNames: icons.slice(0, visible).map((i) => i.name),
      shownIds: icons.slice(0, visible).map((i) => i.id),
      isReal: packListsName,
      count: teaseCellCount(teaseCols),
      canSee,
    })
  }, [wantsTease, icons, visible, teaseCols, canSee, builtin])

  /* THE FREE ROW. A signed-out search that found matches in free-account packs
     shows ONE row of them above the sign-in band: exactly `gridCols` tiles, so
     it is a whole row at every width, or no row at all. It is drawn from the
     names the locked-pack probe already returned (see probeLockedMatches),
     from packs in the 'free' tier only (isFreeRowPack): never a blocked set,
     never an animated one, never a Pro or brand pack. Only these few tiles'
     drawings are asked for, below, and no other locked pack's.

     It is also held back when the sample grid is already at its signed-out cap
     (anonCap), so the page never shows more than the cap plus this one row. */
  const freeRowIcons = useMemo(() => {
    if (tier !== 'anon' || source !== 'search' || !gridCols || !searchTease?.row) return []
    if (teaseBand !== 'empty' && teaseBand !== 'anon') return []
    if (searchTease.row.length < gridCols) return []
    if (icons.length + gridCols > anonCap) return []
    return searchTease.row
      .filter((r) => isFreeRowPack(r.pack))
      .slice(0, gridCols)
      .map((r) => ({ id: r.id, pack: r.pack, name: r.name, cdn: true }))
  }, [tier, source, gridCols, searchTease, teaseBand, icons, anonCap])
  const freeRowShown = freeRowIcons.length > 0 && freeRowIcons.length === gridCols
  useEffect(() => {
    if (!freeRowShown || cdnOk.current === false) return
    const byPack = new Map()
    for (const { pack, name } of freeRowIcons) {
      if (!isFreeRowPack(pack) || GLYPH_BODY.has(svgKey(pack, name)) || askedFor(pack).has(name)) continue
      if (!byPack.has(pack)) byPack.set(pack, [])
      byPack.get(pack).push(name)
    }
    for (const [pack, names] of byPack) {
      const asked = askedFor(pack)
      for (const n of names) asked.add(n)
      loadGlyphBatchOutcome(pack, names).then((r) => {
        if (!r.ok) for (const n of names) asked.delete(n)
        if (mountedRef.current) setGlyphTick((n) => n + 1)
      })
    }
  }, [freeRowShown, freeRowIcons])

  // The toolbar band sticks under the nav. A 1px sentinel above it leaves the
  // viewport's top edge (inset by the band's own sticky offset) exactly when the
  // band starts to stick, and that sets data-stuck. The band's height goes to a
  // custom property on its parent so a focused cell scrolls clear of it.
  // The toolbar count. While a new search or pack loads it keeps the last figure,
  // so the search field and chips do not jump sideways on every keystroke.
  // A list cut at the per-pack cap is not the pack's size: the real total is read from the
  // loaded collection when it is there, and the figure says "shown" when it is not.
  const packTotal = useMemo(() => {
    if (!pack || icons.length !== PER_PACK_CAP) return 0
    const names = COLLECTION_CACHE.get(pack)?.names
    return names ? keepWeight(pack, names, weight, group, tier).length : 0
  }, [pack, group, weight, tier, icons.length])
  const shownCount = !capped && !isMyIcons && !gated && icons.length > 0
    ? (packTotal > icons.length
      ? `${packTotal.toLocaleString('en-AU')} icons`
      : `${icons.length.toLocaleString('en-AU')} ${icons.length === PER_PACK_CAP && pack ? 'shown' : icons.length === 1 ? 'icon' : 'icons'}`)
    : undefined
  const lastCountRef = useRef(undefined)
  if (!loading) lastCountRef.current = shownCount
  const toolbarCount = loading ? lastCountRef.current : shownCount
  // ?category= and ?style= follow the controls on the Icons tab only (replace, so Back skips them).
  // q follows the search box; pack is not stored. Moving to Emoji or Groups navigates without a query, which clears them.
  const styleParam = category === 'all' ? (weight !== 'regular' ? weight : '') : facet
  const onIconsRoute = location.pathname.toLowerCase().replace(/\/+$/, '') === '/create/icons'
  // ?sort= is read once, on the first run (a shared link keeps its order), then follows the shared sort. Only a
  // non-default order is written.
  const sortRead = useRef(false)
  useEffect(() => {
    if (!onIconsRoute) return
    const next = new URLSearchParams(searchParams)
    if (category === 'all') next.delete('category'); else next.set('category', category)
    if (styleParam) next.set('style', styleParam); else next.delete('style')
    if (query) next.set('q', query); else next.delete('q')
    const asked = searchParams.get('sort')
    if (!sortRead.current) {
      sortRead.current = true
      if (SORT_KEYS.includes(asked) && asked !== 'recommended') {
        setLibrarySort(asked)
        next.set('sort', asked)
      } else next.delete('sort')
    } else if (sort !== 'recommended') next.set('sort', sort)
    else next.delete('sort')
    if (next.toString() !== searchParams.toString()) setSearchParams(next, { replace: true })
  }, [category, styleParam, query, sort, onIconsRoute, searchParams, setSearchParams])
  const bandRef = useRef(null)
  const bandSentinelRef = useRef(null)
  // A new search, typed from deep in the last one, brings the search row and the
  // first results back under the nav; again once they arrive. The sentinel marks
  // the row's place in the page, which the stuck row itself cannot.
  // Once someone has scrolled by hand, late results leave the page where they put it.
  const userScrolledRef = useRef(false)
  useEffect(() => { userScrolledRef.current = false }, [query])
  useEffect(() => {
    const scrolled = () => { userScrolledRef.current = true }
    const onKey = (e) => {
      // Page keys scroll the page from anywhere; the others only outside a text field.
      const typing = e.target instanceof Element && e.target.closest('input, textarea, select')
      if (e.key === 'PageUp' || e.key === 'PageDown' || (!typing && ['ArrowUp', 'ArrowDown', 'Home', 'End', ' ', 'Tab'].includes(e.key))) scrolled()
    }
    // A press on the page's own scrollbar lands beyond the document's width.
    const onPress = (e) => { if (e.clientX >= document.documentElement.clientWidth) scrolled() }
    const events = [['wheel', scrolled], ['touchmove', scrolled], ['keydown', onKey], ['mousedown', onPress]]
    for (const [type, fn] of events) window.addEventListener(type, fn, { passive: true })
    return () => { for (const [type, fn] of events) window.removeEventListener(type, fn) }
  }, [])
  const [resultsTarget] = useState(() => ({ get current() { return userScrolledRef.current ? null : bandSentinelRef.current } }))
  useResultsScroll(resultsTarget, [query, query ? loading : false])
  // Typing on a short screen (a phone with its keyboard up): the header would leave no room for a
  // result, so the search row moves up under the nav. 260px is the row and one row of icons.
  useEffect(() => {
    const mark = bandSentinelRef.current
    if (!query || !mark || userScrolledRef.current || document.activeElement !== searchInputRef.current) return
    const line = parseFloat(getComputedStyle(mark).scrollMarginTop) || 0
    const top = mark.getBoundingClientRect().top
    if (top <= line || top + 260 <= (window.visualViewport?.height || window.innerHeight)) return
    const y = Math.round(window.scrollY + top - line)
    const lenis = getLenis()
    if (lenis) {
      lenis.resize()
      lenis.scrollTo(y)
    } else window.scrollTo({ top: y, behavior: 'instant' })
  }, [query, loading])
  useEffect(() => {
    const band = bandRef.current
    const sentinel = bandSentinelRef.current
    if (!band || !sentinel || typeof IntersectionObserver === 'undefined') return undefined
    // The sticky offset only exists from 641px (and follows the nav's height), so the
    // observer is rebuilt with the band's current top whenever the window resizes.
    let io = null
    let topNow = null
    const watch = () => {
      const top = Math.ceil(parseFloat(getComputedStyle(band).top) || 0)
      if (top === topNow) return
      topNow = top
      io?.disconnect()
      io = new IntersectionObserver(([entry]) => { band.dataset.stuck = entry.isIntersecting ? 'false' : 'true'; size() }, { rootMargin: `-${top}px 0px 0px 0px` })
      io.observe(sentinel)
    }
    watch()
    let frame = 0
    const onResize = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(watch) }
    window.addEventListener('resize', onResize)
    // The border box, rounded up: offsetHeight rounds a fractional height down, which left the cell's scroll-margin a pixel short of the band's bottom edge.
    const host = band.parentElement
    const size = () => host.style.setProperty('--ig-band-h', `${Math.ceil(band.getBoundingClientRect().height)}px`)
    size()
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(size)
    ro?.observe(band, { box: 'border-box' })
    return () => { io?.disconnect(); ro?.disconnect(); window.removeEventListener('resize', onResize); cancelAnimationFrame(frame) }
  }, [])

  const [waitingStatus, setWaitingStatus] = useState(false)
  useEffect(() => {
    const grid = gridRef.current
    if (!grid) return
    let timer = null
    let raf = 0
    // Which waiting elements are on screen is the IntersectionObserver's job: it
    // reports after layout, so nothing here reads geometry (a rect read inside the
    // mutation callback forced a layout of the cells React had just mounted, and
    // the scroll listener forced one per scroll event).
    const onscreen = new Set()
    const settle = () => {
      for (const el of onscreen) if (!el.isConnected) onscreen.delete(el)
      if (!onscreen.size) {
        clearTimeout(timer)
        timer = null
        setWaitingStatus(false)
      } else if (timer === null) {
        timer = setTimeout(() => setWaitingStatus(true), 600)
      }
    }
    const io = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        if (isIntersecting && target.isConnected) onscreen.add(target)
        else onscreen.delete(target)
      }
      settle()
    })
    const watched = new Set()
    // Cheap: selector matching only, no style or layout. At most once a frame.
    const scan = () => {
      raf = 0
      const now = new Set(grid.querySelectorAll('.ig-skel,.ig-glyph-wait,.ig-glyph-pending,.ig-chip--wait'))
      for (const el of now) if (!watched.has(el)) { watched.add(el); io.observe(el) }
      for (const el of watched) if (!now.has(el)) { watched.delete(el); io.unobserve(el); onscreen.delete(el) }
      settle()
    }
    const schedule = () => { if (!raf) raf = requestAnimationFrame(scan) }
    const observer = new MutationObserver(schedule)
    observer.observe(grid, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] })
    scan()
    return () => {
      observer.disconnect()
      io.disconnect()
      if (raf) cancelAnimationFrame(raf)
      clearTimeout(timer)
      setWaitingStatus(false)
    }
  }, [gated, source])
  const [win, setWin] = useState({ list: icons, upTo: 0, h: [], keep: -1 })
  // A longer list whose ghosted cells are the same cells (a late pack landing after the window, or a page of the
  // same list) keeps its ghosts: starting over would mount every cell already revealed in one commit.
  if (win.list !== icons) setWin(sameLeadingCells(win.list, icons, win.upTo) ? { ...win, list: icons } : { list: icons, upTo: 0, h: [], keep: -1 })
  const windowed = !isMyIcons && !gated && shown.length > PAGE_SIZE
  useEffect(() => {
    const grid = gridRef.current
    if (!windowed || !grid || win.list !== icons) return
    let raf = 0
    // The width comes from a ResizeObserver, which reports after layout; reading
    // `clientWidth` here instead forced a layout on every update that followed a
    // commit.
    let width = -1
    let widthChanged = false
    let seen = -1
    const update = () => {
      raf = 0
      // A new width reflows every row, so every stored height is stale.
      if (widthChanged) {
        widthChanged = false
        if (win.upTo) setWin({ list: icons, upTo: 0, h: [], keep: -1 })
        return
      }
      // Cells only: a grouped grid also holds full-width pack heading rows, and
      // every index below (ghost step, stored heights, the kept cell) is a cell index.
      const kids = grid.querySelectorAll(':scope > .ic')
      // The cells folded into the spacer are not in the DOM: kid 0 is cell `far`.
      const far = farOf(win)
      // Cells were added (or swapped for ghosts) since the last read, so the page
      // has layout pending. Reading a rect now would force it inside this
      // callback; the frame lays it out anyway, and the next frame reads clean.
      if (kids.length !== seen) {
        seen = kids.length
        raf = requestAnimationFrame(update)
        return
      }
      // First cell whose bottom is still inside the overscan above the viewport.
      let lo = 0
      let hi = kids.length
      while (lo < hi) {
        const mid = (lo + hi) >> 1
        if (kids[mid].getBoundingClientRect().bottom < -WINDOW_OVERSCAN_PX) lo = mid + 1
        else hi = mid
      }
      const first = lo + far
      const upTo = first - (first % GHOST_STEP)
      // Ghost everything above the window except the focused cell, or keyboard
      // focus would fall to <body>. (Capping `upTo` at the focused cell instead
      // left the whole grid whole once cell 0 had been clicked.)
      const focusedKid = grid.contains(document.activeElement)
        ? Array.prototype.indexOf.call(kids, document.activeElement.closest('.ig > .ic'))
        : -1
      const focused = focusedKid >= 0 ? focusedKid + far : -1
      const keep = focused >= 0 && focused < upTo ? focused : -1
      if (upTo === win.upTo && keep === win.keep) return
      if (upTo <= win.upTo) { setWin({ ...win, upTo, keep }); return }
      // Read every height first, then commit once: one layout, no thrash.
      const h = win.h.slice()
      for (let i = win.upTo; i < upTo; i++) h[i] = kids[i - far].getBoundingClientRect().height
      // The column count and row gap only matter once there are enough ghosts to fold. A grid with pack
      // headings between its rows is never folded (cols 0): a heading's height is not a cell's.
      let cols = 0
      let gap = 0
      if (upTo > FAR_GHOSTS && !grid.querySelector(':scope > .ig-pack-head')) {
        const cs = getComputedStyle(grid)
        cols = cs.gridTemplateColumns.split(' ').filter(Boolean).length
        gap = parseFloat(cs.rowGap) || 0
      }
      setWin({ list: icons, upTo, h, keep, cols, gap })
    }
    const schedule = () => { if (!raf) raf = requestAnimationFrame(update) }
    const sizeWatch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(([entry]) => {
      const w = entry.contentRect.width
      if (width >= 0 && w !== width) { widthChanged = true; schedule() }
      width = w
    })
    sizeWatch?.observe(grid)
    schedule()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    // Focus moving into or out of the ghosted rows changes which cell is kept.
    grid.addEventListener('focusin', schedule)
    grid.addEventListener('focusout', schedule)
    return () => {
      sizeWatch?.disconnect()
      if (raf) cancelAnimationFrame(raf)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      grid.removeEventListener('focusin', schedule)
      grid.removeEventListener('focusout', schedule)
    }
  }, [windowed, win, icons])

  // A GROUPED GRID STATES EACH PACK ONCE, in a full-width heading row, and its cells
  // draw no pack label (the label vanished at 980px and below, which left phones and
  // tablets with no sign of where one pack ends and the next begins).
  //
  // A NAME SORT (A-Z or Z-A) DRAWS NO HEADINGS: it interleaves the packs, so a heading would repeat on every
  // change of pack. Each cell then states its own pack, as it does in a search.
  // Icons per pack across the whole result, not just the revealed page, so a
  // heading's count never changes as more of the list scrolls in.
  const packCounts = useMemo(() => {
    if (!groupHeads) return null
    const counts = new Map()
    for (const icon of icons) {
      const p = packOf(icon)
      if (p) counts.set(p, (counts.get(p) || 0) + 1)
    }
    return counts
  }, [groupHeads, icons])
  // The heading is a sibling of the cells with a fixed CSS height (`.ig-pack-head`),
  // so it never moves the cells after it. Cell indexes (and so `ghosts`) count cells only.
  // A pack's list stops at PER_PACK_CAP, so that figure is not the pack's size: show the loaded
  // collection's real total when there is one, else say how many are shown.
  const packHeadTotal = (p, n) => {
    const names = COLLECTION_CACHE.get(p)?.names
    return Math.max(n, names ? keepWeight(p, names, 'regular', null, tier).length : 0)
  }
  const packHeadCount = (p, n) => {
    const total = packHeadTotal(p, n)
    if (n >= PER_PACK_CAP && total === n) return `${n.toLocaleString('en-AU')} shown`
    return `${total.toLocaleString('en-AU')} ${total === 1 ? 'icon' : 'icons'}`
  }
  const renderGroupedGrid = (list, ghosts, counts) => {
    const out = []
    const previewCounts = new Map()
    for (const icon of list) {
      const p = packOf(icon)
      previewCounts.set(p, (previewCounts.get(p) || 0) + 1)
    }
    let prev = null
    list.forEach((icon, idx) => {
      const p = packOf(icon)
      if (p && p !== prev) {
        const n = counts.get(p) || 0
        const total = packHeadTotal(p, n)
        out.push(
          <div key={`head:${p}:${idx}`} className={total > previewCounts.get(p) ? 'ig-pack-head ig-pack-head--link' : 'ig-pack-head'}>
            <h3 className="ig-pack-title">
              <span className="ig-pack-name">{creditRows([p], liveCredit)[0].name}</span>
              <span className="sr-only">, </span>
              <span className="ig-pack-count">{packHeadCount(p, n)}</span>
            </h3>
            {total > previewCounts.get(p) && (
              <button type="button" className="ig-pack-all" onClick={() => handlePackChange(p)}>
                See all {total.toLocaleString('en-AU')}
              </button>
            )}
          </div>,
        )
      }
      if (p) prev = p
      const ghost = ghosts && idx < ghosts.upTo && idx !== ghosts.keep ? ghosts.h[idx] : 0
      out.push(renderCell(icon, idx, false, ghost))
    })
    return out
  }

  // THE PACK LABEL ONLY EARNS ITS LINE WHEN IT DISCRIMINATES.
  // It is already dropped below 980px; above 980px it was still drawn under EVERY
  // cell - 120 of them on first paint, all reading "lucide" - while the line
  // that does tell icons apart, the icon's own name, was being truncated to
  // make room for it ("align-horizontal-…", "align-vertical-distribute-…").
  // A value identical across the whole grid discriminates nothing.
  // Comparable web pickers do not label the pack on the cell: some give bare
  // glyphs, some head the collection once, and one states "Special Lineal by
  // Freepik · 288.1k icons in this collection" ONCE above the grid and labels
  // not one cell. That is the same answer the CSS note reached: pack identity
  // belongs to the GROUP.
  // So it is kept for the case the narrow-screen rule reserved it for and no other - a result
  // set that actually holds more than one pack, which is where the word tells
  // you something. Which pack is being browsed is already stated by the pack
  // filter in the toolbar above.
  // `ghosts` is the main grid's windowing state; cells before `ghosts.upTo`
  // render in their ghost form at their measured height.
  // Use the full result so revealing another pack never changes cell heights.
  const mainShowPack = useMemo(() => gridShowsPack(icons), [icons])
  const recentsShowPack = useMemo(() => gridShowsPack(visibleRecents), [visibleRecents])
  const renderGrid = (list, showPack = mainShowPack, ghosts = null) => {
    const ghostAt = (idx) => (ghosts && idx < ghosts.upTo && idx !== ghosts.keep ? ghosts.h[idx] : 0)
    const far = ghosts ? farOf(ghosts) : 0
    const cells = (far ? list.slice(far) : list).map((icon, i) => renderCell(icon, i + far, showPack, ghostAt(i + far)))
    if (!far) return cells
    return [<div key="ig-gap" className="ig-gap" aria-hidden="true" style={{ gridColumn: '1 / -1', height: farHeight(ghosts, far) }} />, ...cells]
  }

  // Reserve the first page's count and pack layout before catalogue names arrive.
  const firstPageSize = capped ? Math.min(PAGE_SIZE, anonCap) : PAGE_SIZE
  const pendingPacks = pack ? [pack] : group ? ICON_GROUPS[group].packs.filter(canSee) : allowedPacks
  const skeletonIcons = Array.from({ length: firstPageSize }, (_, idx) => ({
    pack: pendingPacks[(source === 'group' || source === 'search' ? idx : Math.floor(idx / perPackCap)) % pendingPacks.length],
  }))
  // The pack name is a hover label over the cell's corner and takes no height,
  // so a skeleton cell is the same height as a loaded one whatever the scope.

  // `is-picked` is the design's selected tile (accent wash over an accent
  // hairline): the one whose customizer is open. Matched on pack + name, the
  // same identity the customizer's own key is built from below.
  const isPicked = (icon) => !!selected && selected.name === icon.name
    && (selected.pack || null) === (icon.pack || null) && !!selected.custom === !!icon.custom
  // Project names for the second line of a saved tile.
  const { projects: allProjects } = useProject()
  const projectNames = useMemo(() => new Map((allProjects || []).map((p) => [p.id, p.name])), [allProjects])
  const renderCell = (icon, idx, showPack = false, ghost = 0) => (
    <IconCell
      // THE KEY CARRIES THE POSITION. The built-in set repeats ids across its
      // pages ("flag" is in two of them), and with two pages loaded React met
      // the duplicate and left an orphan cell behind that no later render
      // removed: a stray "flag" sat at the head of every pack's grid, and an
      // uncovered pack showed that one cell above its empty state. Grids here
      // only ever grow at the end (infinite scroll) or are replaced whole (a
      // new pack or query), so a position prefix costs no reconciliation.
      key={`${idx}:${icon.id || icon.key || icon.name || ''}`}
      icon={icon}
      // A ghost draws no glyph, so it asks for no source.
      src={!ghost && icon.cdn && !icon.custom && !icon.logo ? glyphSrc(icon.pack, icon.name) : ''}
      gone={!!icon.cdn && !icon.custom && !icon.logo && GLYPH_MISSING.has(svgKey(icon.pack, icon.name))}
      showPack={showPack}
      packInName={groupHeads}
      project={icon.custom && icon.projectId ? (projectNames.get(icon.projectId) || '') : ''}
      picked={isPicked(icon)}
      ghost={ghost}
      idx={idx}
      onPick={onPick}
      onMenu={onMenu}
      onCopy={onCopyTile}
      onWarm={onWarm}
      onGlyphError={noteGlyphFailure}
    />
  )

  return (
    <div className="sec">
      {/* Preview-only shape edges; these definitions never enter copied artwork. */}
      <svg className="ig-edge-filters" width="0" height="0" aria-hidden="true" focusable="false">
        <defs>
          {['light', 'dark'].map(tone => (
            <filter key={tone} id={`ig-edge-${tone}`} x="-100%" y="-100%" width="300%" height="300%" colorInterpolationFilters="sRGB">
              <feMorphology in="SourceAlpha" operator="dilate" radius="1" result="edge" />
              <feFlood floodColor={tone === 'light' ? '#f4f4f5' : '#060607'} floodOpacity={tone === 'light' ? '.85' : '.75'} result="colour" />
              <feComposite in="colour" in2="edge" operator="in" result="outline" />
              <feMerge>
                <feMergeNode in="outline" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          ))}
        </defs>
      </svg>
      {/* NO STANDALONE MASTHEAD. Both libraries used to carry one behind
          `{!embedded && ...}` — an eyebrow, an h1 and the subtitle — for a
          route that has not existed since the two were merged: the ONLY import
          of this module is IconEmojiLibrary.jsx, which mounts it inside the
          shared `DiscoverGalleryHero` and passed `embedded` unconditionally.
          Verify with
            grep -rn "from './IconLibrary'" src
            grep -rn "from './EmojiLibrary'" src
          Unreachable, and not inert: the block kept a second copy of the h1 and
          subtitle that the wrapper owns, which is a drift bug waiting for the
          next copy change, and the eyebrow was `sec-h-eyebrow` — the exact
          element since deleted from every tool masthead it reached. A retired motif that cannot be rendered still
          reads as live code to the next person to open the file. */}

      <div className="sub">
        {/* THE SHARED BROWSE LANGUAGE. This was the fourth implementation of a
            Library toolbar — `.pl-toolbar` with `.pl-search-wrap` (borrowed
            from the Prompt Library) and outlined `.pl-chip` pills — while the
            Palette and Gradient libraries had already converged on
            src/components/library/. The aim: make this and the Emoji
            Library match the galleries.

            THE PACK SELECT STAYS A SELECT. Twenty-six packs in six optgroups is
            not a pill tray, and forcing it into one to look consistent would
            trade a working control for a matching one. It sits at the right end
            of the toolbar row, apart from the filters, and takes the shared
            field metrics, which is what "consistent" has to mean for a control
            this size. */}
        <div className="ig-band-sentinel" ref={bandSentinelRef} aria-hidden="true" />
        <div className="ig-band" ref={bandRef}>
        <IconFacetBar
          mode={barMode}
          search={{
            value: query,
            onChange: handleQueryChange,
            onFocus: preloadIconLexicon,
            onKeyDown: handleSearchKeyDown,
            inputRef: searchInputRef,
            // The smallest phones have room for one word; the label still says what is searched.
            placeholder: tinyPhone ? 'Search' : 'Search icons…',
            label: 'Search icons',
          }}
          style={{ valueLabel: styleValue === 'any' ? '' : labelOf(styleOptions, styleValue), onClear: () => handleStyle('any'), options: styleOptions, value: styleValue, onChange: handleStyle }}
          type={{ valueLabel: typeValue === 'any' ? '' : labelOf(typeOptions, typeValue), onClear: () => handleType('any'), options: typeOptions, value: typeValue, onChange: handleType }}
          pack={{ groups: packGroups, value: selectValue, label: packName || 'All packs', valueLabel: packName, onClear: () => handlePackChange('all'), onChange: handlePackChange }}
          corners={{ options: CORNER_OPTIONS, value: corners, valueLabel: corners === 'any' ? '' : labelOf(CORNER_OPTIONS, corners), onClear: () => setCorners('any'), onChange: setCorners }}
          sort={{ value: sort, label: sortLabel, options: sortList, onChange: setLibrarySort }}
          editable={{ on: category === 'editable', onChange: () => handleCategory('editable') }}
          match={matchControl}
          badge={setCount}
          moreBadge={moreCount}
          onClearAll={handleClearAll}
          showLabel={toolbarCount ? `Show ${toolbarCount}` : 'Done'}
          mine={(
            <button type="button" className="ig-mine" aria-pressed={isMyIcons} title="My icons: icons you saved or copied" onClick={handleMineToggle}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill={isMyIcons ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" /></svg>
              <span className="ig-mine-label"><span className="ig-mine-long">My icons</span><span className="ig-mine-short" aria-hidden="true">Mine</span></span>
            </button>
          )}
        />
        {/* The result count is announced, not drawn: the row has no room for it. */}
        <p id="ig-result-count" className="sr-only" role="status">{toolbarCount ? (category === 'all' ? toolbarCount : `${CATEGORY_LABELS[category]}, ${toolbarCount}`) : ''}</p>
        </div>
        <p className={`ibub-status${loading ? ' is-busy' : ''}`} aria-hidden="true" data-testid="ig-status">
          {toolbarCount ? (
            <>
              <strong className="ibub-status-n">{toolbarCount}</strong>
              {query.trim() ? <span> for “{searchedFor}”</span> : null}
            </>
          ) : <span>{loading ? 'Searching…' : ''}</span>}
          {gridFocused ? <span className="ibub-keys"><kbd>Enter</kbd> opens · <kbd>C</kbd> copies</span> : null}
        </p>

        {/* One line on what Fill and Duo mean, so a first press is not a guess (audit IC-I5). */}
        {(weight === 'fill' || weight === 'duo') && category === 'all' && !isMyIcons && !gated && !pack && (
          <p className="ig-hint" data-testid="ig-weight-hint">
            {weight === 'fill' ? 'Fill draws solid shapes. Packs without a filled style are left out.' : 'Duo draws two-tone shapes. Packs without a two-tone style are left out.'}
          </p>
        )}

        {/* The first screen's way in for a visitor who does not know what to type: each word runs that search. */}
        {!query.trim() && !isMyIcons && !gated && (
          <div className="ig-try" role="group" aria-label="Popular searches" data-testid="ig-try">
            <span className="ig-try-label">Try</span>
            {POPULAR_ICON_QUERIES.map((word) => (
              <button key={word} type="button" className="ig-try-chip" onClick={() => handleTrySynonym(word)}>{word}</button>
            ))}
          </div>
        )}

        {visibleRecents.length > 0 && !isMyIcons && (
          <div className="ig-rail">
            <div className="ig-rail-head">
              Recent
              <button
                type="button"
                className="ig-rail-clear"
                aria-label="Clear recent icons"
                title="Clear recent"
                onClick={handleClearRecents}
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                Clear
              </button>
            </div>
            <div className="ig-rail-track rail-overflow">
              {visibleRecents.map((r) => (
                <button
                  key={r.key}
                  type="button"
                  className="ig-rail-item"
                  aria-label={`${r.action === 'edit' ? 'Edited' : 'Copied'} ${r.name} — open to customise`}
                  onClick={() => handleIconClick(r)}
                >
                  {r.cdn ? (
                    // NEVER `src=""`. The browser resolves an empty src against the
                    // document URL, fetches the HTML page, fails to decode it as an
                    // image and fires onError — which here is `noteGlyphFailure`, so
                    // a rail waiting one tick for its tranche would have counted
                    // itself past the eight-failure threshold and thrown the whole
                    // library into its refused state.
                    glyphDataUri(r.pack, r.name) ? (
                      <img src={glyphDataUri(r.pack, r.name)} width="24" height="24" className={invClass(r.pack)} loading="lazy" alt="" onError={noteGlyphFailure} />
                    ) : (
                      <span className="ig-glyph-wait" aria-hidden="true" />
                    )
                  ) : (
                    <svg viewBox="0 0 24 24" fill={r.filled ? 'currentColor' : 'none'} stroke={r.filled ? 'none' : 'currentColor'} aria-hidden="true"><path d={r.d} /></svg>
                  )}
                  <span className={`ig-rail-badge ig-rail-badge--${r.action === 'edit' ? 'edit' : 'copy'}`} aria-hidden="true">
                    {r.action === 'edit' ? (
                      <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
                    ) : (
                      <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>
                    )}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {isMyIcons ? (
          // ── My Icons: two distinct collections, each independently clearable ──
          // 1) Saved — icons customised + saved to the project (Pro-gated store);
          // 2) Recently copied — every icon copied out, for quick reuse (all users).
          <div className="ig-myicons">
            <p className="ig-hint" data-testid="ig-mine-hint">Icons you save from the editor and icons you copy are kept here, on this device.</p>
            <section className="ig-mysec">
              <div className="ig-mysec-head">
                <h3 className="ig-mysec-title">Saved</h3>
                <div className="ig-mysec-actions">
                  {addIconButton}
                  {icons.length > 0 && (
                    <button type="button" className="ig-rail-clear" onClick={handleClearCustom} aria-label="Clear all saved icons" title="Clear all saved icons">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                      Clear all
                    </button>
                  )}
                </div>
              </div>
              {icons.length > 0 ? (
                <div className="ig">{renderGrid(shown)}</div>
              ) : (
                <div className="ig-custom-empty">
                  <p>No saved icons yet. Open any icon, adjust it, then press Save to project to keep it here.</p>
                  {addIconButton}
                </div>
              )}
              {!isPro && (
                <p className="ig-custom-hint">
                  {customIconLimit} icons in each project, free.{' '}
                  <button type="button" className="ig-custom-hint-link" onClick={() => openInNewTab('/plans')}>See what Pro adds</button>
                </p>
              )}
            </section>

            <section className="ig-mysec">
              <div className="ig-mysec-head">
                <h3 className="ig-mysec-title">Recently copied</h3>
                {visibleRecents.length > 0 && (
                  <button type="button" className="ig-rail-clear" onClick={handleClearRecents} aria-label="Clear all recently copied icons" title="Clear recently copied">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                    Clear all
                  </button>
                )}
              </div>
              {visibleRecents.length > 0 ? (
                <div className="ig">{renderGrid(visibleRecents, recentsShowPack)}</div>
              ) : (
                <div className="ig-custom-empty">Icons you copy show up here for quick reuse.</div>
              )}
            </section>
          </div>
        ) : (
          <>
            {loadError && !gated && (
              // role="status": the sentence is the only thing telling a
              // screen-reader user that the grid under it is the built-in set
              // rather than the catalogue they searched. Rendered with every
              // Iconify host refused (429/403) the state was
              // otherwise complete — the sentence, Try again and the built-in
              // grid — but nothing announced it.
              //
              // `!gated` KEEPS THE TWO REFUSALS APART, which is the whole point
              // of having both. A gated scope asks for nothing, so nothing can
              // have refused it; carrying a stale "couldn't reach the icon
              // service" over a Pro wall would tell the visitor the network
              // broke when the product simply said no — and would hand the Try
              // again button a retry for a pack they may not have. It is the
              // same class of error as a masthead pill saying "Live library
              // connected" directly above this notice.
              <div className="ig-notice" role="status">
                <span>{hasBuiltins(category) ? 'Couldn’t reach the icon service. Showing built-in icons.' : 'Couldn’t reach the icon service. No built-in icons in this category.'}</span>
                <button type="button" className="lib-btn ig-notice-btn" onClick={() => { clearIconifyCooldown(); retryRef.current?.() }}>Try again</button>
              </div>
            )}

            {/* PART OF THE CATALOGUE, NOT NONE OF IT. The grid below is live (or the
                copy saved on this device); the line says what is missing, once and
                quietly, instead of the grid just being shorter. Never beside the
                loud notice above: that one means the built-in set replaced the grid. */}
            {softNotice && !loadError && !gated && (
              <div className="ig-notice ig-notice-quiet" role="status">
                <span>{SOFT_NOTICE_COPY[softNotice]}</span>
                <button type="button" className="lib-btn ig-notice-btn" onClick={() => { clearIconifyCooldown(); retryRef.current?.() }}>Try again</button>
              </div>
            )}

            {/* AN ANIMATED SET THE SESSION OR PLAN CANNOT OPEN. Its own notice, apart
                from the one above: the icon service is fine, so nothing here
                claims otherwise, shows the built-in set, or affects other packs.
                Only while that pack is the one on screen. */}
            {animatedNotice && (isAnimatedPack(pack) || group === 'animated') && !gated && (
              <div className="ig-notice" role="status">
                <span>{animatedNotice === 'forbidden'
                  ? 'Animated icons come back with Pro.'
                  : 'Sign in again to load animated icons.'}</span>
                {animatedNotice === 'forbidden'
                  ? <button type="button" className="lib-btn ig-notice-btn" onClick={() => openGate('paid')}>{ICON_GATE_COPY.lockedPro.action}</button>
                  : <button type="button" className="lib-btn ig-notice-btn" onClick={() => retryRef.current?.()}>Try again</button>}
              </div>
            )}

            {/* CARBON'S BRAND MARKS ARE PRO. They are left out of the list, so this says so once instead of the pack just looking shorter. */}
            {proHeld.n > 0 && proHeld.pack === pack && source === 'pack' && !gated && !loading && (
              <div className="ig-notice ig-notice-quiet" role="status">
                <span>{`${proHeld.n} ${packLabel(pack)} brand logos are on Pro.`}</span>
                <button type="button" className="lib-btn ig-notice-btn" onClick={() => openGate('paid')}>{ICON_GATE_COPY.lockedPro.action}</button>
              </div>
            )}

            {gated && (
              <IconGateWall
                kind={gated.need}
                heading={gateCopy.heading(gated.label)}
                body={gateBodyFor({ need: gated.need, kind: gateSample, anon: anonOnPro, fallback: gateCopy.body })}
                sampleKind={gateSample}
                action={gateCopy.action}
                onAction={() => (anonOnPro ? requireLogin('open this icon pack') : openGate(gated.need))}
                secondary={anonOnPro ? gateCopy.secondary : undefined}
                onSecondary={() => reportUpgradeGate('icon-pack-tier')}
              />
            )}

            {/* NO EMPTY `.ig` UNDER A WALL. A gated scope holds no icons, and an
                empty grid container still occupies its gap and reads as a grid
                that failed to fill — the "cell that failed to load" shape this
                file has been fixed for twice. The wall is the whole answer. */}
            {/* The list loads as it is scrolled and has no end to reach, so a keyboard user gets a way past it:
                the link moves focus to the footer, and the grid does not load on while they are there. */}
            {windowed && (
              <a
                className="skip-link"
                href="#icon-footer"
                onClick={(e) => {
                  e.preventDefault()
                  const foot = document.querySelector('footer.sp-footer')
                  if (!foot) return
                  foot.setAttribute('tabindex', '-1')
                  foot.focus()
                  foot.scrollIntoView({ block: 'start' })
                }}
              >
                Skip to the footer
              </a>
            )}
            {!gated && (
              <div className="ig" ref={gridRef}>
                {loading && icons.length === 0
                  ? skeletonIcons.map((icon, i) => (
                    <div key={`skel-${i}`} className="ic ig-skel" aria-hidden="true">
                      <div className={!COLORED_PACKS.has(icon.pack) ? 'ig-skel-slot ig-skel-slot--mono' : 'ig-skel-slot'} />
                      <div className="ig-skel-labels">
                        <div className="sk ig-skel-label" />
                      </div>
                    </div>
                  ))
                  : (packCounts
                    ? renderGroupedGrid(shown, windowed && win.list === icons ? win : null, packCounts)
                    : renderGrid(shown, mainShowPack, windowed && win.list === icons ? win : null))}
              </div>
            )}

            {waitingStatus && !gated && <p className="ig-status" aria-live="polite">Loading icons…</p>}

            {hasMore && <div ref={sentinelRef} className="ig-sentinel" />}

            {loading && icons.length > 0 && (
              <p className="ig-status">Loading more…</p>
            )}

            {/* THE GRID EMPTYING IS A STATUS MESSAGE, and it was silent.
                Type a query that matches nothing and the grid drops from 120
                cells to 0; this block appears, saying so and saying how to get
                back. Nothing announced it — measured at 1280/light
                and 390/dark, where the only live region on the page was the
                app toast, empty. So a screen-reader user searching for a word
                the catalogue does not carry heard nothing at all and had no
                signal that the search, rather than the page, had failed.

                The EMOJI tab of this same surface — the same masthead, one
                click away — has announced its result count since it shipped
                (`#emoji-search-status`, role=status, "0 emojis for …"), and
                the Font Gallery announces `.fg-count`. Two libraries on one
                page answering the same question two ways is the thing the
                shared toolbar work was for.

                role=status, not alert: this is the outcome of the user's own
                keystroke, not an error to interrupt for. No new sentence — the
                two below are the ones already on screen. The icon is decorated
                and now says so; the emoji copy of this block already did. */}
            {/* Quiet while the count of matches in other sets is on its way, so
                "No icons match" is never shown a moment before the band. */}
            {teasePending && source === 'search' && !loading && icons.length === 0 && (
              <p className="pl-empty" role="status">Checking the other sets…</p>
            )}
            {/* ONE OUTAGE MESSAGE. The notice above already says the service is down and
                carries the only Try again; when it also says this category has no built-in
                icons, an empty line under it would repeat the same failure. */}
            {searchEmpty && teaseBand !== 'empty' && !(loadError && !query.trim() && !hasBuiltins(category)) && (
              <div className="pl-empty ig-none" role="status" aria-live="polite">
                <>
                  <p>{query.trim()
                    ? (CATEGORY_EMPTY[category]?.(query.trim()) || `No icons match “${query.trim()}”.`)
                    : loadError
                      ? (category !== 'all' ? 'No built-in icons in this category right now.' : selectValue !== 'all' ? 'No icons to show — try another pack or search.' : 'No built-in icons to show right now.')
                      : 'No icons to show — try another pack or search.'}</p>
                  {/* "Try All" as a real control, not a word 250px from the category control. */}
                  {query.trim() && category !== 'all' && CATEGORY_EMPTY[category] && (
                    <button type="button" className="btn pl-empty-try" onClick={() => handleCategory('all')}>Search in All</button>
                  )}
                </>
                {query.trim() && <EmptySearchSteps query={query} onTry={handleTrySynonym} onClear={clearFromEmpty} />}
              </div>
            )}

            {/* The signed-out free row (see freeRowIcons): one row of matches from
                free-account packs, directly above the sign-in band. A tile opens the
                customiser like any other; sign-in comes at save or export. */}
            {freeRowShown && (
              <div
                className="ig-free-row"
                role="group"
                aria-label={`Matches in sets a free account opens: ${freeRowIcons.length} shown`}
                style={{ '--ig-free-cols': gridCols }}
              >
                {freeRowIcons.map((icon, idx) => (
                  <IconCell
                    key={`free:${icon.id}`}
                    icon={icon}
                    src={glyphSrc(icon.pack, icon.name)}
                    gone={GLYPH_MISSING.has(svgKey(icon.pack, icon.name))}
                    showPack
                    packInName={false}
                    picked={false}
                    ghost={0}
                    idx={idx}
                    onPick={onPick}
                    onMenu={onMenu}
                    onCopy={onCopyTile}
                    onWarm={noWarm}
                    onGlyphError={noteGlyphFailure}
                  />
                ))}
              </div>
            )}

            {/* A search with matches in sets above this viewer's tier: the band
                the signed-out grid ends in, without its blurred rows, in place of the
                empty message ('empty') or of the generic upgrade band ('end').
                The signed-out band is not repeated; it carries the count itself,
                below. The way in is Pro whenever any match needs it. */}
            {(teaseBand === 'empty' || teaseBand === 'end') && (
              <IconEndBand
                kind="search"
                heading={SEARCH_TEASE_COPY.heading(searchTease.total, searchTease.capped, searchTease.query, teaseWhere, teaseBand === 'end')}
                body={SEARCH_TEASE_COPY.body(searchTease.labels, teaseBand === 'empty')}
                action={SEARCH_TEASE_COPY.action[teaseNeed]}
                to={teaseNeed === 'paid' ? '/plans' : undefined}
                onAction={() => (teaseNeed === 'paid' ? reportUpgradeGate('icon-search-pro') : openGate('free'))}
              />
            )}
            {/* Not under the "couldn't reach the icon service" notice: logging in would not bring the icons back. */}
            {endKind === 'anon' && !loadError && (
              <IconEndBand
                kind="anon"
                heading={ICON_GATE_COPY.end.anon.heading(freeIconCount, icons.length)}
                body={teaseBand === 'anon'
                  ? `${ICON_GATE_COPY.end.anon.body(icons.length, (query ? resultPacks : anonPackNames).length, freeSetCount)} ${SEARCH_TEASE_COPY.sentence(searchTease.total, searchTease.capped, searchTease.query, teaseWhere, searchTease.labels)}`
                  : ICON_GATE_COPY.end.anon.body(icons.length, (query ? resultPacks : anonPackNames).length, freeSetCount)}
                names={(query ? resultPacks.map(packLabel) : anonPackNames).join(', ')}
                action={ICON_GATE_COPY.end.anon.action}
                onAction={() => requireLogin('browse every icon pack', { free: true, signup: true })}
                secondary={ICON_GATE_COPY.end.anon.secondary}
                onSecondary={() => openGate('free')}
                tease={teaseCells.length > 0 && (
                  <IconEndTease
                    cells={teaseCells}
                    cols={teaseCols}
                    cellH={gridCellH}
                  />
                )}
              />
            )}
            {endKind === 'free' && teaseBand !== 'end' && !loadError && (
              <IconEndBand
                kind="free"
                heading={ICON_GATE_COPY.end.free.heading}
                body={ICON_GATE_COPY.end.free.body(packsProAddsCount)}
                action={ICON_GATE_COPY.end.free.action}
                to="/plans"
                onAction={() => reportUpgradeGate('icon-library-end')}
              />
            )}

            {/* THE LOGO.DEV USAGE HINT, which is product copy and stays
                conditional — it explains a control that only exists on this
                pack. It is no longer the only place logo.dev is credited: the
                unconditional line below carries that link in every state, which
                is what their free tier actually asks for. Both are kept; a
                second credit on the screen that is all logo.dev costs nothing,
                and removing it would be removing a working sentence. */}
            {pack === 'logodev' && (
              <p className="ig-attrib">
                Search any brand by name or domain (e.g. <code>notion.so</code>) — click a logo to copy its
                high-res image URL. Brand logos provided by{' '}
                <a href="https://logo.dev" target="_blank" rel="noopener noreferrer">Logo.dev</a>.
              </p>
            )}
          </>
        )}
      </div>
      <UIKitGuide step="icons" />

      {tileMenu && <TileMenu items={tileMenu.items} at={tileMenu.at} onClose={closeTileMenu} />}
      {groupPick && (
        <GroupSavePicker
          count={1}
          onSave={(projectId) => saveGroupIcons(groupPick.entries, { projectId, isPro, limit: customIconLimit })}
          onClose={() => setGroupPick(null)}
        />
      )}

      {(selected || addMode) && (
        <IconCustomizer
          key={selected ? (selected.id || selected.key || `${selected.pack || 'emb'}:${selected.name}`) : 'add'}
          icon={selected}
          addMode={addMode && !selected}
          isPro={isPro}
          planKnown={planKnown}
          saveLimit={customIconLimit}
          openerRef={editorOpenerRef}
          onClose={handleCloseCustomizer}
          onCopy={onCopy}
          onPick={handleIconClick}
        />
      )}
    </div>
  )
}
