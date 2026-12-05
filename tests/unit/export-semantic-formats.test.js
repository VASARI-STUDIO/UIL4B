// The six colour formats added with the semantic export (Tailwind v3, SCSS, Tokens Studio,
// Swift, Android XML, Compose): each file is well formed, and every role's Base colour in it
// is the one the CSS file carries, for the system scope and the semantic scope.
import test from 'node:test'
import assert from 'node:assert/strict'
import { buildCodeFile } from '../../src/utils/codeFiles.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'
import { freeWayOut } from '../../src/config/dialogExport.js'

const ROLES = ['success', 'warning', 'error', 'info']
// A design with a changed Base step and hues, so a format that ignored the design would disagree with the CSS.
const DESIGN = { ...DEFAULT_DESIGN, states: { ...(DEFAULT_DESIGN.states || {}), error: 1, warning: 2, baseStep: '600' } }
const build = (id, scope) => buildCodeFile(id, DESIGN, { projectName: 'Lumen', watermark: false, scope })

// Brace balance for Swift, Kotlin and SCSS; strings and comments are not stripped because none of the files print a brace there.
function balanced(text) {
  const stack = []
  const pair = { ')': '(', ']': '[', '}': '{' }
  for (const ch of text) {
    if ('([{'.includes(ch)) stack.push(ch)
    else if (')]}'.includes(ch) && stack.pop() !== pair[ch]) return false
  }
  return stack.length === 0
}

// Tag balance for the Android file: comments and the declaration are dropped, then every open tag must close in order.
function tagsBalanced(text) {
  const body = text.replace(/<!--[\s\S]*?-->/g, '').replace(/<\?xml[^?]*\?>/g, '')
  const stack = []
  const re = /<(\/?)([A-Za-z][\w.-]*)([^>]*?)(\/?)>/g
  let m
  while ((m = re.exec(body))) {
    if (m[4]) continue
    if (m[1]) { if (stack.pop() !== m[2]) return false } else stack.push(m[2])
  }
  return stack.length === 0 && /<resources>/.test(body)
}

// Each role's Base colour as the CSS file declares it (`--color-<role>: #hex`, first, in :root).
const baseFromCss = (css) => Object.fromEntries(ROLES.map((r) => [r, new RegExp(`--color-${r}:\\s*(#[0-9a-fA-F]{6})`).exec(css)?.[1]?.toLowerCase()]))

// Hex values of a role's Base in each format, found by the format's own naming. A name may carry a `Base` suffix.
const find = (text, re) => re.exec(text)?.[1]?.toLowerCase()
const BASE = {
  'tailwind-v3': (t, r) => {
    const mod = { exports: {} }
    new Function('module', 'require', t)(mod, () => (fn) => fn)
    const v = mod.exports.theme.extend.colors[r]?.DEFAULT ?? mod.exports.theme.extend.colors[r]
    return typeof v === 'string' ? v.toLowerCase() : undefined
  },
  scss: (t, r) => find(t, new RegExp(`^\\$color-${r}: (#[0-9a-fA-F]{6});`, 'm')),
  'tokens-studio': (t, r) => {
    // The Base sits in the light set, as a literal or a reference to a step; follow references through the sets.
    const doc = JSON.parse(t)
    const at = (set, path) => path.reduce((n, k) => n?.[k], doc[set])
    let v = at('light', ['color', r, 'DEFAULT'])?.value ?? at('global', ['color', r, 'DEFAULT'])?.value
    for (let i = 0; i < 5 && typeof v === 'string' && v.startsWith('{'); i++) {
      const path = v.slice(1, -1).split('.')
      v = at('light', path)?.value ?? at('global', path)?.value
    }
    return typeof v === 'string' ? v.toLowerCase() : undefined
  },
  'ios-swift': (t, r) => find(t, new RegExp(`static let ${r}(?:Base)? = Color\\((?:hex: |light: )0x([0-9A-Fa-f]{6})`, 'i')) && `#${find(t, new RegExp(`static let ${r}(?:Base)? = Color\\((?:hex: |light: )0x([0-9A-Fa-f]{6})`, 'i'))}`,
  'android-xml': (t, r) => find(t.split('<!-- res/values-night')[0], new RegExp(`<color name="${r}(?:_base)?">(#[0-9A-Fa-f]{6})</color>`, 'i')),
  'android-compose': (t, r) => {
    const light = /object LightColors \{([\s\S]*?)\n\}/.exec(t)?.[1] ?? ''
    const hex = find(light, new RegExp(`val ${r}(?:Base)? = Color\\(0xFF([0-9A-Fa-f]{6})\\)`, 'i'))
    return hex && `#${hex}`
  },
}
const WELL_FORMED = {
  'tailwind-v3': (t) => balanced(t),
  scss: (t) => balanced(t),
  'tokens-studio': (t) => { JSON.parse(t); return true },
  'ios-swift': (t) => balanced(t),
  'android-xml': (t) => tagsBalanced(t),
  'android-compose': (t) => balanced(t),
}

for (const scope of ['system', 'semantic']) {
  test(`the six colour formats parse, and each role's Base equals the CSS file's (${scope} scope)`, async () => {
    const css = await build('css', scope)
    const base = baseFromCss(css)
    for (const r of ROLES) assert.match(base[r] || '', /^#[0-9a-f]{6}$/, `the CSS file has no Base for ${r}`)
    for (const id of Object.keys(BASE)) {
      const text = await build(id, scope)
      assert.equal(WELL_FORMED[id](text), true, `${id} does not parse (${scope})`)
      for (const r of ROLES) assert.equal(BASE[id](text, r), base[r], `${id}: ${r} Base differs from the CSS file (${scope})`)
    }
  })
}

test('a Pro code pick has one way out: the free CSS tokens', () => {
  for (const file of ['tailwind-v3', 'scss', 'tokens-studio', 'ios-swift', 'android-xml', 'android-compose']) {
    const out = freeWayOut({ type: 'code', category: 'frameworks', file }, undefined)
    assert.equal(out.label, 'Export the free CSS tokens instead', file)
    assert.deepEqual(out.pick, { type: 'code', category: 'tokens', file: 'css' }, file)
  }
})
