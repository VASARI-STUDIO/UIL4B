// classify() puts every icon in one of six styles. The table pins each pack's
// suffix rules; the sweeps below run it over the committed pack heads and the
// full collection snapshots so a pack or name the rules miss is printed, not
// silently dropped into Line.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { classify, isKnownPack, STYLE_IDS, STYLE_LABELS } from '../../src/utils/iconStyleMap.js'
import { REGULAR_RULES } from '../../src/data/iconRegularRules.js'
import { ICON_PACK_TIERS } from '../../src/data/iconPackTiers.js'

const HEADS = new URL('../../src/data/iconHeads/', import.meta.url)
const COLLECTIONS = new URL('../../public/iconify/collections/', import.meta.url)
const CORNER_VALUES = ['rounded', 'sharp', null]

// [prefix, name, style, corners]: at least two names for each style a pack draws.
const CASES = [
  ['lucide', 'settings', 'line', null],
  ['lucide', 'house', 'line', null],

  ['ph', 'gear-six', 'line', null],
  ['ph', 'house', 'line', null],
  ['ph', 'gear-six-fill', 'filled', null],
  ['ph', 'house-fill', 'filled', null],
  ['ph', 'gear-six-bold', 'bold', null],
  ['ph', 'house-bold', 'bold', null],
  ['ph', 'gear-six-duotone', 'duotone', null],
  ['ph', 'house-duotone', 'duotone', null],
  ['ph', 'gear-six-thin', 'thin', null],
  ['ph', 'house-light', 'thin', null],
  ['ph', 'gear-six-light', 'thin', null],

  ['tabler', 'home', 'line', null],
  ['tabler', 'settings', 'line', null],
  ['tabler', 'home-filled', 'filled', null],
  ['tabler', 'settings-filled', 'filled', null],
  ['tabler', 'home-2-filled', 'filled', null],

  ['heroicons', 'home', 'line', null],
  ['heroicons', 'cog', 'line', null],
  ['heroicons', 'home-solid', 'filled', null],
  ['heroicons', 'home-16-solid', 'filled', null],
  ['heroicons', 'home-20-solid', 'filled', null],

  ['iconoir', 'home', 'line', null],
  ['iconoir', 'settings', 'line', null],
  ['iconoir', 'cube-scan-solid', 'filled', null],
  ['iconoir', 'check-circle-solid', 'filled', null],

  ['iconamoon', 'home', 'line', null],
  ['iconamoon', 'heart', 'line', null],
  ['iconamoon', 'home-fill', 'filled', null],
  ['iconamoon', 'heart-fill', 'filled', null],
  ['iconamoon', 'home-bold', 'bold', null],
  ['iconamoon', 'heart-bold', 'bold', null],
  ['iconamoon', 'home-duotone', 'duotone', null],
  ['iconamoon', 'heart-duotone', 'duotone', null],
  ['iconamoon', 'home-thin', 'thin', null],
  ['iconamoon', 'home-light', 'thin', null],

  ['fluent', 'home-24-regular', 'line', null],
  ['fluent', 'settings-20-regular', 'line', null],
  ['fluent', 'home-24-filled', 'filled', null],
  ['fluent', 'settings-48-filled', 'filled', null],
  ['fluent', 'add-32-light', 'thin', null],
  ['fluent', 'alert-32-light', 'thin', null],

  ['bi', 'house', 'line', null],
  ['bi', 'gear', 'line', null],
  ['bi', 'house-fill', 'filled', null],
  ['bi', 'gear-fill', 'filled', null],

  ['mdi', 'home-outline', 'line', null],
  ['mdi', 'cog-outline', 'line', null],
  ['mdi', 'home', 'filled', null],
  ['mdi', 'cog', 'filled', null],

  ['stash', 'airplane', 'line', null],
  ['stash', 'angle-down', 'line', null],
  ['stash', 'airplane-solid', 'filled', null],
  ['stash', 'angle-down-solid', 'filled', null],
  ['stash', 'airplane-duotone', 'duotone', null],
  ['stash', 'angle-down-duotone', 'duotone', null],
  ['stash', 'airplane-light', 'thin', null],
  ['stash', 'angle-down-light', 'thin', null],

  ['lets-icons', 'bell', 'line', null],
  ['lets-icons', 'add', 'line', null],
  ['lets-icons', 'bell-fill', 'filled', null],
  ['lets-icons', 'add-alt-fill', 'filled', null],
  ['lets-icons', 'bell-duotone', 'duotone', null],
  ['lets-icons', 'bell-duotone-line', 'duotone', null],
  ['lets-icons', 'box-fill-duotone', 'duotone', null],
  ['lets-icons', 'bell-light', 'thin', null],
  ['lets-icons', 'add-light', 'thin', null],

  ['mynaui', 'home', 'line', null],
  ['mynaui', 'cog', 'line', null],
  ['mynaui', 'home-solid', 'filled', null],
  ['mynaui', 'cog-solid', 'filled', null],

  ['pixelarticons', 'home', 'line', null],
  ['pixelarticons', 'close', 'line', null],
  ['pixelarticons', 'home-sharp', 'line', 'sharp'],
  ['pixelarticons', 'bookmark-solid', 'filled', null],
  ['pixelarticons', 'heart-solid', 'filled', null],

  ['glyphs', 'activity', 'line', null],
  ['glyphs', 'accessible', 'line', null],
  ['glyphs', 'activity-bold', 'bold', null],
  ['glyphs', 'accessible-bold', 'bold', null],
  ['glyphs', 'activity-duo', 'duotone', null],
  ['glyphs', 'accessible-duo', 'duotone', null],
  ['glyphs', 'activity-outline', 'duotone', null],

  ['material-symbols', 'home', 'filled', null],
  ['material-symbols', 'home-max', 'filled', null],
  ['material-symbols', 'home-rounded', 'filled', 'rounded'],
  ['material-symbols', 'home-sharp', 'filled', 'sharp'],
  ['material-symbols', 'home-outline', 'line', null],
  ['material-symbols', 'home-outline-rounded', 'line', 'rounded'],
  ['material-symbols', 'home-outline-sharp', 'line', 'sharp'],

  ['ion', 'home', 'filled', null],
  ['ion', 'logo-github', 'filled', null],
  ['ion', 'home-sharp', 'filled', 'sharp'],
  ['ion', 'home-outline', 'line', null],
  ['ion', 'alarm-outline', 'line', null],

  ['solar', 'home-linear', 'line', null],
  ['solar', 'home-outline', 'line', null],
  ['solar', 'home-broken', 'line', null],
  ['solar', 'home-bold', 'filled', null],
  ['solar', 'alt-arrow-down-bold', 'filled', null],
  ['solar', 'home-bold-duotone', 'duotone', null],
  ['solar', 'home-line-duotone', 'duotone', null],

  ['mingcute', 'home-1-line', 'line', null],
  ['mingcute', 'add-line', 'line', null],
  ['mingcute', 'home-1-fill', 'filled', null],
  ['mingcute', 'add-fill', 'filled', null],

  ['majesticons', 'home-line', 'line', null],
  ['majesticons', 'camera-line', 'line', null],
  ['majesticons', 'home', 'filled', null],
  ['majesticons', 'camera', 'filled', null],

  ['mage', 'home', 'line', null],
  ['mage', 'bell', 'line', null],
  ['mage', 'home-fill', 'filled', null],
  ['mage', 'bell-fill', 'filled', null],

  ['akar-icons', 'home', 'line', null],
  ['akar-icons', 'heart', 'line', null],
  ['akar-icons', 'home-fill', 'filled', null],
  ['akar-icons', 'heart-fill', 'filled', null],

  ['gravity-ui', 'house', 'line', null],
  ['gravity-ui', 'heart', 'line', null],
  ['gravity-ui', 'house-fill', 'filled', null],
  ['gravity-ui', 'heart-fill', 'filled', null],

  ['ant-design', 'home-outlined', 'line', null],
  ['ant-design', 'bell-outlined', 'line', null],
  ['ant-design', 'home-filled', 'filled', null],
  ['ant-design', 'bell-filled', 'filled', null],
  ['ant-design', 'home-twotone', 'duotone', null],
  ['ant-design', 'bell-twotone', 'duotone', null],

  ['tdesign', 'home', 'line', null],
  ['tdesign', 'bell', 'line', null],
  ['tdesign', 'home-filled', 'filled', null],
  ['tdesign', 'add-circle-filled', 'filled', null],

  ['radix-icons', 'home', 'line', null],
  ['radix-icons', 'heart', 'line', null],
  ['radix-icons', 'star-filled', 'filled', null],
  ['radix-icons', 'heart-filled', 'filled', null],

  ['carbon', 'add', 'line', null],
  ['carbon', 'add-alt', 'line', null],
  ['carbon', 'add-filled', 'filled', null],
  ['carbon', 'play-filled-alt', 'filled', null],

  ['hugeicons', 'home-01', 'line', null],
  ['hugeicons', 'settings-01', 'line', null],
  ['icon-park-outline', 'home', 'line', null],
  ['icon-park-outline', 'bold', 'line', null],
  ['icon-park-solid', 'home', 'filled', null],
  ['icon-park-solid', 'bold', 'filled', null],
  ['icon-park-twotone', 'home', 'duotone', null],
  ['icon-park-twotone', 'bold', 'duotone', null],
  ['fa6-solid', 'house', 'filled', null],
  ['fa6-solid', 'house-line', 'filled', null],
  ['bxs', 'home', 'filled', null],
  ['bxs', 'message-rounded', 'filled', null],
  ['simple-icons', 'github', 'filled', null],
  ['simple-icons', 'stripe', 'filled', null],

  ['line-md', 'home', 'line', null],
  ['line-md', 'heart', 'line', null],
  ['line-md', 'home-twotone', 'duotone', null],
  ['line-md', 'bell-twotone', 'duotone', null],
  ['line-md', 'heart-filled', 'filled', null],
  ['line-md', 'home-filled', 'filled', null],
  ['svg-spinners', 'ring-resize', 'line', null],
  ['svg-spinners', '180-ring', 'line', null],

  // Whole colour sets are Colour whatever the name ends in.
  ['noto', 'fire', 'colour', null],
  ['noto', 'light-bulb', 'colour', null],
  ['twemoji', 'grinning-face', 'colour', null],
  ['twemoji', 'sun-behind-large-cloud', 'colour', null],
  ['logos', 'stripe', 'colour', null],
  ['logos', 'github-icon', 'colour', null],
  ['devicon', 'react-original', 'colour', null],
  ['devicon', 'python-plain', 'colour', null],
  ['circle-flags', 'au', 'colour', null],
  ['circle-flags', 'gb', 'colour', null],
  ['flag', 'au-4x3', 'colour', null],
  ['flag', 'us', 'colour', null],
  ['flagpack', 'au', 'colour', null],
  ['flagpack', 'us', 'colour', null],
  ['cif', 'aud', 'colour', null],
  ['cif', 'usd', 'colour', null],
  ['fluent-emoji', 'fire', 'colour', null],
  ['fluent-emoji', 'smiling-face', 'colour', null],
  ['openmoji', 'fire', 'colour', null],
  ['openmoji', 'grinning-face', 'colour', null],
  ['flat-color-icons', 'home', 'colour', null],
  ['flat-color-icons', 'settings', 'colour', null],
  ['skill-icons', 'react-dark', 'colour', null],
  ['skill-icons', 'python-light', 'colour', null],
  ['vscode-icons', 'file-type-js', 'colour', null],
  ['vscode-icons', 'file-type-css', 'colour', null],
  ['token-branded', 'btc', 'colour', null],
  ['token-branded', 'eth', 'colour', null],
  ['meteocons', 'clear-day-fill', 'colour', null],
  ['meteocons', 'cloudy-fill', 'colour', null],
  ['logodev', 'stripe.com', 'colour', null],
  ['logodev', 'github.com', 'colour', null],
]

