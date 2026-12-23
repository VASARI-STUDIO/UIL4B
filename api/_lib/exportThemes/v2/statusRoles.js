// The status colours a person set (design.states: a preset or custom hue for success, warning, error and information, the purple
// Information family and the Base step) laid over a theme's roles, so every page that shows a status colour shows theirs.
// A project that never set any of it returns null and the kit keeps its own.
import { semanticShades, SEMANTIC_STEPS, readSemanticStates } from '../../../../src/data/semanticPresets.js'
import { ratio } from '../engine/color.js'

// The page and the tint the Semantic Colour tool measures its text on (GROUNDS and washOver in src/utils/semanticRoleModel.js, a file the
// deployed function does not carry). tests/unit/export-kit-free-pages.test.js compares the two.
const GROUNDS = { light: '#FFFFFF', dark: '#111215' }
const washOver = (ground, hex, amount = 0.14) => `#${[1, 3, 5].map((i) => Math.round(parseInt(ground.slice(i, i + 2), 16) * (1 - amount) + parseInt(hex.slice(i, i + 2), 16) * amount).toString(16).padStart(2, '0')).join('')}`

const ROLE_OF = { success: 'success', warning: 'warning', danger: 'error', info: 'info' }
const KEYS = ['success', 'warning', 'error', 'info', 'infoHue', 'baseStep']

/** True when the saved states carry at least one value the person chose. */
export function ownStates(states) {
  return !!states && typeof states === 'object' && KEYS.some((k) => states[k] !== undefined && states[k] !== null)
}

// The colour at the Base step, moved along the ramp (darker on a light ground, lighter on a dark one) only as far as it takes to
// read at 4.5:1 on every ground: the same readable-step rule the app's own kit colours use.
function readable(shades, from, grounds, dir) {
  for (let i = from; i >= 0 && i < shades.length; i += dir) if (grounds.every((g) => ratio(shades[i], g) >= 4.5)) return i
  return dir > 0 ? shades.length - 1 : 0
}

/**
 * { light, dark } status tones, `role: { hex, step, base, tint }` for success, warning, danger and info; null when none were set.
 * `asTool` also asks for what the Semantic Colour tool asks of its text colour: 4.5:1 on its own page and on the colour's own tint.
 * `darkCard` asks for 4.5:1 on that dark ground's faint tint of the colour as well.
 */
export function statusTones(states, roles, { asTool = false, darkCard = '' } = {}) {
  if (!ownStates(states)) return null
  const shades = semanticShades(states)
  const at = SEMANTIC_STEPS.indexOf(readSemanticStates(states).baseStep)
  const grounds = (r) => [r.surface, r.raised, r.sunken].filter(Boolean)
  const out = { light: {}, dark: {} }
  for (const [key, id] of Object.entries(ROLE_OF)) {
    const s = shades[id]
    const on = (mode) => [...grounds(roles[mode]), ...(asTool ? [GROUNDS[mode], washOver(GROUNDS[mode], s[at])] : []), ...(darkCard && mode === 'dark' ? [washOver(darkCard, s[at], 0.07)] : [])]
    const li = readable(s, at, on('light'), 1), di = readable(s, at, on('dark'), -1)
    out.light[key] = { hex: s[li], step: SEMANTIC_STEPS[li], base: s[at], tint: s[0] }
    out.dark[key] = { hex: s[di], step: SEMANTIC_STEPS[di], base: s[at], tint: s[9] }
  }
  return out
}

/** `roles` with the person's status colours in place of the kit's, plus `info` (which a kit's own roles do not have). */
export function withStatusRoles(roles, tones) {
  if (!tones) return roles
  const lay = (mode) => ({ ...roles[mode], ...Object.fromEntries(Object.entries(tones[mode]).map(([k, v]) => [k, v.hex])) })
  return { light: lay('light'), dark: lay('dark') }
}
