// What the header's three menus list, and in what order. Names and routes come from the tool tree.
import { toolGroups } from '../../data/toolGroups.js'
import { DISCOVER_LIBRARIES } from '../../data/toolTree.js'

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
 * The panel's columns, each a list of groups. Tools: seven rows and seven, so the whole panel fits a small laptop.
 * Learn: the guides in two columns, the second with the starting points under it.
 */
export function menuColumns(section, { showSoon = true } = {}) {
  const { families } = menuFamilies(section, { showSoon })
  const pick = (...labels) => labels.map((label) => families.find((f) => f.label === label)).filter(Boolean)
  if (section.id === 'create') return [pick('Colour', 'Icons'), pick('Typography', 'Media', 'AI', 'Soon')]
  if (section.id === 'learn') return [pick('Guides'), pick('Start here', 'Soon')].filter((column) => column.length)
  return [families]
}

/** One short name per tool, for the dashboard's tiles and the search window. */
const SHORT_NAMES = { semantic: 'Semantic', contrast: 'Contrast', 'file-converter': 'Converter', ratio: 'Aspect', '3d-converter': '3D Model' }
/** Tools whose work is done on a server, marked while the visitor has no connection. */
export const ONLINE_ONLY = new Set(['alt-text'])
export const shortToolName = (row) => SHORT_NAMES[row.id] || row.label

/** The pictures beside the rows. A failed fetch leaves the stage plain: the rows never wait for it. */
export const loadScenes = () => import('./MenuScene').catch(() => ({ default: () => null }))

/** Fetch them as soon as someone reaches for the bar, so a panel opens whole. */
export function warmMenu() {
  if (typeof window === 'undefined' || navigator.connection?.saveData || navigator.onLine === false) return
  loadScenes()
}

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
