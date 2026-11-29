// The words for the upgrade popup a Free viewer gets on pressing a Pro control in the icon
// customiser or the emoji dialog. The control is left as it was; the popup names the one
// feature they tried. DOM-free so the copy is testable on its own.

/**
 * Each key is one Pro control.
 *   phrase  finishes "You just tried ..."
 *   title   the popup heading
 *   lock    the short line on the picture
 */
export const PRO_TRY = Object.freeze({
  'custom-size': { phrase: 'a custom export size', title: 'Custom export sizes are Pro', lock: 'Custom sizes are Pro' },
  'line-sharp': { phrase: 'the Sharp line style', title: 'The Sharp line style is Pro', lock: 'Sharp is Pro' },
  'line-crisp': { phrase: 'the Crisp line style', title: 'The Crisp line style is Pro', lock: 'Crisp is Pro' },
  'line-ends-corners': { phrase: 'custom ends and corners', title: 'Custom ends and corners are Pro', lock: 'Custom ends and corners are Pro' },
  'export-png': { phrase: 'PNG export', title: 'PNG export is Pro', lock: 'PNG export is Pro' },
  'emoji-export': { phrase: 'emoji export', title: 'Emoji export is Pro', lock: 'Emoji export is Pro' },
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
    subtitle: `You just tried ${f.phrase}, a Pro feature. Upgrade to keep using it.`,
    lock: f.lock,
    reason: `use ${f.phrase}`,
  }
}