test('classify: pack style table', () => {
  const wrong = []
  for (const [prefix, name, style, corners] of CASES) {
    const got = classify(prefix, name)
    if (got.style !== style || got.corners !== corners) {
      wrong.push(`${prefix}:${name} expected ${style}/${corners}, got ${got.style}/${got.corners}`)
    }
  }
  assert.deepEqual(wrong, [], `misclassified:\n${wrong.join('\n')}`)
})

test('classify: every mapped style has at least two names per pack that draws it', () => {
  const counts = new Map()
  for (const [prefix, , style] of CASES) {
    const key = `${prefix}/${style}`
    counts.set(key, (counts.get(key) || 0) + 1)
  }
  const thin = [...counts].filter(([, n]) => n < 2)
  assert.deepEqual(thin.map(([key]) => key), [], 'each pack and style needs two names')
})

test('classify: the named seam, Phosphor bold', () => {
  assert.deepEqual(classify('ph', 'gear-six-bold'), { style: 'bold', corners: null })
})

test('classify: style ids are the six bands in order', () => {
  assert.deepEqual([...STYLE_IDS], ['line', 'filled', 'bold', 'duotone', 'thin', 'colour'])
  assert.deepEqual(Object.keys(STYLE_LABELS), [...STYLE_IDS])
  assert.equal(STYLE_LABELS.line, 'Line')
  assert.equal(STYLE_LABELS.colour, 'Colour')
})

