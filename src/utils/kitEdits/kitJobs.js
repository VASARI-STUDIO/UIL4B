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
  // An extra carries its colour's name; a second colour of the same name is numbered, "Moss 2" (the kit's own rule).
  const taken = new Set([...five.map((j) => j.name), 'Label'])
  const names = extra.map((hex) => { const n = colorName(hex) || 'Colour'; let name = n, k = 2; while (taken.has(name)) name = `${n} ${k++}`; taken.add(name); return name })
  return numbered([...five, ...extra.map((hex, i) => ({
    key: `alternative-${i}`, job: 'alternative', hex, name: names[i],
    label: extra.length > 1 ? `${JOB_LABELS.alternative} ${i + 1}` : JOB_LABELS.alternative,
  }))])
}

// The kit's pages number a name another colour already has ("Name 2"), in this order.
function numbered(jobs) {
  const seen = new Set()
  return jobs.map((job) => {
    let name = job.name
    for (let k = 2; seen.has(name.toLowerCase()); k++) name = `${job.name} ${k}`
    seen.add(name.toLowerCase())
    return name === job.name ? job : { ...job, name }
  })
}

/**
 * Which job each colour field names, field id -> job (a field that can't be matched is left out, and gets no picker).
 * `rows` are `{ id, word, paint, last, held }`: the name the page draws for the field, the colour painted behind it, the job
 * it was last matched to, and the job it keeps while its new colour is on its way to the page. `own` are the project's colours.
 *
 * The name decides. The painted colour only chooses between jobs of the same name, or stands in when no name matches: some
 * pages list their names on the bare page, so what is painted behind a name is not proof of its colour.
 */
export function matchFields(jobs, rows, own = []) {
  const out = new Map(), used = new Set(), left = []
  const take = (row, job) => { out.set(row.id, job); used.add(job.key) }
  const painted = (row) => String(row.paint || '').toUpperCase()
  // Its name is still the old colour's, which another job of the same colour may now have to itself.
  for (const row of rows) { const job = row.held && jobs.find((j) => j.key === row.held); if (job) take(row, job) }
  for (const row of rows) {
    if (out.has(row.id)) continue
    const named = row.word ? jobs.filter((j) => j.name === row.word) : []
    if (!named.length) { left.push(row); continue }
    const job = named.length === 1 ? named[0] : named.find((j) => j.hex === painted(row)) || named.find((j) => j.key === row.last)
    if (job) take(row, job)
  }
  const rest = left.filter((row) => {
    const job = jobs.find((j) => j.key === row.last && !used.has(j.key))
    if (job) take(row, job)
    return !job
  })
  const mine = new Set(own.map((c) => String(c).toUpperCase()))
  const owned = jobs.filter((j) => mine.has(j.hex))
  const free = owned.filter((j) => !used.has(j.key))
  // one field and one of the project's colours left over, with a field for every colour: they belong together
  if (rest.length === 1 && free.length === 1 && rows.length === owned.length) take(rest[0], free[0])
  else {
    for (const row of rest) {
      const job = jobs.find((j) => j.hex === painted(row) && !used.has(j.key))
      if (job && rest.filter((r) => painted(r) === painted(row)).length === 1) take(row, job)
    }
  }
  return out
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
