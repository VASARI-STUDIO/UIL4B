// The words for the upgrade popup a Free viewer gets on pressing a Pro control in the icon
// customiser or the emoji dialog. The control is left as it was; the popup names the one
// feature they tried. DOM-free so the copy is testable on its own.

import { CUSTOM_SIZE_MIN, CUSTOM_SIZE_MAX } from './iconSize.js'

/**
 * Each key is one Pro control.
 *   phrase    finishes "You were about to use ..."
 *   title     the popup heading
 *   subtitle  the line under it
 *   lock      the short line on the picture
 */
export const PRO_TRY = Object.freeze({
  'custom-size': { phrase: 'a custom export size', title: 'Save this icon at any size', subtitle: `Pro exports from ${CUSTOM_SIZE_MIN} to ${CUSTOM_SIZE_MAX} pixels.`, lock: 'Custom sizes come with Pro' },
  'line-sharp': { phrase: 'the Sharp line style', title: 'Keep the Sharp look', subtitle: 'Pro adds the Sharp and Crisp line styles.', lock: 'Sharp comes with Pro' },
  'line-crisp': { phrase: 'the Crisp line style', title: 'Keep the Crisp look', subtitle: 'Pro adds the Sharp and Crisp line styles.', lock: 'Crisp comes with Pro' },
  'line-ends-corners': { phrase: 'custom ends and corners', title: 'Mix any ends and corners', subtitle: 'Round with round is free. Pro opens every other mix.', lock: 'Custom ends and corners come with Pro' },
  'export-png': { phrase: 'PNG export', title: 'Save it as a PNG with Pro', subtitle: 'Three sizes: 1x, 2x and 4x. SVG downloads stay free.', lock: 'PNG export comes with Pro' },
  'emoji-export': { phrase: 'emoji export', title: 'Take this emoji with you', subtitle: 'Pro saves it as an SVG or PNG, in each art style.', lock: 'Emoji export comes with Pro' },
})

/** The gate id the upgrade event reports under for a key. */
export const tryGateId = (key) => `icon-try-${key}`

/** The line style key for a tile id ('sharp' or 'crisp'), or the mixed-pair key. */
export const lineTryKey = (tileId) => (tileId === 'sharp' || tileId === 'crisp' ? `line-${tileId}` : 'line-ends-corners')

/**
 * The popup copy for a key, or null for one this table does not know.
 * @returns {{ gate: string, title: string, subtitle: string, lock: string, reason: string } | null}
 */
export function tryCopy(key) {
  const f = PRO_TRY[key]
  if (!f) return null
  return {
    gate: tryGateId(key),
    title: f.title,
    subtitle: f.subtitle,
    lock: f.lock,
    reason: `use ${f.phrase}`,
  }
}
