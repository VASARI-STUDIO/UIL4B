// WHAT THE APP HEADER'S MENUS SAY — `UIL4B App.dc.html` lines 1058-1130 (the NAV
// table) and 2019-2082 (what the file renders from it).
//
// The copy is the design's, from that table, word for word. The NUMBERS in it
// are not typed: each is counted here from the data the menus list, so the
// sentence cannot be wrong on the day a tool ships.
import { createTools, DISCOVER_LIBRARIES } from '../../data/toolTree'
import { LEARN_ARTICLES } from '../../data/learnIndex'

// THE FOUR OPEN QUESTIONS (stage 1 menu). Each is one switch, set to the designer's recommendation.
// A change is one line here; nothing else reads a different value.
/** 1. Phone and coarse-pointer sheet rows end with a still picture of what the tool makes. */
export const PHONE_ROWS_SHOW_STILLS = true
/** 2. The brand-kit promo is one foot link ("Build a brand kit, step by step"), not a promo pane. */
export const BRAND_KIT_IS_FOOT_LINK = true
/** 3. With no brand yet, the stage draws a labelled sample brand ("Shown on a sample brand"). */
export const STAGE_SHOWS_SAMPLE_BRAND = true
/** 4. Learn's Soon rows become one plain "Coming" line instead of three dim rows. */
export const LEARN_SOON_AS_ONE_LINE = true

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

/** "View all create tools" — the file builds it the same way (line 2082). */
export function menuViewAll(section) {
  if (section.id === 'learn') return 'See all guides'
  return `View all ${section.label.toLowerCase()} tools`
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
