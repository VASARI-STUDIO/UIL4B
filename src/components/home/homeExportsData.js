// Data for the homepage exports section: the UI L4B kit ramp, card 2's rows and
// copy, and card 3's project pill. Plain functions for unit tests.

import { tintsFor } from '../../utils/projectTints.js'
import { tintLabelsFor } from '../../utils/tintLabels.js'
import { FREE_SAVE_LIMITS } from '../../config/plans.js'
import { numberWord } from '../../config/planFacts.js'
import {
  EXPORT_THEMES,
  EXPORT_THEME_EXPORTS,
  themeExports,
} from '../../config/exportFormats.js'
import { freeEditionKitNames } from '../../config/exportThemePicker.js'
import { ratio } from '../spectrum/spectrumKit.js'
import { BLUE } from './uil4bKit.js'

// The kit's primary (L4B Blue). Every colour on the card is derived from it.
export { BLUE }

/**
 * The palette tool's ramp for L4B Blue: ten steps, 50 to 900, made by
 * the app's own tint function. The 500 step is the brand colour itself (the tool
 * returns the nearest rounded hex there), so the row marked primary is exact.
 * Each step carries the ink that reads on it and its contrast grade.
 */
export function kitRamp(seed = BLUE) {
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

// A row's tag: the offered themes an export is free in, as "Free in 2 themes", or the theme's name when it is one; "Pro" in none.
// A hidden theme is not offered, so it never counts. The guidelines also count the free kit, when one is set.
export function freeTagFor(exportId) {
  const free = EXPORT_THEMES.filter((t) => !t.hidden && themeExports(t.id).some((e) => e.id === exportId && !e.pro)).map((t) => t.name)
  const kit = exportId === 'brand-guidelines' ? freeEditionKitNames() : ''
  if (kit) free.push(kit)
  if (!free.length) return 'Pro'
  return free.length === 1 ? `Free in ${free[0]}` : `Free in ${free.length} themes`
}

// Card 2's rows are the exports a theme offers. The brand kit is inside
// the brand book; `art` names the picture each row brings forward.
// ships with the export themes
export function exportRows() {
  const byId = Object.fromEntries(EXPORT_THEME_EXPORTS.map((e) => [e.id, e]))
  const sub = {
    'brand-guidelines': 'Four kits, as PNG pages, a website or HTML',
  }
  return Object.keys(byId).map((id) => ({
    id,
    art: id,
    name: byId[id].name,
    sub: sub[id],
    tag: freeTagFor(id),
  }))
}

const joinAnd = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`)

// Card 2's paragraph and note: the kits the export dialog offers, read from the kit registry.
// ships with the export themes
export function exportCopy() {
  const kits = EXPORT_THEMES.filter((t) => !t.hidden).map((t) => t.name)
  const free = freeEditionKitNames()
  const pro = kits.filter((n) => n !== free)
  return {
    body: `Your colour, type and spacing leave as a brand guidelines kit: book PNG pages, a guidelines website or HTML. Pick a kit: ${joinAnd(kits)}.`,
    note: free
      ? `${free} is free. ${joinAnd(pro)} ${pro.length === 1 ? 'is' : 'are'} Pro, and so are the other file types.`
      : `${joinAnd(kits)} ${kits.length === 1 ? 'is' : 'are'} Pro.`,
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
