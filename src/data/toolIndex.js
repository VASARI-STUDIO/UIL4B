// THE SEARCH INDEX — derived, never typed.
//
// ── The defect this file exists to make impossible ──────────────────────────
//
// There used to be a hand-written `TOOLS` array in tools.jsx listing what the
// product contained, and a separate `CREATE_GROUPS` in toolTree.js listing what
// the router mounts. Two hand-maintained lists of the same reality. They
// drifted, and by 2026-09-03 the app could not find its own tools: typing
// `palette`, `gradient`, `contrast` or `tint` into the hero command bar all
// returned one stale row called "Colour Studio" and navigated to /create/color,
// which is the colour SALES page; `semantic` and `converter` returned nothing at
// all. Seven of the thirteen live tools could not be reached by name, including
// the Palette Builder — the destination the homepage own "Start with a palette"
// button points at.
//
// So the shape of the fix is the one src/data/legacyRoutes.js already
// established for redirects: ONE table, several consumers, and a test that
// fails the build when they disagree.
//
//   toolTree.js  owns IDENTITY  — which Create tools exist, what they are
//                                 called, where they live, and whether they are
//                                 built (`soon`). It already drove the router,
//                                 the mega-menus, route resolution and the
//                                 prerender matrix; search is simply the fifth
//                                 consumer rather than a rival list.
//   this file     owns SEARCH METADATA — the words a visitor might type, and
//                                 the one-line description a result row shows.
//                                 It can add search words to a tool. It cannot
//                                 invent a tool, rename one, or point one at a
//                                 destination the router does not have, because
//                                 it never writes a route down.
//
// Why toolTree and not CreateTool.jsx LIVE_TOOLS, which is what actually
// mounts: LIVE_TOOLS is a map of React components inside a .jsx module, so Node
// cannot import it and it cannot carry labels, keywords or grouping without
// turning the router file into the data layer. Instead `liveToolRoutes()` in
// toolTree.js states the same set, and tests/unit/search-index.test.js reads
// LIVE_TOOLS out of the .jsx source and fails if the two sets differ — so the
// "keep the two in sync" comment in toolTree.js is now checked by the build
// rather than by a human.
//
// ── Why this is .js and tools.jsx is .jsx ───────────────────────────────────
//
// Everything here is data and pure functions, so `node --test` can import it
// and run REAL queries against the REAL index. The icons are JSX, so they stay
// in tools.jsx, which composes the two and re-exports the whole public API. A
// test that could only read source text would be back to asserting against a
// copy of the truth.
// Explicit .js extensions, unlike the rest of src/: `node --test` resolves ESM
// strictly, and this module has to be importable by the test that guards it.
// src/utils/routeMeta.js does the same for the same reason.
import {
  CREATE_GROUPS,
  CREATE_HOMES_THAT_RENDER,
  DISCOVER_GROUPS,
  LEARN_GROUPS,
  createTools,
} from './toolTree.js'
import { LEGACY_REDIRECTS } from './legacyRoutes.js'
import { INPUT_FORMATS, OUTPUT_FORMATS } from '../utils/meshFormats.js'
import { searchQueries } from './searchTerms.js'

// ── Retired destinations ────────────────────────────────────────────────────
//
// legacyRoutes.js already forbids one redirect pointing at another. Nothing
// stopped the search index itself from pointing at a retired URL, and ten of
// its rows did: every /docs* entry, /prompts and /resources. A result row that
// 301s somewhere else is a search box sending you to the wrong page and then
// bouncing you — so every declared path is resolved through the same table
// that generates the redirects, once, here.
const REDIRECTS = new Map(LEGACY_REDIRECTS.map(([from, to]) => [from, to]))

/** A declared path resolved to where the visitor actually ends up. */
export function liveDestination(path) {
  let out = path
  // A chain is already forbidden by redirects.test.js; the loop guard is here
  // so a future table that grows one cannot hang the module.
  for (let hop = 0; hop < 4 && REDIRECTS.has(out); hop += 1) out = REDIRECTS.get(out)
  return out
}

