// WHAT THE APP HEADER'S MENUS SAY — `UIL4B App.dc.html` lines 1058-1130 (the NAV
// table) and 2019-2082 (what the file renders from it).
//
// The copy is the design's, from that table, word for word. The NUMBERS in it
// are not typed: each is counted here from the data the menus list, so the
// sentence cannot be wrong on the day a tool ships.
import { toolGroups } from '../../data/toolGroups.js'
import { createTools, DISCOVER_LIBRARIES } from '../../data/toolTree.js'
import { LEARN_ARTICLES } from '../../data/learnIndex.js'

const WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
  'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty']

/** 13 → "Thirteen". Numbers past twenty stay numerals. */
export function numberWord(n) {
  return WORDS[n] || String(n)
}

/** Live = opens a working tool today: not Soon, and not Beta. */
export function liveCreateToolCount() {
  return createTools().filter((t) => !t.soon && !t.beta).length
}

/** Beta = opens a working tool with a stated limit: listed, not Soon, flagged beta. */
export function betaCreateToolCount() {
  return createTools().filter((t) => !t.soon && t.beta).length
}

export function liveLibraryCount() {
  return DISCOVER_LIBRARIES.length
}

export function publishedGuideCount() {
  return LEARN_ARTICLES.length
}

/**
 * The menu's columns, as the design stacks them. Create is three columns in
 * the tree already. Discover and Learn are two in the file (Browse | Community
 * + Your library; Guides | Foundations + Growth and help), while the tree deals
 * each group into its own column, so every column after the first is stacked
 * into one. Presentation only: the tree's own shape is untouched.
 *
 * `showSoon: false` drops every unfinished row first, and any column or stack
 * that leaves empty, so a visitor who may not see unfinished pages is never
 * shown a heading over nothing.
 */
export function menuStacks(section, { showSoon = true } = {}) {
  const all = section.columns || []
  const cols = showSoon
    ? all
    : all
      .map((stack) => stack
        .map((col) => ({ ...col, tools: col.tools.filter((t) => !t.soon) }))
        .filter((col) => col.tools.length))
      .filter((stack) => stack.length)
  if (section.id === 'create' || cols.length <= 2) return cols
  return [cols[0], cols.slice(1).flat()]
}

const FAMILY_HUE = { Colour: 'colour', Typography: 'type', Icons: 'icons', Media: 'media', AI: 'ai' }

/** Family order is presentation; labels, routes and availability stay in the tree. */
export function menuFamilies(section, { showSoon = true } = {}) {
  const groups = (section.columns || []).flat()
  const rows = groups.flatMap((group) => group.tools).filter((row) => showSoon || !row.soon)
  const family = (label, tools, hue, list = false) => ({ label, tools, hue, list })
  let families
  if (section.id === 'create') {
    // Groups and their order come from toolGroups(), the list the home index and /tools read too;
    // only the hover hue is the menu's own.
    families = [
      ...toolGroups({ includeBeta: true }).map((g) => family(g.label, g.tools, FAMILY_HUE[g.label] || 'neutral')),
      family('Soon', rows.filter((row) => row.soon), 'learn'),
    ]
  } else if (section.id === 'discover') {
    families = [
      family('Libraries', rows.filter((row) => DISCOVER_LIBRARIES.some((lib) => lib.id === row.id)), 'discover'),
      family('Inspiration', rows.filter((row) => row.id === 'inspiration'), 'discover'),
      family('Your library', rows.filter((row) => row.id === 'collections'), 'discover'),
    ]
  } else {
    families = [
      family('Guides', rows.filter((row) => row.id.startsWith('learn-') && !row.soon), 'learn', true),
      family('Foundations', rows.filter((row) => !row.id.startsWith('learn-') && !row.soon), 'learn'),
    ]
  }
  return { families: families.filter((group) => group.tools.length) }
}

