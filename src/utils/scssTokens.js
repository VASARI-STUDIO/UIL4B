// SCSS tokens: the colour tokens as variables and two maps, one per mode.
//
//   $color-success-500: #16a34a;        every colour, as the CSS file names it
//   $semantic-light: (success-hover: $color-success-hover, …);
//   $semantic-dark:  (success-hover: #4ade80, …);
//
// The maps hold the colours that have a value in each mode (the state colours and
// the interface roles), keyed without the `color-` prefix, so a mixin can read
// `map.get($semantic-dark, success-hover)`. The variables are the light values.
// Pure function over a plain design object.

import { colorEntries, kebabName, assertUnique, safe, stamp, CREDIT } from './tokenColors.js'

const mapBlock = (name, rows) => [`${name}: (`, ...rows, ');']

/**
 * The file as a string. `scope` 'semantic' keeps the semantic colours and interface
 * roles. `watermark` adds the free-tier credit as the last line.
 */
export function buildScssTokens(design, { projectName = 'Design System', watermark = true, date = new Date(), scope = 'system' } = {}) {
  const entries = colorEntries(design, { scope })
  assertUnique(entries, kebabName, 'scss')
  const key = (e) => kebabName(e.path).slice('color-'.length)
  const moded = entries.filter((e) => e.hasDark)
  const lines = [
    '// ' + safe(projectName) + ': colour tokens',
    `// Generated ${stamp(date)}.`,
    '//',
    '// $color-<role>-<step>, $color-<role>-<state>   the light value of every colour',
    '// $semantic-light, $semantic-dark               one map per mode, keyed without the',
    '//                                               "color-" prefix: map.get($semantic-dark, success-hover)',
    '',
  ]
  for (const e of entries) lines.push(`$${kebabName(e.path)}: ${e.light};`)
  lines.push('')
  lines.push(...mapBlock('$semantic-light', moded.map((e, i) => `  ${key(e)}: $${kebabName(e.path)}${i < moded.length - 1 ? ',' : ''}`)))
  lines.push('')
  lines.push(...mapBlock('$semantic-dark', moded.map((e, i) => `  ${key(e)}: ${e.dark}${i < moded.length - 1 ? ',' : ''}`)))
  if (watermark) lines.push('', `// ${CREDIT}`)
  return `${lines.join('\n')}\n`
}
