// Project covers: the drawing stays in its frame and stays readable, a person's text can only
// ever be text, and a cover choice survives a sync.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { KIND, coverArt, coverView, kindOf, kindsFor, on, ratio, toElement } from '../../src/components/workspace/coverArt.js'
import { mergeProjects, projectListsEqual, writeRemoteProjects } from '../../src/utils/projectSync.js'

// A monospaced stand-in for the browser's text measuring: 0.6 of the size per character.
const measure = (s, font) => {
  const width = [...s].length * Number(/([\d.]+)px/.exec(font)[1]) * 0.6
  return { width, actualBoundingBoxLeft: 0, actualBoundingBoxRight: width }
}

const NAMES = [
  'Juniper Row', 'A', 'Il', 'Marlow and Finch',
  'The Extraordinarily Long Winded Company of Northern Makers, Menders and Sons',
  'Supercalifragilisticexpialidocious', 'W'.repeat(80), 'gypsy quay', 'One, two, three, four, five, six', '🌿 Fern', '株式会社デザイン工房',
]
const COLOURS = [
  [], ['#6B2E4F'], ['#FFFFFF'], ['#000000'], ['#777777'], ['#FFE600', '#FFFFFF'], ['#6B2E4F', '#F3EFE4'],
  ['#F3EFE4', '#F3EFE4'], ['#2E7D6B', '#D9A22B', '#B8452E'], ['#D9534F', '#F4F1EA', '#1B1C1F', '#7A5BD0', '#4C7A3F', '#23395D', '#F2B65A', '#808080'],
]
const SIZES = [[170, 113], [220, 147], [299, 199], [300, 200], [420, 280], [640, 427], [128, 88], [64, 44]]
const LOOKS = [
  { fonts: null, scale: null },
  { fonts: ['Sora', 'Inter'], scale: null },
  { fonts: ['Fraunces', 'Work Sans'], scale: [16, 1.25] },
  { fonts: null, scale: [18, 1.618] },
]
const KINDS = [...Object.keys(KIND), 'blank']

const nodes = (node, out = []) => {
  if (typeof node === 'string') return out
  out.push(node)
  node.children.forEach((c) => nodes(c, out))
  return out
}
const textOf = (n) => n.children.join('')
const widthOf = (a, s) => measure(s, `${a.fontSize}px`).width + [...s].length * a.letterSpacing

function* table() {
  for (const name of NAMES) {
    for (const colours of COLOURS) {
      for (const [W, H] of SIZES) {
        for (const look of LOOKS) {
          for (const kind of KINDS) {
            const view = { id: 'p', name, colours, ...look, cover: null }
            yield { W, H, kind, name, colours, look, all: nodes(coverArt(view, W, H, kind, measure)) }
          }
        }
      }
    }
  }
}

test('no cover draws outside its frame', () => {
  const faults = []
  for (const { W, H, kind, name, colours, look, all } of table()) {
    const where = () => `${kind} ${W}x${H} "${name.slice(0, 20)}" ${colours.length} colours ${look.fonts} ${look.scale}`
    for (const n of all) {
      const a = n.attrs
      if (n.tag === 'rect' && (a.x < -1 || a.y < -1 || a.x + a.width > W + 1 || a.y + a.height > H + 1)) faults.push(`rect ${where()}`)
      if (n.tag === 'text') {
        if (![a.x, a.y, a.fontSize].every(Number.isFinite)) faults.push(`not a number ${where()}`)
        const right = a.x + widthOf(a, textOf(n))
        // Capitals are 0.72 of the size above the line they sit on.
        if (a.x < -1 || right > W + 1 || a.y - a.fontSize * 0.72 < -1 || a.y > H + 1) faults.push(`text "${textOf(n).slice(0, 20)}" right ${Math.round(right)} y ${a.y} size ${a.fontSize} ${where()}`)
      }
    }
    if (faults.length > 8) break
  }
  assert.deepEqual(faults, [])
})

