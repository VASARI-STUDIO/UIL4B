// What the header's three menus list, and in what order. Names and routes come from the tool tree.
import { toolGroups } from '../../data/toolGroups.js'
import { stillOf } from '../../utils/toolArt.js'
import { DISCOVER_LIBRARIES, NAV_SECTIONS } from '../../data/toolTree.js'

/** Family order is presentation; labels, routes and availability stay in the tree. */
export function menuFamilies(section, { showSoon = true } = {}) {
  const groups = (section.columns || []).flat()
  const rows = groups.flatMap((group) => group.tools).filter((row) => showSoon || !row.soon)
  const family = (label, tools) => ({ label, tools })
  let families
  if (section.id === 'create') {
    // Groups and their order come from toolGroups(), the list the home index and /tools read too.
    families = [
      ...toolGroups({ includeBeta: true }).map((g) => family(g.label, g.tools)),
      family('Soon', rows.filter((row) => row.soon)),
    ]
  } else if (section.id === 'discover') {
    families = [
      // Community sits in the same list: it is one more place to find something made.
      family('Discover', rows.filter((row) => !row.soon && (row.id === 'inspiration' || DISCOVER_LIBRARIES.some((lib) => lib.id === row.id)))),
      family('Soon', rows.filter((row) => row.soon)),
    ]
  } else {
    families = [
      family('Guides', rows.filter((row) => row.id.startsWith('learn-') && !row.soon)),
      family('Start here', rows.filter((row) => !row.id.startsWith('learn-') && !row.soon)),
    ]
  }
  return { families: families.filter((group) => group.tools.length) }
}

/**
 * The picture shelf. Tools: two rows of seven, Colour and Icons, then Typography, Media and AI.
 * Discover: one row. `soon` holds the unfinished tools, which have no picture and only show with `showSoon`.
 */
export function menuShelf(section, { showSoon = true } = {}) {
  const { families } = menuFamilies(section, { showSoon })
  const pick = (label) => families.find((f) => f.label === label)
  return {
    families: ['Colour', 'Icons', 'Typography', 'Media', 'AI', 'Discover'].map(pick).filter(Boolean),
    soon: pick('Soon')?.tools || [],
  }
}

/** One short name per tool under its picture, the same at every size and in the search window. The link keeps the full name. */
const SHORT_NAMES = { semantic: 'Semantic', contrast: 'Contrast', 'file-converter': 'Converter', ratio: 'Aspect', '3d-converter': '3D Model' }
/** Tools whose work is done on a server, marked while the visitor has no connection. */
export const ONLINE_ONLY = new Set(['alt-text'])
export const shortToolName = (row) => SHORT_NAMES[row.id] || row.label

let warmed = false
/** Fetch the menus' still pictures once the page is idle, or sooner if someone reaches for the bar,
    so a panel opens whole, with or without a connection. */
export function warmMenuArt() {
  if (warmed || typeof window === 'undefined' || navigator.connection?.saveData || navigator.onLine === false) return
  warmed = true
  const ids = NAV_SECTIONS.filter((s) => s.id !== 'learn').flatMap((s) => menuShelf(s, { showSoon: false }).families).flatMap((f) => f.tools.map(artOf))
  new Set(ids).forEach((id) => { const image = new Image(); const { srcSet, src } = stillOf(id); image.srcset = srcSet; image.src = src })
}

/** The Icon Library opens the same place from Tools and from Discover, so it keeps one picture. */
export const artOf = (row) => (row.id === 'icon-library' ? 'icons' : row.id)

/** The same words in the panel and in the phone sheet. */
const ALL = { create: 'All tools', discover: 'All libraries', learn: 'All guides' }

/** The links in the strip at the foot of the phone sheet. */
export function menuFootLinks(section) {
  const all = { label: ALL[section.id], href: section.viewAllHref }
  return section.id === 'create' ? [{ label: 'Build a brand kit', brandKit: true }, all] : [all]
}

/** The one link at the foot of each panel. */
export function menuViewAll(section) {
  return ALL[section.id]
}
