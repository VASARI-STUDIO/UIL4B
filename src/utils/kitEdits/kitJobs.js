// Which job each project colour does in a kit, worked out the way the server works it out (kitPalette, then the person's colours the
// five jobs didn't take). A colour field is labelled by that job, never by its place in the list.
import { kitPalette, paletteRole } from '../systemRoles.js'
import { readBook } from '../bookModel.js'
import { colorName } from '../paletteNames.js'
import { contrastRatio, mixHex } from '../colors.js'
import { normaliseHex } from '../paletteAdjust.js'
import { replaceColour } from './colourChange.js'

export const JOB_LABELS = Object.freeze({
  ground: 'The page', action: 'Buttons and links', text: 'Text', panel: 'Panels', highlight: 'Highlight', label: 'Label', alternative: 'Extra colour',
})

// the server's order of the five kit slots, and the job each does
const FIVE = [['pine', 'action'], ['ink', 'text'], ['lilac', 'panel'], ['chalk', 'ground'], ['citron', 'highlight']]
// The two jobs the kit only gives a colour that passes its rule: which palette place asks for it, and which way a passing shade lies.
const RULED = Object.freeze({
  ground: { slot: 'chalk', at: 3, toward: '#FFFFFF', shade: 'light' },
  text: { slot: 'ink', at: 4, toward: '#000000', shade: 'dark' },
})

/** `{ key, job, hex, name, label }` for every colour the kit's pages name. */
export function kitJobs(design) {
  const slot = Object.fromEntries(kitPalette(design || {}).map((p) => [p.id, p]))
  const five = FIVE.map(([id, job]) => ({ key: job, job, hex: slot[id].hex.toUpperCase(), name: slot[id].name, label: JOB_LABELS[job] }))
  const seen = new Set(five.map((j) => j.hex))
  const extra = readBook(design || {}).palette.map((h) => h.toUpperCase()).filter((h) => !seen.has(h) && seen.add(h)).slice(0, 6)
  return [...five, ...extra.map((hex, i) => ({
    key: `alternative-${i}`, job: 'alternative', hex, name: colorName(hex),
    label: extra.length > 1 ? `${JOB_LABELS.alternative} ${i + 1}` : JOB_LABELS.alternative,
  }))]
}

/** The job a field's colour does: by the colour painted behind the name, else by the name the page draws. */
export function jobOfField(jobs, hex, word) {
  const h = String(hex || '').toUpperCase()
  return (h && jobs.find((j) => j.hex === h)) || (word && jobs.find((j) => j.name === word)) || null
}

/**
 * Is the kit's own text easy to read with this colour (4.5:1 or better)? "Text" is read on the page and the page under the text; on a
 * fill the kit sets its text colour or white. (It falls back to black when neither reads, which is what "hard" means here.)
 */
export function readsEasily(design, job, hex) {
  const slot = Object.fromEntries(kitPalette(design || {}).map((p) => [p.id, p]))
  const on = job === 'text' ? [slot.chalk.hex] : job === 'ground' ? [slot.ink.hex] : [slot.ink.hex, '#FFFFFF']
  return on.some((c) => contrastRatio(hex, c) >= 4.5)
}

/** `{ index, shade }` when the person has a colour in this job's place and the kit's rule turned it down; else null. */
export function turnedDown(design, job) {
  const rule = RULED[job]
  if (!rule || !design?.palette?.colors?.[rule.at]) return null
  return kitPalette(design).find((p) => p.id === rule.slot).token === `--color-${paletteRole(rule.at)}` ? null : { index: rule.at, shade: rule.shade }
}

/** The colour nearest the person's, same hue, that the kit's own rule takes for this job. '' when nothing was turned down. */
export function nearestShade(design, job) {
  const out = turnedDown(design, job)
  if (!out) return ''
  const rule = RULED[job]
  const from = normaliseHex(design.palette.colors[out.index])
  for (let step = 1; step <= 200; step++) {
    const hex = normaliseHex(mixHex(from, rule.toward, step / 200))
    const palette = replaceColour(design.palette, from, hex, out.index)
      || { ...design.palette, colors: design.palette.colors.map((c, i) => (i === out.index ? hex : c)) }
    if (!turnedDown({ ...design, palette }, job)) return hex
  }
  return ''
}