test('classify: bad input and unknown packs fall back to Line', () => {
  assert.deepEqual(classify(undefined, 'home'), { style: 'line', corners: null })
  assert.deepEqual(classify('lucide', null), { style: 'line', corners: null })
  // An unlisted pack uses the shared suffix rules.
  assert.equal(isKnownPack('not-a-pack'), false)
  assert.equal(classify('not-a-pack', 'home').style, 'line')
  assert.equal(classify('not-a-pack', 'home-fill').style, 'filled')
  assert.equal(classify('not-a-pack', 'home-bold').style, 'bold')
  assert.equal(classify('not-a-pack', 'home-duotone').style, 'duotone')
  assert.equal(classify('not-a-pack', 'home-hairline').style, 'thin')
  assert.equal(classify('not-a-pack', 'home-outline').style, 'line')
})

test('classify: corners only come from packs that draw both', () => {
  assert.equal(classify('ph', 'file-c-sharp').corners, null)
  assert.equal(classify('lucide', 'square-rounded').corners, null)
  assert.equal(classify('material-symbols', 'home').corners, null)
})

test('classify: every pack in the tier table has rules', () => {
  const unknown = Object.keys(ICON_PACK_TIERS).filter((prefix) => !isKnownPack(prefix))
  assert.deepEqual(unknown, [], `packs with no style rules (they would use the shared fallback): ${unknown.join(', ')}`)
})

