// A colour as a person types or pastes it: a hex, rgb(), hsl(), oklch() or a CSS name such as "navy".
import { parseColor } from './colorFormats.js'

// Words CSS accepts as a colour that name no fixed colour of their own.
const NOT_A_COLOUR = /^(currentcolor|transparent|inherit|initial|unset|revert|revert-layer)$/i

/** The browser's own reading of a colour name, as #rrggbb, or null. */
function namedColour(name) {
  if (!/^[a-z]+$/i.test(name) || NOT_A_COLOUR.test(name)) return null
  if (typeof CSS === 'undefined' || !CSS.supports('color', name)) return null
  const ctx = document.createElement('canvas').getContext('2d')
  if (!ctx) return null
  ctx.fillStyle = name
  return /^#[0-9a-f]{6}$/i.test(ctx.fillStyle) ? ctx.fillStyle : null
}

/** `{ hex }` in capitals, `{ reason: 'transparent' }` for a see-through colour, or `{ reason: 'unreadable' }`. */
export function readTypedColour(raw, named = namedColour) {
  const text = (raw || '').trim()
  if (/^transparent$/i.test(text)) return { reason: 'transparent' }
  const parsed = parseColor(text)
  if (parsed && parsed.alpha < 1) return { reason: 'transparent' }
  const hex = parsed?.hex || named(text)
  return hex ? { hex: hex.toUpperCase() } : { reason: 'unreadable' }
}

/** True while the text could still become a longer hex, a function or a name, so nobody is corrected mid-word. */
export const stillTyping = (raw) => /^(rgba?|hsla?|oklch)\s*(\([^)]*)?$|^[a-z]+$|^#?([0-9a-f]{0,5}|[0-9a-f]{7})$/i.test((raw || '').trim())