/**
 * The route of a live row in one of toolTree.js's own lists, read rather than
 * typed. A row that is missing or still Soon throws at import, so a renamed or
 * withdrawn page fails the build instead of leaving search pointing at a hub.
 */
function treeRoute(rows, id) {
  const row = rows.find((r) => r.id === id)
  if (!row || row.soon) throw new Error(`toolTree.js has no live row "${id}" for the search index to point at`)
  return row.route
}

const ROUTE_PRINCIPLES = treeRoute(LEARN_GROUPS, 'principles')
const ROUTE_THEMES = treeRoute(LEARN_GROUPS, 'themes')
const ROUTE_BRAND_COLOUR = treeRoute(LEARN_GROUPS, 'brand')
const ROUTE_COMMUNITY = treeRoute(DISCOVER_GROUPS, 'inspiration')

// ── Categories ──────────────────────────────────────────────────────────────
//
// The six Create categories no longer keep their own copy of the route: `group`
// names a CREATE_GROUPS id and the path comes from that group home. `label`
// and `description` stay here because they are search-result copy, and the
// i18n keys are the ones the locale files already ship.
//
// `destination: false` marks a category that is NOT a page you can be sent to.
// CreateTool.jsx redirects a live group home to its first tool and renders the
// workshop state for a Soon one, so /create/typography, /create/imagery,
// /create/icons-emoji, /create/ai-tools and /create/components are all
// non-destinations — search used to offer all five, and "alt text" landed a
// visitor on /create/ai-tools, a URL that only bounces. The single exception is
// /create/color, and it is CREATE_HOMES_THAT_RENDER in toolTree.js that says so.
//
// Withdrawing a category row must not withdraw its WORDS. "imagery" and
// "media" were only findable through the /create/imagery row, so they are now
// keywords on the two tools that row was bouncing visitors to.
const CATEGORY_DEFS = [
  {
    id: 'color',
    group: 'colour',
    labelKey: 'categories.color.label',
    descKey: 'categories.color.description',
    label: 'Colour Studio',
    description: 'Build palettes, scales, gradients and verify accessibility.',
  },
  {
    id: 'typography',
    group: 'type',
    labelKey: 'categories.typography.label',
    descKey: 'categories.typography.description',
    label: 'Typography',
    description: 'Type scales and font pairings tuned for readability.',
  },
  {
    id: 'imagery',
    group: 'imagery',
    labelKey: 'categories.imagery.label',
    descKey: 'categories.imagery.description',
    label: 'Imagery',
    description: 'Convert and compress images, extract frames, and work out aspect ratios.',
  },
  {
    id: 'icons-emoji',
    group: 'icons',
    labelKey: 'categories.iconsEmoji.label',
    descKey: 'categories.iconsEmoji.description',
    label: 'Icons & Emoji',
    description: 'Search thousands of icons and browse emoji to copy instantly.',
  },
  {
    id: 'ui-builder',
    group: 'component',
    labelKey: 'categories.uiBuilder.label',
    descKey: 'categories.uiBuilder.description',
    label: 'UI Builder',
    description: 'Design dashboard components with live previews and CSS export.',
  },
  {
    id: 'ai',
    group: 'ai',
    labelKey: 'categories.ai.label',
    descKey: 'categories.ai.description',
    label: 'AI Tools',
    description: 'AI-powered generators for images, alt text, and more.',
  },
  {
    id: 'documentation',
    path: '/docs',
    // Not a page: /docs resolves to the Learn hub. The category stays in the
    // list because the Prompt Library and Meta & SERP Inspector rows take their pill
    // and icon from it.
    destination: false,
    labelKey: 'categories.documentation.label',
    descKey: 'categories.documentation.description',
    label: 'Documentation',
    description: 'Design principles and marketing references.',
  },
]

/** Categories with their route and destination status derived, not declared. */
export const CATEGORY_ENTRIES = CATEGORY_DEFS.map((def) => {
  const group = def.group ? CREATE_GROUPS.find((g) => g.id === def.group) : null
  const path = liveDestination(group ? group.home : def.path)
  return {
    ...def,
    path,
    destination: group ? CREATE_HOMES_THAT_RENDER.includes(group.home) : def.destination !== false,
  }
})

