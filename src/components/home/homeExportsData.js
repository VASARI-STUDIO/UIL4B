// Data for the homepage exports section: the Kerbside ramp, card 2's rows and
// copy, and card 3's project pill. Plain functions so a unit test can run them
// with the export themes switch both ways.

import { tintsFor } from '../../utils/projectTints.js'
import { tintLabelsFor } from '../../utils/tintLabels.js'
import { FREE_SAVE_LIMITS } from '../../config/plans.js'
import { THEME_FACTS, numberWord } from '../../config/planFacts.js'
import {
  EXPORT_GROUPS,
  EXPORT_THEMES_LIVE,
  EXPORT_THEMES,
  EXPORT_THEME_EXPORTS,
  isGroupPro,
  themeExports,
} from '../../config/exportFormats.js'
import { EXPORT_TYPES } from '../../config/dialogExport.js'
import { GUIDELINES_ONLY_PAGES, GUIDELINES_PAGES, UI_KIT_PAGES, freeEditionKitNames, themedFile } from '../../config/exportThemePicker.js'
import { ratio } from '../spectrum/spectrumKit.js'

// Kerbside's primary. Every colour on the card is derived from it.
export const SIGNAL = '#FF5A1F'

/**
 * The palette tool's ramp for the Signal colour: ten steps, 50 to 900, made by
 * the app's own tint function. The 500 step is the brand colour itself (the tool
 * returns the nearest rounded hex there), so the row marked primary is exact.
 * Each step carries the ink that reads on it and its contrast grade.
 */
export function kerbsideRamp(seed = SIGNAL) {
  const labels = tintLabelsFor(10)
  const scale = tintsFor(seed).scale.slice(0, 10)
  return scale.map((made, i) => {
    const hex = labels[i] === '500' ? seed : made
    const dark = ratio(hex, '#0B0C0E')
    const light = ratio(hex, '#FFFFFF')
    const best = Math.max(dark, light)
    const grade = best >= 7 ? 'AAA' : best >= 4.5 ? 'AA' : best >= 3 ? 'AA large' : 'Fails'
    return {
      step: labels[i],
      hex,
      primary: labels[i] === '500',
      ink: dark >= light ? '#0B0C0E' : '#FFFFFF',
      ground: dark >= light ? 'black' : 'white',
      grade: `${grade} ${(Math.floor(best * 10) / 10).toFixed(1)}`,
    }
  })
}

// ships with the export themes
// A row's tag: the offered themes an export is free in, as "Free in 2 themes", or the theme's name when it is one; "Pro" in none.
// A hidden theme is not offered, so it never counts. The guidelines also count the free kit, when one is set.
export function freeTagFor(exportId) {
  const free = EXPORT_THEMES.filter((t) => !t.hidden && themeExports(t.id).some((e) => e.id === exportId && !e.pro)).map((t) => t.name)
  const kit = exportId === 'brand-guidelines' ? freeEditionKitNames() : ''
  if (kit) free.push(kit)
  if (!free.length) return 'Pro'
  return free.length === 1 ? `Free in ${free[0]}` : `Free in ${free.length} themes`
}

// ships with the export themes
// Card 2's rows. With the themes live they are the exports a theme offers, in
// the order the card brings them forward (the brand kit is inside the brand book); otherwise they are what the export
// panel makes today (the guidelines deck, the design system book, the UI kit),
// read from the panel's own rows. `art` names the picture the row brings forward.
export function exportRows(live = EXPORT_THEMES_LIVE) {
  if (live) {
    const byId = Object.fromEntries(EXPORT_THEME_EXPORTS.map((e) => [e.id, e]))
    // The guidelines run from the short themes' page count to the full set; the PDF opens in a print window.
    const sub = {
      'brand-guidelines': `${GUIDELINES_ONLY_PAGES} to ${GUIDELINES_PAGES} pages, as PDF or HTML`,
      'brand-book': 'An offline HTML site with the brand kit inside, or PDF and PNG pages',
      'ui-kit': `One zip: ${UI_KIT_PAGES} pages, a code package and an example app`,
    }
    return ['brand-guidelines', 'brand-book', 'ui-kit'].map((id) => ({
      id,
      art: id,
      name: byId[id].name,
      sub: sub[id],
      tag: freeTagFor(id),
    }))
  }
  const group = (id) => EXPORT_GROUPS.find((g) => g.id === id)
  return [['guidelines', 'brand-guidelines'], ['book', 'brand-book'], ['kit', 'ui-kit']].map(([gid, art]) => ({
    id: gid,
    art,
    name: group(gid).name,
    sub: group(gid).desc,
    tag: isGroupPro(gid) ? 'Pro' : 'Free',
  }))
}

const joinAnd = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`)
// Lower-case the first word, but leave an initialism such as "UI" alone.
const lowerFirst = (n) => (/^[A-Z]{2}/.test(n) ? n : n.charAt(0).toLowerCase() + n.slice(1))

// ships with the export themes
// What the export dialog offers, read from its own list: the groups on its rail, the tabs under them, and the tabs
// whose files take a theme.
export function dialogOffer() {
  const tabs = EXPORT_TYPES.flatMap((t) => t.categories)
  return {
    groups: EXPORT_TYPES.map((t) => t.name),
    tabCount: tabs.length,
    themed: tabs.filter((c) => c.files.some((f) => themedFile(f))).map((c) => c.name),
  }
}

// ships with the export themes
// Card 2's paragraph and note.
export function exportCopy(live = EXPORT_THEMES_LIVE) {
  if (live) {
    const offer = dialogOffer()
    return {
      body: `Your colour, type and spacing leave as ${numberWord(offer.tabCount)} exports in ${numberWord(offer.groups.length)} groups: ${joinAnd(offer.groups.map(lowerFirst))}. Choose from ${THEME_FACTS.countWord} themes for the ${joinAnd(offer.themed.map(lowerFirst))}.`,
      // The card has a fixed height, so its note is one line and the row tags say what is free in which theme.
      // With no offered Free theme the note says what is free instead ("The UI kit in Standards is free.").
      note: `${THEME_FACTS.freeThemesLine || THEME_FACTS.freeOnlyLine}.`,
    }
  }
  const rows = exportRows(false)
  // Lower-case the first word, but leave an initialism such as "UI" alone.
  const lower = (n) => (/^[A-Z]{2}/.test(n) ? n : n.charAt(0).toLowerCase() + n.slice(1))
  const names = rows.map((r) => lower(r.name))
  const pro = rows.filter((r) => r.tag === 'Pro').map((r) => lower(r.name))
  const free = rows.filter((r) => r.tag !== 'Pro').map((r) => r.name)
  return {
    body: `Your colour, type and spacing leave as ${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}.`,
    note: `The ${free.join(' and ')} ${free.length > 1 ? 'are' : 'is'} free. The ${pro.join(' and ')} ${pro.length > 1 ? 'are' : 'is'} Pro.`,
  }
}

// Card 3's pill and the sentence under the copy, from the Free project limit.
// `shown` is how many sample projects the card draws.
export function projectsLimit(shown) {
  const limit = FREE_SAVE_LIMITS.projects
  return {
    pill: `${shown} of ${limit}`,
    pillLong: ' projects on Free',
    note: `${numberWord(limit).replace(/^./, (c) => c.toUpperCase())} projects on Free, unlimited on Pro.`,
    // The card shows a full account; the pill must not claim more than the limit allows.
    full: shown >= limit,
  }
}