test('from 170px wide, nothing on a cover is set under 12px', () => {
  const faults = []
  let seen = 0
  for (const { W, H, kind, name, all } of table()) {
    if (W < 170) continue
    for (const n of all.filter((x) => x.tag === 'text')) {
      seen += 1
      if (n.attrs.fontSize < 12) faults.push(`${kind} ${W}x${H} "${name.slice(0, 20)}" "${textOf(n).slice(0, 12)}" ${n.attrs.fontSize}`)
    }
    if (faults.length > 8) break
  }
  assert.ok(seen > 1000)
  assert.deepEqual(faults, [])
})

test('a name too long to fit ends in an ellipsis rather than shrinking away', () => {
  const view = { name: 'Wandering '.repeat(30), colours: ['#6B2E4F'], fonts: null, scale: null }
  const lines = nodes(coverArt(view, 170, 113, 'poster', measure)).filter((n) => n.tag === 'text').map(textOf)
  assert.ok(lines.at(-1).endsWith('…'), lines.join(' / '))
})

// The ground under a line of text is the last rect drawn before it that holds its first letter.
function inkFaults(all) {
  const out = []
  const rects = []
  for (const n of all) {
    const a = n.attrs
    if (n.tag === 'rect' && a.fill !== 'none' && a.opacity === undefined) rects.push(a)
    if (n.tag !== 'text' || a['data-mark']) continue
    const px = a.x + 1
    const py = a.y - a.fontSize * 0.36
    const ground = rects.findLast((r) => px >= r.x && px <= r.x + r.width && py >= r.y && py <= r.y + r.height)
    if (ground && /^#/.test(ground.fill) && ratio(ground.fill, a.fill) < 4.5) out.push(`${a.fill} on ${ground.fill} "${textOf(n).slice(0, 12)}"`)
  }
  return out
}

test('ink on its ground is at least 4.5 to 1', () => {
  const faults = new Set()
  for (const { kind, W, H, colours, all } of table()) {
    for (const f of inkFaults(all)) faults.add(`${kind} ${W}x${H} [${colours}] ${f}`)
    if (faults.size > 8) break
  }
  assert.deepEqual([...faults], [])
  for (let v = 0; v < 256; v += 1) {
    const grey = '#' + v.toString(16).padStart(2, '0').repeat(3)
    assert.ok(ratio(grey, on(grey)) >= 4.5, grey)
  }
})

const HOSTILE = '"><img src=x onerror=alert(1)>'
const hostile = {
  id: 'h',
  name: HOSTILE,
  design: {
    palette: { colors: ['#6B2E4F', 'red" onload="alert(1)', 'url(https://example.com/x)', '#12'] },
    fonts: { heading: { family: "x'; } </style><script>alert(1)</script>" }, body: { family: '"><svg onload=alert(1)>' } },
  },
  cover: 'constructor',
}

test('a hostile name, font family and colour come out inert', () => {
  const view = coverView(hostile)
  assert.deepEqual(view.colours, ['#6B2E4F'])
  assert.equal(view.fonts, null)
  assert.equal(view.cover, null)
  // Handed straight to the drawing, past coverView, they are still cleaned.
  const raw = { name: HOSTILE, colours: hostile.design.palette.colors, fonts: [hostile.design.fonts.heading.family, hostile.design.fonts.body.family], scale: null }
  for (const input of [view, raw]) {
    for (const kind of KINDS) {
      const markup = renderToStaticMarkup(toElement(coverArt(input, 420, 280, kind, measure), createElement))
      assert.ok(!/<img|<script|<\/style|onload=|example\.com|<svg onload/i.test(markup), `${kind}: ${markup.slice(0, 300)}`)
      assert.ok(markup.includes('&lt;'), `${kind} should still show the name, as text`)
    }
  }
})

const design = (patch) => ({
  palette: { colors: ['#0051FF'] },
  fonts: { heading: { family: 'Inter' }, body: { family: 'Inter' } },
  typeScale: { base: 16, ratio: 1.25 },
  ...patch,
})

test('an untouched default is not drawn as the person’s own', () => {
  const view = coverView({ id: 'a', name: '  ', design: design() })
  assert.deepEqual([view.name, view.colours, view.fonts, view.scale], ['Untitled project', [], null, null])
  assert.equal(kindOf(view), 'blank')
  const set = coverView({ id: 'b', name: 'Fern', design: design({ palette: { colors: ['#abc'] }, fonts: { heading: { family: 'Sora' }, body: { family: 'Inter' } }, typeScale: { base: 18, ratio: 1.25 } }) })
  assert.deepEqual([set.colours, set.fonts, set.scale], [['#AABBCC'], ['Sora', 'Inter'], [18, 1.25]])
  assert.equal(kindOf(set), 'type')
})

test('a known cover is used, an unknown one falls back to the automatic choice', () => {
  const view = coverView({ id: 'a', name: 'Fern', design: design({ palette: { colors: ['#6B2E4F', '#D9A22B'] } }), cover: 'crop' })
  assert.equal(kindOf(view), 'crop')
  for (const cover of ['mosaic', '__proto__', 'toString', 7, null]) assert.equal(kindOf({ ...view, cover }), 'fields', String(cover))
  assert.ok(!kindsFor(view).includes('type'))
  assert.ok(!kindsFor(view).includes('poster'))
  assert.ok(kindsFor(view).includes('crop'))
})

const T1 = '2026-01-01T00:00:00.000Z'
const T2 = '2026-01-02T00:00:00.000Z'
const T3 = '2026-01-03T00:00:00.000Z'
const project = (updatedAt, extra) => ({ id: 'a', name: 'A', updatedAt, ...extra })
const both = (x, y) => [mergeProjects([x], [y]).list[0], mergeProjects([y], [x]).list[0]]

test('the later cover and the later icon each win on their own stamp', () => {
  const one = project(T1, { cover: 'crop', coverAt: T3, icon: 'bolt', iconAt: T1 })
  const two = project(T1, { cover: 'page', coverAt: T2, icon: 'moon', iconAt: T2 })
  for (const merged of both(one, two)) {
    assert.deepEqual([merged.cover, merged.coverAt, merged.icon, merged.iconAt], ['crop', T3, 'moon', T2])
  }
})

test('a later edit elsewhere does not throw away a newer cover choice', () => {
  const chosen = project(T1, { cover: 'crop', coverAt: T3 })
  const edited = project(T2, { name: 'Renamed' })
  for (const merged of both(chosen, edited)) assert.deepEqual([merged.name, merged.cover, merged.coverAt], ['Renamed', 'crop', T3])
})

test('going back to the automatic cover is a choice too', () => {
  for (const merged of both(project(T1, { cover: 'crop', coverAt: T1 }), project(T1, { cover: null, coverAt: T2 }))) {
    assert.equal(merged.cover, null)
  }
})

test('equal covers merge without a change, and a changed stamp is noticed and pushed', async () => {
  const a = project(T1, { cover: 'crop', coverAt: T2 })
  const merged = mergeProjects([a], [{ ...a }])
  assert.equal(merged.list[0], a)
  assert.deepEqual(merged.replaced, [])
  assert.equal(projectListsEqual([a], [{ ...a }]), true)
  assert.equal(projectListsEqual([a], [{ ...a, coverAt: T3 }]), false)

  const writes = []
  const fs = { db: {}, doc: (db, ...path) => path.join('/'), setDoc: async (path, data) => { writes.push([path, data]) } }
  const stored = new Map([['a', { updatedAt: T1, iconAt: null, coverAt: T2, colorsAt: null, deletedAt: null }]])
  const same = await writeRemoteProjects(fs, 'u', { list: [a], stored })
  assert.equal(same.written, 0)
  const changed = await writeRemoteProjects(fs, 'u', { list: [{ ...a, cover: 'page', coverAt: T3 }], stored })
  assert.equal(changed.written, 1)
  assert.equal(changed.stored.get('a').coverAt, T3)
})
