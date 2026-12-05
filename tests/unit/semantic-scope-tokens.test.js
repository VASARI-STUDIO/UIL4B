// The scope of the colour files. 'semantic' holds the four roles' colours and nothing
// else (no interface role, so no `primary_hover` without a `primary`); 'system' holds the
// interface roles with the palette's own `primary` they read from. Also the date a file is
// stamped with (the local calendar date) and the Android header's spacing.
import test from 'node:test'
import assert from 'node:assert/strict'
import { colorEntries, stamp } from '../../src/utils/tokenColors.js'
import { buildAndroidXml } from '../../src/utils/androidColors.js'
import { buildCodeFile } from '../../src/utils/codeFiles.js'
import { buildTokensCss } from '../../src/utils/designTokens.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'

const ROLES = ['success', 'warning', 'error', 'info']
// A token's key without the leading `color.`: success.hover, on-primary.
const bare = (k) => k.replace(/^color\./, '')
const keysOf = (scope) => colorEntries(DEFAULT_DESIGN, { scope }).map((e) => bare(e.key))

test('semantic scope: every token is a role, a role step, a Base colour or a state token', () => {
  const entries = colorEntries(DEFAULT_DESIGN, { scope: 'semantic' })
  assert.ok(entries.length > 4 * 10, 'the four roles are all there')
  for (const e of entries) {
    assert.ok(ROLES.includes(e.path[1]), `${e.key} is not under a role`)
    assert.ok(ROLES.some((r) => bare(e.key) === r || bare(e.key).startsWith(`${r}.`)), `${e.key} does not start with a role`)
  }
  for (const r of ROLES) {
    assert.ok(keysOf('semantic').includes(r), `${r} Base`)
    assert.ok(keysOf('semantic').includes(`${r}.hover`), `${r}.hover`)
  }
  for (const gone of ['primary', 'primary.hover', 'on-primary', 'background', 'surface', 'border', 'focus', 'disabled']) {
    assert.ok(!keysOf('semantic').includes(gone), `${gone} is an interface or palette token`)
  }
})

test('semantic scope: a state token that pointed outside the scope is written as its value', () => {
  for (const e of colorEntries(DEFAULT_DESIGN, { scope: 'semantic' })) {
    for (const alias of [e.lightAlias, e.darkAlias]) {
      if (alias) assert.ok(ROLES.some((r) => bare(alias).startsWith(`${r}.`)), `${e.key} points at ${alias}, outside the scope`)
    }
  }
})

test('system scope: a hover or an `on` token has the token it is the hover or the ink of', () => {
  const keys = new Set(keysOf('system'))
  let checked = 0
  for (const k of keys) {
    const segs = k.split('.')
    let base = null
    if (segs.length > 1 && (segs.at(-1) === 'hover' || segs.at(-1) === 'on')) base = segs.slice(0, -1).join('.')
    else if (segs[0].startsWith('on-')) base = segs[0].slice(3)
    if (base === null) continue
    checked += 1
    assert.ok(keys.has(base), `${k} is in the system scope but ${base} is not`)
  }
  assert.ok(checked > 8, 'the interface roles and the role states were checked')
  assert.ok(keys.has('primary') && keys.has('primary.hover') && keys.has('on-primary'))
})

test('the files carry no `primary_hover` or `on_primary` in a semantic scope, and carry `primary` beside them in the system scope', async () => {
  const semantic = await buildCodeFile('android-xml', DEFAULT_DESIGN, { projectName: 'Lumen', watermark: false, scope: 'semantic' })
  const names = [...semantic.matchAll(/<color name="([^"]+)">/g)].map((m) => m[1])
  assert.ok(names.length > 0)
  for (const n of names) assert.ok(ROLES.some((r) => n === r || n.startsWith(`${r}_`)), `${n} in the semantic Android file`)
  const system = await buildCodeFile('android-xml', DEFAULT_DESIGN, { projectName: 'Lumen', watermark: false, scope: 'system' })
  const all = new Set([...system.matchAll(/<color name="([^"]+)">/g)].map((m) => m[1]))
  assert.ok(all.has('primary_hover') && all.has('on_primary') && all.has('primary'))
  const css = buildTokensCss(DEFAULT_DESIGN, { projectName: 'Lumen', watermark: false, scope: 'semantic' })
  // Declarations only: the header's naming guide lists every role as documentation.
  assert.ok(!/--color-(primary|on-primary|background|surface|border|focus)[\w-]*\s*:/.test(css), 'the CSS file in semantic scope')
})

test('stamp: the local calendar date, not the UTC date', () => {
  const was = process.env.TZ
  try {
    process.env.TZ = 'Australia/Sydney'
    // 22:30 UTC on 4 Dec is 09:30 on 5 Dec in Sydney.
    assert.equal(stamp(new Date('2026-12-04T22:30:00Z')), '2026-12-05')
    assert.equal(stamp(new Date(2026, 0, 3, 0, 5)), '2026-01-03', 'the month and day are padded')
    process.env.TZ = 'America/Los_Angeles'
    // 03:00 UTC on 5 Dec is 19:00 on 4 Dec in Los Angeles.
    assert.equal(stamp(new Date('2026-12-05T03:00:00Z')), '2026-12-04')
  } finally {
    if (was === undefined) delete process.env.TZ
    else process.env.TZ = was
  }
})

test('the Android header has no space before the colon, and the comment rules still hold', () => {
  const xml = buildAndroidXml(DEFAULT_DESIGN, { projectName: 'Lumen', watermark: true, date: new Date(2026, 11, 5) })
  assert.match(xml, /^ {2}Lumen: colours for Android$/m)
  assert.ok(!/ : colours/.test(xml))
  const nasty = buildAndroidXml(DEFAULT_DESIGN, { projectName: 'A--B-', watermark: true, date: new Date(2026, 11, 5) })
  for (const c of nasty.match(/<!--[\s\S]*?-->/g)) {
    const inner = c.slice(4, -3)
    assert.ok(!inner.includes('--'), 'no double hyphen inside a comment')
    assert.ok(!inner.endsWith('-'), 'a comment does not end in a hyphen')
  }
})