/** CREATE_GROUPS id → the category id a tool in that group belongs to. */
const GROUP_TO_CATEGORY = Object.fromEntries(
  CATEGORY_DEFS.filter((c) => c.group).map((c) => [c.group, c.id]),
)

// ── Search metadata for the Create tools ────────────────────────────────────
//
// Keyed by the tool OWN id in toolTree.js. A key that names no tool is a typo
// this file cannot express as a route, and search-index.test.js fails on it.
//
// Keywords carry the synonyms the label cannot: the nav calls the palette tool
// "Palette" because it sits under a "Colour" eyebrow, but a visitor types
// "palette builder", which is what the homepage calls it — and typing that used
// to return nothing at all.
export const CREATE_TOOL_SEARCH = {
  palette: {
    description: 'Generate a full palette from one colour, with tints, shades and accessible pairings.',
    keywords: ['palette', 'palette builder', 'palettes', 'colour', 'color', 'swatch', 'scheme', 'harmony', 'brand colours', 'brand colors', 'generator'],
  },
  semantic: {
    description: 'Success, warning, error and information colours derived from your brand.',
    keywords: ['semantic', 'semantic colour', 'semantic color', 'state', 'states', 'success', 'warning', 'error', 'danger', 'info', 'tokens', 'system', 'studio'],
  },
  tint: {
    description: 'Turn any colour into a production-ready tint and shade ramp.',
    keywords: ['tint', 'tints', 'shade', 'shades', 'ramp', 'steps', 'lighten', 'darken', 'scale', 'colour', 'color'],
  },
  gradient: {
    description: 'Design linear, radial, conic and mesh gradients and copy the CSS.',
    keywords: ['gradient', 'gradients', 'linear', 'radial', 'conic', 'mesh', 'css', 'background', 'fade', 'blend'],
  },
  contrast: {
    description: 'A WCAG checker: test any two colours for AA and AAA.',
    keywords: ['contrast', 'contrast checker', 'checker', 'colour', 'color', 'wcag', 'aa', 'aaa', 'accessibility', 'a11y', 'ratio', 'legibility', 'readable'],
  },
  icons: {
    description: 'Search icons from the open-source packs, then copy SVG or JSX.',
    keywords: ['icon', 'icons', 'icon library', 'svg', 'jsx', 'symbol', 'glyph', 'iconify', 'pictogram', 'export', 'download'],
  },
  emoji: {
    description: 'Browse and copy every emoji, organised by category.',
    keywords: ['emoji', 'emojis', 'emoji library', 'emoticon', 'smiley', 'unicode', 'copy', 'symbol'],
  },
  'font-gallery': {
    description: 'Browse, compare and test the Google Fonts catalogue with live specimens.',
    keywords: ['font', 'fonts', 'font gallery', 'gallery', 'browse', 'typeface', 'specimen', 'preview', 'google fonts', 'typography'],
  },
  'font-pair': {
    description: 'Curated font pairings for headlines and body, previewed live.',
    keywords: ['font', 'fonts', 'font pair', 'font pairing', 'pairing', 'pairings', 'pairs', 'combination', 'heading', 'body', 'google fonts', 'typography'],
  },
  'type-scale': {
    description: 'Modular type scale calculator with CSS and token export.',
    keywords: ['type', 'type scale', 'scale', 'modular', 'font size', 'sizes', 'ratio', 'rhythm', 'tokens', 'css', 'typography'],
  },
  'component-designer': {
    description: 'Design buttons, cards, tables and inputs with live previews and CSS export.',
    keywords: ['ui', 'component', 'components', 'component designer', 'button', 'card', 'table', 'input', 'dashboard', 'builder', 'design'],
  },
  'box-shadow': {
    description: 'Design layered CSS box shadows with a live preview.',
    keywords: ['box', 'shadow', 'shadows', 'box shadow', 'css', 'elevation', 'layer', 'drop shadow', 'neumorphic'],
  },
  'file-converter': {
    description: 'Convert and compress images and video: WebP, MP4, GIF, frames and more.',
    keywords: ['convert', 'converter', 'file converter', 'file', 'image', 'imagery', 'media', 'compress', 'resize', 'webp', 'gif', 'mp4', 'video', 'frames', 'extract', 'png', 'jpeg', 'avif', 'ezgif', 'svg', 'svg to png'],
  },
  ratio: {
    description: 'Solve any aspect ratio, resolution, PPI or diagonal from a single measurement.',
    keywords: ['ratio', 'aspect', 'aspect ratio', 'resolution', 'calculator', 'dimensions', 'resize', 'imagery', 'media', '16:9', '4:3', 'crop', 'ppi', 'diagonal', 'screen size', 'device', 'instagram', 'reel', 'banner'],
  },
  '3d-converter': {
    description: 'Open a 3D model or CAD file in the browser and convert it to another format.',
    // Every extension the converter reads or writes comes from its format
    // table, so search finds a format the moment the tool gains it.
    keywords: [
      '3d', '3d model converter', '3d converter', '3d viewer', 'viewer', 'model', 'mesh', 'convert', 'converter',
      'cad', 'blender', '3d print', 'three.js', 'beta',
      ...new Set([...INPUT_FORMATS.flatMap((f) => f.exts), ...OUTPUT_FORMATS.map((f) => f.ext)]),
    ],
  },
  'alt-text': {
    description: 'Generate accessible alt text for images in batch using AI.',
    keywords: ['alt', 'alt text', 'alt text generator', 'accessibility', 'a11y', 'ai', 'description', 'batch', 'image'],
  },
  'ai-prompt': {
    description: 'Generate detailed AI image prompts from a design brief.',
    keywords: ['ai', 'prompt', 'prompts', 'image prompt', 'openrouter', 'image', 'generator', 'midjourney', 'dalle', 'stable diffusion'],
  },
  'landing-prompts': {
    description: 'Build structured JSON prompts for generating websites with AI builders.',
    keywords: ['ai', 'landing', 'landing page', 'page', 'website', 'prompt', 'json', 'v0', 'lovable', 'bolt', 'generator'],
  },
}

