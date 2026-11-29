// The committed head of every pack (src/data/iconHeads/<pack>.json) is what the
// default "All packs" grid lists instead of asking the rate-limited /collection
// endpoint. These pin its shape; scripts/snapshot-icon-heads.mjs writes it.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { ICON_PACK_TIERS, anonPerPack } from '../../src/data/iconPackTiers.js'
import { ANON_ICON_CEILING } from '../../src/data/iconGridRows.js'
import { matchesRegular } from '../../src/data/iconRegularRules.js'
import { stripJs as strip } from '../helpers/strip-comments.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const DIR = path.join(ROOT, 'src', 'data', 'iconHeads')
const PACKS = Object.keys(ICON_PACK_TIERS).filter((p) => p !== 'logodev' && !ICON_PACK_TIERS[p].animated)
const read = (pack) => JSON.parse(fs.readFileSync(path.join(DIR, `${pack}.json`), 'utf8'))

test('every Iconify pack in the tier table has a head, and no head is left over', () => {
  assert.deepEqual(fs.readdirSync(DIR).map((f) => f.replace(/\.json$/, '')).sort(), [...PACKS].sort())
})

test('each head is a title and unique, Regular-weight names, at most 250', () => {
  for (const pack of PACKS) {
    const { title, names } = read(pack)
    assert.ok(typeof title === 'string' && title, `${pack} has a title`)
    assert.ok(names.length > 0 && names.length <= 250, `${pack} holds ${names.length} names`)
    assert.equal(new Set(names).size, names.length, `${pack} repeats a name`)
    for (const n of names) {
      assert.ok(typeof n === 'string' && /^[a-z0-9][a-z0-9._-]*$/i.test(n), `${pack}: "${n}" is not an icon name`)
      assert.ok(matchesRegular(pack, n), `${pack}: ${n} is not a Regular-weight name`)
    }
  }
})

test('heads are long enough for the grids built from them', () => {
  // The signed-out lists take the ceiling's share of names from each of its packs
  // (the grid trims them to whole rows), and a pack that opens the grid must fill
  // the first page of 120 on its own.
  const need = anonPerPack(PACKS, ANON_ICON_CEILING)
  for (const pack of PACKS.filter((p) => ICON_PACK_TIERS[p].tier === 'anon')) {
    assert.ok(read(pack).names.length >= need, `${pack} is shorter than the signed-out cap of ${need}`)
  }
  assert.ok(read('lucide').names.length >= 120, 'lucide leads the grid and fills its first page')
})

test('Fluent lists its 24px Regular glyph once per concept, not every size or its fill', () => {
  for (const keep of ['home-24-regular', 'accessibility-checkmark-24-regular']) assert.equal(matchesRegular('fluent', keep), true, keep)
  for (const drop of ['home-24-filled', 'home-16-regular', 'home-20-filled', 'home-28-regular', 'home-48-regular', 'home-12-filled', 'add-32-light', 'home']) {
    assert.equal(matchesRegular('fluent', drop), false, drop)
  }
  const { names } = read('fluent')
  assert.ok(names.length === 250 && names.every((n) => /-24-regular$/.test(n)), 'the committed head holds 24px Regular names only')
})

test('Bootstrap Icons and Pixelarticons keep their fills and alternates out of Regular', () => {
  assert.equal(matchesRegular('bi', 'house'), true)
  assert.equal(matchesRegular('bi', 'house-fill'), false)
  assert.equal(matchesRegular('pixelarticons', 'home'), true)
  for (const drop of ['home-sharp', 'heart-solid']) assert.equal(matchesRegular('pixelarticons', drop), false, drop)
  assert.ok(read('bi').names.every((n) => !/-fill$/.test(n)), 'the committed bi head has no -fill names')
  assert.ok(read('pixelarticons').names.every((n) => !/-(?:sharp|solid)$/.test(n)), 'the committed pixelarticons head has no -sharp or -solid names')
  assert.equal(matchesRegular('radix-icons', 'home'), true, 'Radix draws one style, so every name is Regular')
})

