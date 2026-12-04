// Tailwind v3 theme: the colour tokens as a `tailwind.config.js`.
//
// Colours go in theme.extend.colors, nested by role: `bg-success-500`,
// `text-success-text`, and `bg-success` for the Base (`DEFAULT`). A colour that is
// the same in both modes is its hex. A colour that changes with the mode (the state
// colours and interface roles) is a CSS variable, `var(--color-success-hover)`, and
// a small plugin in the same file writes the variables for `:root` and `.dark`, so
// the file needs no stylesheet beside it. `darkMode: 'class'` puts `.dark` on a
// parent element to switch.
//
// Names and values are the CSS file's (--color-success-hover is success.hover here).
// Pure function over a plain design object.

import { colorEntries, kebabName, assertUnique, safe, stamp, CREDIT } from './tokenColors.js'
import { cssVarName } from './designTokens.js'

/** { success: { DEFAULT, 50, …, hover } } from the entries. */
function colorTree(entries) {
  const tree = {}
  for (const e of entries) {
    const segs = e.path.slice(1)
    let node = tree
    segs.forEach((seg, i) => {
      const key = seg === '$root' ? 'DEFAULT' : seg
      if (i === segs.length - 1) node[key] = e.moded ? `var(${cssVarName(e.path)})` : e.light
      else node = (node[key] ??= {})
    })
  }
  return tree
}

const q = (s) => `'${String(s).replace(/['\\]/g, '')}'`
const keyOf = (k) => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : q(k))

function writeTree(node, indent) {
  const pad = ' '.repeat(indent)
  const rows = Object.entries(node).map(([k, v]) => (typeof v === 'string'
    ? `${pad}${keyOf(k)}: ${q(v)},`
    : `${pad}${keyOf(k)}: {\n${writeTree(v, indent + 2)}\n${pad}},`))
  return rows.join('\n')
}

const varRows = (entries, mode, pad) => entries.filter((e) => e.moded)
  .map((e) => `${pad}${q(cssVarName(e.path))}: ${q(e[mode])},`).join('\n')

/**
 * The config as a CommonJS file. `scope` 'semantic' keeps the semantic colours and
 * interface roles. `watermark` adds the free-tier credit as the last line.
 */
export function buildTailwindV3Config(design, { projectName = 'Design System', watermark = true, date = new Date(), scope = 'system' } = {}) {
  const entries = colorEntries(design, { scope })
  assertUnique(entries, kebabName, 'tailwind v3')
  const lines = [
    '/**',
    ` * ${safe(projectName)}: Tailwind v3 colours`,
    ` * Generated ${stamp(date)}.`,
    ' *',
    ' * Save as tailwind.config.js, or copy `colors` into your own theme.extend.',
    ' * Utilities: bg-success, bg-success-500, text-success-text, border-success-border.',
    ' * Dark mode is the class strategy: add class="dark" to a parent element.',
    ' * Colours that change with the mode are CSS variables, written by the plugin below.',
    ' */',
    "const plugin = require('tailwindcss/plugin')",
    '',
    '/** @type {import(\'tailwindcss\').Config} */',
    'module.exports = {',
    "  darkMode: 'class',",
    '  theme: {',
    '    extend: {',
    '      colors: {',
    writeTree(colorTree(entries), 8),
    '      },',
    '    },',
    '  },',
    '  plugins: [',
    '    plugin(({ addBase }) => {',
    '      addBase({',
    "        ':root': {",
    varRows(entries, 'light', '          '),
    '        },',
    "        '.dark': {",
    varRows(entries, 'dark', '          '),
    '        },',
    '      })',
    '    }),',
    '  ],',
    '}',
  ]
  if (watermark) lines.push('', `// ${CREDIT}`)
  return `${lines.join('\n')}\n`
}