/** Every Create tool, identity from toolTree.js and search words from above. */
const CREATE_TOOL_ENTRIES = createTools().map((tool) => {
  const meta = CREATE_TOOL_SEARCH[tool.id] || {}
  return {
    id: tool.id,
    label: tool.label,
    path: tool.route,
    category: GROUP_TO_CATEGORY[tool.group],
    // `soon` replaces the old hand-set `alpha` flag, which is how a LIVE tool
    // (File Converter, Alt Text) got hidden from search while a workshop one
    // (Box Shadow) was offered. One flag, and toolTree.js sets it.
    soon: tool.soon,
    description: meta.description || '',
    keywords: meta.keywords || [],
  }
})

// ── Surfaces outside the Create tree ────────────────────────────────────────
//
// toolTree.js does not own the Create-tree identity of these, so they are
// declared. Where toolTree.js lists a Learn guide, its route is read with
// treeRoute() rather than typed again, so a row can never sit on a retired path or on a hub when the
// page it names exists. Every path still goes through liveDestination().
//
// A row is only listed when a page stands behind it. Learn topics that are
// still Soon in the tree (social, SEO, marketing, AI coding) are not indexed: a
// result that promises a guide and lands on the Learn hub reads as a broken
// link. Add the row when its page ships.
//
// The three Learn guides carry no category and so no pill: Documentation is not
// a page, and a pill naming it labels the row with something that is not there.
const STATIC_TOOL_DEFS = [
  { id: 'docs-design', label: 'Design principles', path: ROUTE_PRINCIPLES, guide: true, subcategory: 'Design & Brand', description: 'Visual hierarchy, balance, and design psychology.', keywords: ['design', 'principles', 'theory', 'documentation'] },
  { id: 'docs-themes', label: 'UI Design Themes', path: ROUTE_THEMES, guide: true, subcategory: 'Design & Brand', description: 'Reference guide to major UI design trends with visual examples.', keywords: ['themes', 'trends', 'brutalism', 'glassmorphism', 'bento', 'luxury', 'design', 'style'] },
  { id: 'docs-brand', label: 'Brand Colour Guide', path: ROUTE_BRAND_COLOUR, guide: true, subcategory: 'Design & Brand', description: 'How to choose, build, and maintain a brand colour palette.', keywords: ['brand', 'colour', 'color', 'palette', '60-30-10', 'psychology', 'accessibility', 'guide'] },
  { id: 'community', label: 'Community', path: ROUTE_COMMUNITY, description: 'Browse sample designs, save your favourites and send in your work for review.', keywords: ['community', 'inspiration', 'submit', 'submit a design', 'submission', 'share', 'showcase', 'designs'] },
  { id: 'seo', label: 'Meta & SERP Inspector', path: '/seo', category: 'documentation', subcategory: 'Marketing & SEO', description: 'Live SERP + social preview, scored checklist, copy-ready meta tags, and a JSON-LD structured-data generator.', keywords: ['seo', 'meta', 'serp', 'title', 'description', 'snippet', 'preview', 'open graph', 'social', 'score', 'inspector', 'specialist', 'schema', 'json-ld', 'structured data'] },
]