test('the default listing never asks /collection for a Regular-weight pack', () => {
  const page = strip(fs.readFileSync(path.join(ROOT, 'src', 'pages', 'IconLibrary.jsx'), 'utf8'))
  const browseAll = page.slice(page.indexOf('const browseAll = useCallback'), page.indexOf('const refuseScope = useCallback'))
  assert.ok(browseAll.includes('defaultPackNames('), 'browseAll lists packs through defaultPackNames')
  assert.doesNotMatch(browseAll, /getCollectionNames\(/, 'browseAll must not request /collection per pack: that burst is what the API refuses')
  const regular = page.slice(page.indexOf('function defaultPackNames'), page.indexOf("if (!WEIGHT_RULES[weight]"))
  assert.match(regular, /loadPackHead\(pack\)/)
  assert.doesNotMatch(regular, /getCollectionNames\(/)
})

test('IconaMoon, Stash, Glyphs, Lets Icons and Myna UI keep their weight suffixes out of Regular', () => {
  const keep = { iconamoon: 'home', stash: 'home', glyphs: 'home', 'lets-icons': 'home', mynaui: 'home' }
  for (const [pack, name] of Object.entries(keep)) assert.equal(matchesRegular(pack, name), true, `${pack} ${name}`)
  const drop = {
    iconamoon: ['home-bold', 'home-fill', 'home-duotone', 'home-light', 'home-thin'],
    stash: ['home-light', 'home-solid', 'home-duotone'],
    glyphs: ['home-bold', 'home-duo', 'home-outline'],
    'lets-icons': ['home-light', 'home-fill', 'home-duotone', 'home-duotone-line', 'home-duotone-fill', 'home-fill-duotone'],
    mynaui: ['home-solid'],
  }
  for (const [pack, names] of Object.entries(drop)) for (const n of names) assert.equal(matchesRegular(pack, n), false, `${pack} ${n}`)
  for (const pack of Object.keys(drop)) {
    const re = { iconamoon: /-(?:thin|light|bold|fill|duotone)$/, stash: /-(?:light|solid|duotone)$/, glyphs: /-(?:bold|duo|outline)$/, 'lets-icons': /-(?:light|fill|duotone(?:-line|-fill)?|fill-duotone)$/, mynaui: /-solid$/ }[pack]
    assert.ok(read(pack).names.every((n) => !re.test(n)), `the committed ${pack} head holds Regular names only`)
  }
  for (const pack of ['icon-park-outline', 'icon-park-solid', 'icon-park-twotone']) assert.equal(matchesRegular(pack, 'home'), true, `${pack} is one style per prefix`)
})

test('batch 4 heads hold the line glyph only, and Hugeicons is the one free prefix', () => {
  const drop = {
    majesticons: ['home'], mage: ['home-fill'], 'akar-icons': ['heart-fill'], 'gravity-ui': ['heart-fill'],
    'ant-design': ['home-filled', 'home-twotone'], tdesign: ['home-filled'], ion: ['home', 'home-sharp'],
  }
  for (const [pack, names] of Object.entries(drop)) for (const n of names) assert.equal(matchesRegular(pack, n), false, `${pack} ${n}`)
  for (const [pack, n] of [['majesticons', 'home-line'], ['mage', 'home'], ['gravity-ui', 'house'], ['ant-design', 'home-outlined'], ['ion', 'home-outline'], ['ion', 'logo-github'], ['hugeicons', 'home-01']]) {
    assert.equal(matchesRegular(pack, n), true, `${pack} ${n}`)
  }
  assert.ok(read('ion').names.every((n) => /-outline$|^logo-/.test(n)), 'the committed ion head holds Regular names only')
  assert.equal(ICON_PACK_TIERS.hugeicons.tier, 'free')
  assert.deepEqual(Object.keys(ICON_PACK_TIERS).filter((p) => p.startsWith('hugeicons')), ['hugeicons'])
})