test('classify: every pack head name gets one of the six styles', () => {
  const unmapped = []
  let checked = 0
  for (const file of fs.readdirSync(HEADS)) {
    if (!file.endsWith('.json')) continue
    const prefix = file.replace(/\.json$/, '')
    const { names } = JSON.parse(fs.readFileSync(new URL(file, HEADS), 'utf8'))
    assert.ok(names.length > 0, `${prefix} head is empty`)
    for (const name of names) {
      checked++
      const { style, corners } = classify(prefix, name)
      if (!isKnownPack(prefix) || !STYLE_IDS.includes(style) || !CORNER_VALUES.includes(corners)) {
        unmapped.push(`${prefix}:${name} -> ${style}/${corners}`)
      }
    }
  }
  assert.ok(checked > 1000, 'expected a sample from every head file')
  assert.deepEqual(unmapped, [], `unmapped names (${unmapped.length}):\n${unmapped.slice(0, 40).join('\n')}`)
})

// The full snapshots hold the style twins the heads leave out (heads keep Regular only).
const snapshotNames = (prefix) => {
  const file = new URL(`${prefix}.json`, COLLECTIONS)
  if (!fs.existsSync(file)) return null
  const json = JSON.parse(fs.readFileSync(file, 'utf8'))
  const names = new Set(json.uncategorized || [])
  for (const list of Object.values(json.categories || {})) for (const name of list) names.add(name)
  return [...names]
}