const STATIC_TOOL_ENTRIES = STATIC_TOOL_DEFS.map((tool) => ({
  ...tool,
  path: liveDestination(tool.path),
  soon: false,
}))

/** The whole index, Create tools first (they are what the product sells). */
export const TOOL_ENTRIES = [...CREATE_TOOL_ENTRIES, ...STATIC_TOOL_ENTRIES]

// ── i18n ────────────────────────────────────────────────────────────────────
//
// Only ids whose shipped translation still names the same tool. A missing entry
// falls back to the registry label, which is correct-and-untranslated; a wrong
// entry would be confidently wrong in nine languages. `tools.colorStudio` is
// deliberately unmapped: the tool it names no longer exists, and pointing it at
// Semantic Colour would rename a live tool after a retired one.
export const TOOL_I18N_MAP = {
  icons: 'tools.iconLibrary',
  emoji: 'tools.emojiLibrary',
  'font-gallery': 'tools.fontGallery',
  'font-pair': 'tools.fontPairs',
  'type-scale': 'tools.typeScale',
  'alt-text': 'tools.altText',
  'docs-design': 'tools.docsDesign',
}

export function localiseWith(list, t, map) {
  return list.map((item) => {
    const prefix = map[item.id]
    if (!prefix) return item
    const label = t(prefix + '.label')
    const description = t(prefix + '.description')
    return {
      ...item,
      label: (label && label !== prefix + '.label') ? label : item.label,
      description: (description && description !== prefix + '.description') ? description : item.description,
    }
  })
}

export function localiseCategoriesWith(list, t) {
  return list.map((cat) => {
    const label = t(cat.labelKey)
    const description = t(cat.descKey)
    return {
      ...cat,
      label: (label && label !== cat.labelKey) ? label : cat.label,
      description: (description && description !== cat.descKey) ? description : cat.description,
    }
  })
}

// THE BADGE COMES FROM THE SAME FILE AS THE ROW IT LABELS.
//
// A search row shows a tool's label and description beside a pill naming its
// category. The label and description come from the registry unless
// TOOL_I18N_MAP says a shipped translation still names the same tool; the pill
// was read straight off the locale regardless. In en-US that split one row in
// half: "Palette / Generate a full palette from one COLOUR, with tints, shades
// and accessible pairings" carried a pill reading "COLOR STUDIO", and four such
// rows sat ~700px under a hero headed "COLOUR, type and tokens that stay one
// system". Typing "colour" answered in US spelling.
//
// This is NOT a case for rewriting en-US, which legitimately holds US
// spellings for the strings it actually translates. It is a case about which
// file a given row reads from: a row still carrying the registry's authored
// British keeps the registry's category name, and a row whose own words came
// from the locale takes the locale's. Either way the pill and the words beside
// it agree, in every locale rather than only in en.
export function categoryPillFor(item, cat, t) {
  if (!cat) return null
  const label = TOOL_I18N_MAP[item.id] ? t(cat.labelKey) : ''
  // The menus call this family Colour; the row says the same.
  return ((label && label !== cat.labelKey) ? label : cat.label).replace(/ Studio$/, '')
}

