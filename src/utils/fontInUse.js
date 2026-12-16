// What the Font Gallery's "In use" preview works out from the opened family. The frame draws the
// scenes; every number it prints (the UI sizes, the line heights, the flag, the code line length)
// comes from here, so a different face gives a different answer.
import { bodyWeight, headingWeight } from './fontPairing.js'
import { familyRole } from './fontScenes.js'
import { BLUE, INK, IVORY, STONE, WHITE } from '../components/home/uil4bKit.js'

/** Roles that are not made for 13 to 15 px interface text. */
const SHOW_FACES = new Set(['display', 'script', 'symbol'])

/** The scenes a family gets: Article and App screen for every face, Code only for a monospace one. */
export function inUseSceneIds(font) {
  return familyRole(font).role === 'mono' ? ['article', 'app', 'code'] : ['article', 'app']
}

/**
 * The App screen's steps at interface sizes, in the shape the Type Scale scenes read. A monospace
 * face is wider per character, so it sits one size down; the face's own heading weight and body
 * weight are used for the heading and the rest.
 */
export function appSteps(font) {
  const mono = familyRole(font).role === 'mono'
  const px = mono ? { head: 14, lede: 13, base: 13, caption: 13 } : { head: 15, lede: 14, base: 14, caption: 13 }
  const lead = mono ? 1.5 : 1.45
  const row = (name, exp, previewPx, role, l) => ({ name, exp, previewPx, role, lead: l, track: 0, rem: +(previewPx / 16).toFixed(3) })
  return [
    row('Heading', 2, px.head, 'heading', 1.3),
    row('Lede', 1, px.lede, 'body', lead),
    row('Base', 0, px.base, 'body', lead),
    row('Caption', -1, px.caption, 'body', lead),
  ]
}

/** The weights the one face is set in: its own heading weight, its own body weight. */
export function inUseWeights(font) {
  return { heading: headingWeight(font), body: bodyWeight(font) }
}

/** The smallest size the App screen sets, in px. */
export const smallestPx = (steps) => Math.min(...steps.map((s) => s.previewPx))

/**
 * The flag under the App screen and Article, from the face: a display, script or symbol face
 * does not read at 13 px; a body weight under 400 is thin at 14 px. Otherwise an ok result.
 */
export function faceFlag(font, steps = appSteps(font)) {
  const { role } = familyRole(font)
  const small = smallestPx(steps)
  if (SHOW_FACES.has(role)) return { tone: 'error', text: `${font.family} is a ${role} face, hard to read at ${small} px` }
  const body = bodyWeight(font)
  if (body < 400) return { tone: 'error', text: `Lightest body weight is ${body}, thin at ${small} px` }
  return { tone: 'ok', text: `Reads at ${small} to ${Math.max(...steps.map((s) => s.previewPx))} px, body weight ${body}` }
}

/** UI L4B's own exported CSS tokens, one declaration per line. */
export const TOKEN_CSS = [
  ':root {',
  `  --color-action: ${BLUE};`,
  `  --color-ink: ${INK};`,
  `  --color-panel: ${IVORY};`,
  `  --color-ground: ${WHITE};`,
  `  --color-line: ${STONE};`,
  '  --radius-pill: 999px;',
  '  --space-2: 8px;',
  '  --space-3: 12px;',
  '  --space-4: 16px;',
  '}',
]

/** Longest line, in characters. */
export const longestLine = (lines) => lines.reduce((m, l) => Math.max(m, l.length), 0)

/** A code line over 80 characters wraps in most editors; say so, otherwise confirm. */
export function codeFlag(lines = TOKEN_CSS) {
  const n = longestLine(lines)
  return n > 80
    ? { tone: 'error', text: `Longest line is ${n} characters, over 80` }
    : { tone: 'ok', text: `Longest line is ${n} characters, ${lines.length} lines` }
}