/**
 * The desktop panel's columns, each a stack of groups. Tools: Colour, then
 * Typography, then Icons, Media and AI stacked. Discover: Libraries, then
 * Inspiration and Your library stacked. Learn: the guides dealt into two
 * columns ("Guides", "More guides"), then Foundations. The Soon group (shown
 * only when `showSoon`) sits under Typography, the shortest column.
 */
export function menuColumns(section, { showSoon = true } = {}) {
  const { families } = menuFamilies(section, { showSoon })
  const pick = (...labels) => labels.map((label) => families.find((f) => f.label === label)).filter(Boolean)
  let cols
  if (section.id === 'create') cols = [pick('Colour'), pick('Typography', 'Soon'), pick('Icons', 'Media', 'AI')]
  else if (section.id === 'discover') cols = [pick('Libraries'), pick('Inspiration', 'Your library')]
  else {
    const [guides] = pick('Guides')
    const half = guides ? Math.ceil(guides.tools.length / 2) : 0
    cols = [
      guides ? [{ ...guides, list: false, tools: guides.tools.slice(0, half) }] : [],
      guides ? [{ ...guides, label: 'More guides', list: false, tools: guides.tools.slice(half) }].filter((g) => g.tools.length) : [],
      pick('Foundations'),
    ]
  }
  return cols.filter((col) => col.length)
}

export function menuFootLinks(section, { phone = false } = {}) {
  const links = [{ label: phone ? (section.id === 'learn' ? 'All guides' : (section.id === 'create' ? 'All tools' : `All ${section.id} tools`)) : menuViewAll(section), href: section.viewAllHref }]
  if (section.id === 'create' && phone) links.push({ label: 'Build a brand kit', brandKit: true })
  return links
}

export function menuPinNote(signedIn) {
  return signedIn ? 'Star a tool here and it joins your dashboard pins.' : 'Sign in, and the tools you star here join your dashboard.'
}

export function menuSheetCount(section) {
  if (section.id === 'create') return `${liveCreateToolCount()} tools${betaCreateToolCount() ? ` and ${numberWord(betaCreateToolCount()).toLowerCase()} in beta` : ''}`
  if (section.id === 'discover') return `${liveLibraryCount()} libraries, free to browse`
  return `${publishedGuideCount()} guides, more on the way`
}

/** The foot's left-hand line (NAV[i][2] in the file). */
export function menuFootNote(section) {
  if (section.id === 'create') {
    const live = numberWord(liveCreateToolCount())
    const beta = betaCreateToolCount()
    const betaPart = beta ? ` and ${numberWord(beta).toLowerCase()} in beta` : ''
    return `${live} live tools${betaPart}, across colour, type, icons, media and AI.`
  }
  if (section.id === 'discover') return `${numberWord(liveLibraryCount())} libraries, free to browse.`
  return `${numberWord(publishedGuideCount())} published guides, more on the way.`
}

/** "View all tools" for Tools, "View all discover tools" for Discover. */
export function menuViewAll(section) {
  if (section.id === 'learn') return 'See all guides'
  if (section.id === 'create') return 'View all tools'
  return section.id === 'discover' ? 'View all libraries' : `View all ${section.label.toLowerCase()} tools`
}

/** The promo pane's title, blurb and button label (NAV[i][3] in the file). */
export function menuPromo(section) {
  if (section.id === 'create') {
    return {
      title: 'Build your brand kit, step by step',
      blurb: 'A guided flow through colour, fonts, type scale and icons. Everything saves as you go, then exports as one system.',
      cta: 'Build a brand kit',
    }
  }
  if (section.id === 'discover') {
    return {
      title: 'Palettes, gradients, fonts, icons and buttons',
      blurb: `${numberWord(liveLibraryCount())} libraries you can open without an account, each with a way straight into the tool that finishes the job.`,
      cta: 'Open Discover',
      href: '/discover',
    }
  }
  return {
    title: 'Understand the why',
    blurb: 'Principles, theme systems and guides that make your interfaces hold up under real content.',
    cta: 'Read the guides',
    href: '/learn',
  }
}