// Group an ordered list of tools by their `subcategory` field, preserving the
// original order both of the groups (first appearance wins) and of tools within
// each group. Tools without a `subcategory` are collected into a trailing
// group whose `subcategory` is null, so callers can render them ungrouped.
// Returns [] when no tool in the list declares a subcategory — callers can use
// that as the signal to fall back to flat rendering.
export function groupBySubcategory(tools) {
  if (!tools.some(t => t.subcategory)) return []
  const order = []
  const map = new Map()
  for (const tool of tools) {
    const key = tool.subcategory || null
    if (!map.has(key)) {
      map.set(key, [])
      order.push(key)
    }
    map.get(key).push(tool)
  }
  // Keep labelled subcategories in first-appearance order, but always sort the
  // unlabelled (null) catch-all group last so general docs trail the named ones.
  order.sort((a, b) => (a === null ? 1 : 0) - (b === null ? 1 : 0))
  return order.map(key => ({ subcategory: key, tools: map.get(key) }))
}

// ── The one query implementation ────────────────────────────────────────────
// Shared by the ⌘K CommandPalette and the homepage command bar. Both surfaces
// call THIS — a second hand-rolled filter over a hard-coded array is how a
// "search" starts offering tools the product does not have, or hiding ones it
// does. Callers pass an already-localised index so the predicate never has to
// know about i18n.
const GENERIC_QUERY_WORDS = new Set([
  'generator', 'builder', 'maker', 'tool', 'tools', 'finder', 'creator',
  'free', 'online', 'the', 'a', 'an', 'for', 'to', 'and', 'of',
])

function singularToken(word) {
  return word.length > 3 && word.endsWith('s') && !word.endsWith('ss')
    ? word.slice(0, -1) : word
}

function searchTokens(text) {
  return text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).map(singularToken)
}

function tokenMatchRank(item, q) {
  // Split the query on every non-letter, the way the index is split, so
  // "tint, generator", "tint generator." and "alt-text generator" read as the
  // words they are. A single plain word is already handled by the substring
  // checks in matchRank and matchesQuery; one with punctuation on it is not.
  const trimmed = q.trim().toLowerCase()
  const words = trimmed.split(/[^a-z0-9]+/).filter(Boolean)
  if (words.length === 0 || (words.length < 2 && words[0] === trimmed)) return 5
  const significant = words.filter(word => !GENERIC_QUERY_WORDS.has(word))
  const terms = (significant.length ? significant : words).map(singularToken)
  const allMatch = (tokens) => terms.every(word => tokens.some(token => (
    word.length <= 2 ? token === word : token.startsWith(word)
  )))
  const labelTokens = searchTokens(item.label)
  if (allMatch(labelTokens)) return 1
  const keywordTokens = [...labelTokens, ...searchTokens((item.keywords || []).join(' '))]
  if (allMatch(keywordTokens)) return 3
  if (allMatch([...keywordTokens, ...searchTokens(item.description || '')])) return 4
  return 5
}

export function matchesQuery(item, q) {
  if (item.label.toLowerCase().includes(q)) return true
  if (item.description && item.description.toLowerCase().includes(q)) return true
  if (item.keywords && item.keywords.some(k => k.includes(q))) return true
  return tokenMatchRank(item, q) < 5
}

// ── How well a row matches ──────────────────────────────────────────────────
// `matchesQuery` answers WHETHER a row matches. This answers HOW WELL, and it
// exists so that the tool whose NAME you typed is the one Enter opens —
// HomeCommandBar documents Enter as "opens the first hit", and before this the
// order was simply registry order. Typing "tint" put the Palette Builder first,
// because palette's description happens to contain the word "tints", and Enter
// took you to the wrong tool. Coarse and total on purpose; ties keep registry
// order, which is an authored sequence rather than an accident.
export function matchRank(item, q) {
  const label = item.label.toLowerCase()
  if (label.startsWith(q)) return 0
  if (label.includes(q)) return 1
  const keywords = item.keywords || []
  if (keywords.some(k => k === q)) return 2
  if (keywords.some(k => k.includes(q))) return 3
  if (item.description && item.description.toLowerCase().includes(q)) return 4
  return tokenMatchRank(item, q)
}

