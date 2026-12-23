// The scale the Font Pair app screen shows: a base size and a ratio, with each step worked out.
import { stepName, stepPx } from '../../../utils/fluidType.js'

const NAMES = {
  1.067: ['Minor second', 'Very tight, for data-dense tables'],
  1.125: ['Major second', 'Compact product UI'],
  1.2: ['Minor third', 'A safe default for applications'],
  1.25: ['Major third', 'The common web default'],
  1.333: ['Perfect fourth', 'Marketing and landing pages'],
  1.414: ['Augmented fourth', 'Editorial, print-like'],
  1.5: ['Perfect fifth', 'Bold, display-led layouts'],
  1.618: ['Golden ratio', 'Few steps, big jumps'],
  2: ['Octave', 'Poster scale, two or three steps only'],
}

/** A step above the base takes its size plus 8px as a line height, between 1.1 and 1.5. */
export function stepLead(exp, px) {
  if (exp <= 0) return 1.5
  return Math.round(Math.min(1.5, Math.max(1.1, 1 + 8 / px)) * 20) / 20
}

/** { base, ratioLabel, hint, list: [{name, px, lead}] } from a base size and a ratio, 4 up and,
 * when it is still readable (12px or more), 1 down. */
export function pairScale(base, ratio) {
  const key = Object.keys(NAMES).find((k) => Math.abs(+k - ratio) < 0.0005)
  const [name, hint] = key ? NAMES[key] : ['Custom ratio', '']
  const list = []
  for (let exp = 4; exp >= -1; exp -= 1) {
    const px = stepPx(base, ratio, exp, 'none')
    if (exp < 0 && px < 12) continue
    list.push({ name: stepName(exp), px, lead: stepLead(exp, px) })
  }
  return { base, ratioLabel: `${name} ${+(+ratio).toFixed(3)}`, hint, list }
}