test('classify: every name in every collection snapshot gets one of the six styles', () => {
  const unmapped = []
  let packs = 0
  for (const file of fs.readdirSync(COLLECTIONS)) {
    if (!file.endsWith('.json')) continue
    const prefix = file.replace(/\.json$/, '')
    const names = snapshotNames(prefix)
    packs++
    for (const name of names) {
      const { style, corners } = classify(prefix, name)
      if (!isKnownPack(prefix) || !STYLE_IDS.includes(style) || !CORNER_VALUES.includes(corners)) {
        unmapped.push(`${prefix}:${name} -> ${style}/${corners}`)
      }
    }
  }
  assert.ok(packs >= 40, 'expected a snapshot for every interface and colour pack')
  assert.deepEqual(unmapped, [], `unmapped names (${unmapped.length}):\n${unmapped.slice(0, 40).join('\n')}`)
})

test('classify: multi-style packs show each style they draw in their snapshot', () => {
  const expected = {
    ph: ['line', 'filled', 'bold', 'duotone', 'thin'],
    iconamoon: ['line', 'filled', 'bold', 'duotone', 'thin'],
    stash: ['line', 'filled', 'duotone', 'thin'],
    'lets-icons': ['line', 'filled', 'duotone', 'thin'],
    glyphs: ['line', 'bold', 'duotone'],
    fluent: ['line', 'filled', 'thin'],
    tabler: ['line', 'filled'],
    heroicons: ['line', 'filled'],
    iconoir: ['line', 'filled'],
    mynaui: ['line', 'filled'],
    pixelarticons: ['line', 'filled'],
    bi: ['line', 'filled'],
    mdi: ['line', 'filled'],
    'material-symbols': ['line', 'filled'],
    solar: ['line', 'filled', 'duotone'],
    ion: ['line', 'filled'],
    majesticons: ['line', 'filled'],
    mingcute: ['line', 'filled'],
    'ant-design': ['line', 'filled', 'duotone'],
  }
  const missing = []
  for (const [prefix, styles] of Object.entries(expected)) {
    const names = snapshotNames(prefix)
    assert.ok(names, `no snapshot for ${prefix}`)
    const seen = new Set(names.map((name) => classify(prefix, name).style))
    for (const style of styles) if (!seen.has(style)) missing.push(`${prefix} has no ${style}`)
    const extra = [...seen].filter((style) => !styles.includes(style))
    for (const style of extra) missing.push(`${prefix} unexpectedly has ${style}`)
  }
  assert.deepEqual(missing, [])
})

test('classify: agrees with the Regular rules the grid already uses', () => {
  // Where a pack's Regular glyph is the line one, classify says line; mdi and material-symbols draw
  // their Regular glyph filled. Solar's Regular rule picks its Bold (solid) glyphs, so it is skipped.
  const regularIsFilled = new Set(['mdi', 'material-symbols'])
  const disagree = []
  for (const [prefix, isRegular] of Object.entries(REGULAR_RULES)) {
    if (prefix === 'solar') continue
    const names = snapshotNames(prefix)
    if (!names) continue
    for (const name of names) {
      if (!isRegular(name)) continue
      const expected = regularIsFilled.has(prefix) ? 'filled' : 'line'
      const got = classify(prefix, name).style
      // Regular-only twins that are filled by name (Ionicons logo-*) are filled marks.
      if (got !== expected && !(prefix === 'ion' && /^logo-/.test(name))) disagree.push(`${prefix}:${name} ${got}`)
    }
  }
  assert.deepEqual(disagree.slice(0, 40), [], `Regular names not classified as expected (${disagree.length})`)
})