export const matchesAny = (item, queries) => queries.some(q => matchesQuery(item, q))
export const bestRank = (item, queries) => Math.min(...queries.map(q => matchRank(item, q)))

// Stable within a rank: the index tie-break is explicit rather than relying on
// the engine sort being stable.
function rankedMatches(list, queries) {
  return list
    .map((item, index) => ({ item, index, rank: bestRank(item, queries) }))
    .filter(entry => matchesAny(entry.item, queries))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map(entry => entry.item)
}

/**
 * The categories a visitor can be sent to. Both the typed query and the
 * empty-query list read this, so a row the search refuses to match is also not
 * offered unprompted.
 */
export function offerableCategories(categories) {
  return categories.filter((c) => c.destination !== false)
}

export function queryCommandIndex(query, { tools = [], categories = [], actions = [] }) {
  const q = query.trim().toLowerCase().replace(/\s+/g, ' ')
  if (!q) return { query: '', tools: [], categories: [], actions: [], total: 0 }
  const offered = offerableCategories(categories)
  const queries = searchQueries(q, [...tools, ...offered, ...actions], matchesQuery)
  const hitTools = rankedMatches(tools, queries)
  // A category row is only offered when it is somewhere you can be SENT. The
  // filter lives inside the shared query rather than at each caller, because a
  // caller that forgets it starts navigating visitors to URLs that only bounce
  // — which is what "alt text" did, landing on /create/ai-tools.
  const hitCats = rankedMatches(offered, queries)
  const hitActions = rankedMatches(actions, queries)
  return {
    query: q,
    tools: hitTools,
    categories: hitCats,
    actions: hitActions,
    total: hitTools.length + hitCats.length + hitActions.length,
  }
}

// ── Example terms for a search placeholder ──────────────────────────────────
// The homepage hero bar types these one character at a time, and the PillNav
// search field types the same list into a <span> (its field is a button, so it
// has no placeholder attribute to drive). They stand in for the "Try …" chips
// that were removed: they are the only thing left telling a
// visitor what is in the box. That makes correctness the whole point, which is
// why they are SELECTED FROM THE REGISTRY rather than written down — PillNav
// used to keep its own array and it had already gone wrong, advertising
// "palette builder" and "contrast checker", both of which returned "No results",
// and "gradients", which landed on the colour sales page.
//
// `/create/` only, because those are the things a visitor can go and make;
// docs and resources are findable in the bar but are not what the hero sells.
// The length cap keeps a term inside the input at 390px — "Aspect & Resolution
// Calculator" is 30 characters and truncates mid-word, which reads as a bug.
//
// THIS FUNCTION APPLIES THE WORKSHOP FILTER ITSELF, and that is the whole
// point of the 2026-09-05 revision. It used to say “caller passes an
// already-soon-filtered list” and leave `soon` to the two call sites — which
// made it a helper that answered a SIMILAR question to the one its callers were
// asking. Both happened to filter correctly, so nothing was wrong on screen;
// what was wrong is that nothing could go wrong ONLY BY LUCK. Handed the plain
// registry it returned Component Designer, Box Shadow, Auto-Builder, Image
// Prompt and Landing-Page Prompt — five tools with no page behind them — and
// the suite could not see it, because the existing assertion pre-filtered its
// own input and then checked the result was filtered.
//
// A third surface is the realistic way that lands: someone adds hints somewhere
// new, reads the signature, passes `localiseTools(t)`, and ships the persistent
// nav advertising a tool that does not exist. That is the same defect this
// function was written to end, arriving through the function itself.
//
// So the rule lives in ONE place and no caller can decline it. The `!tl.soon`
// filters still at the call sites are not redundant: they narrow the list those
// components ALSO feed to queryCommandIndex, which is a different question.
export const HINT_MAX_LEN = 20
export function searchHints(tools) {
  return tools
    .filter(tool => !tool.soon
      && tool.path.startsWith('/create/')
      && tool.label.length <= HINT_MAX_LEN)
    .map(tool => tool.label)
}
