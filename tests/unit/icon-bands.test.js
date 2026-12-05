// Result bands and size-variant grouping. The grouping table is checked against the
// collection snapshots, and buildBands is checked for order, the float rule and group counts.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { buildBands, collapsedRow, groupSizeVariants, renderOrderGroups, sizeParts, SIZE_PACKS } from '../../src/utils/iconBands.js'
import { classify } from '../../src/utils/iconStyleMap.js'

const COLLECTIONS = new URL('../../public/iconify/collections/', import.meta.url)

// A ranked item as searchAllSources returns it.
const item = (id, extra = {}) => {
  const [pack, name] = [id.slice(0, id.indexOf(':')), id.slice(id.indexOf(':') + 1)]
  const { style, corners } = classify(pack, name)
  return { id, pack, name, concept: name.replace(/-(?:\d+-)?(?:regular|filled|solid|bold|fill|duotone|light|thin)$/, ''), style, corners, type: 'icon', tier: 1, ...extra }
}

test('fluent sizes of one icon and style collapse into one group (seen to fail: module missing before)', () => {
  const groups = groupSizeVariants([
    item('fluent:arrow-left-20-regular'),
    item('fluent:arrow-left-48-regular'),
    item('fluent:arrow-left-24-regular'),
  ])
  assert.equal(groups.length, 1)
  assert.equal(groups[0].variantCount, 3)
  assert.deepEqual(groups[0].variants.map((v) => v.size), [20, 24, 48])
  assert.equal(groups[0].name, 'arrow-left-24-regular', 'the 24 default shows')
})

test('the size nearest the preferred one shows, and 24 is the default', () => {
  const list = [item('fluent:home-12-filled'), item('fluent:home-20-filled'), item('fluent:home-48-filled')]
  assert.equal(groupSizeVariants(list, 48)[0].name, 'home-48-filled')
  assert.equal(groupSizeVariants(list, 16)[0].name, 'home-12-filled', '12 and 20 are both 4 away from 16: the nearer ranked first wins')
  assert.equal(groupSizeVariants(list)[0].name, 'home-20-filled', 'nearest 24 when 24 is absent')
})

test('different styles, packs or bases stay separate groups', () => {
  const groups = groupSizeVariants([
    item('fluent:home-24-regular'), item('fluent:home-24-filled'),
    item('fluent:home-20-regular'), item('lucide:home'), item('fluent:house-24-regular'),
  ])
  assert.equal(groups.length, 4)
  assert.equal(groups.find((g) => g.name === 'home-24-regular').variantCount, 2)
  assert.equal(groups.find((g) => g.id === 'lucide:home').variantCount, 1)
})

test('a group takes the place of its best-ranked variant and order is otherwise kept', () => {
  const groups = groupSizeVariants([item('lucide:cog'), item('fluent:cog-48-regular'), item('ph:gear'), item('fluent:cog-24-regular')])
  assert.deepEqual(groups.map((g) => g.pack), ['lucide', 'fluent', 'ph'])
})

test('heroicons: the bare -solid glyph is the 24 size of -16- and -20-', () => {
  const groups = groupSizeVariants([item('heroicons:home-solid'), item('heroicons:home-16-solid'), item('heroicons:home-20-solid'), item('heroicons:home')])
  assert.equal(groups.length, 2)
  const solid = groups.find((g) => g.variantCount === 3)
  assert.equal(solid.name, 'home-solid')
})

test('a name ending in a number that is not a size is not grouped', () => {
  assert.equal(sizeParts('tabler', 'clock-12'), null)
  assert.equal(sizeParts('fluent', 'presence-available-10-filled'), null)
  assert.equal(groupSizeVariants([item('mingcute:close-small-fill'), item('mingcute:close-medium-fill')]).length, 2)
})

test('the size table is the one the snapshots show', { skip: !fs.existsSync(COLLECTIONS) }, () => {
  const SIZES = new Set([12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 48, 56, 64])
  const found = {}
  for (const file of fs.readdirSync(COLLECTIONS)) {
    const data = JSON.parse(fs.readFileSync(new URL(file, COLLECTIONS), 'utf8'))
    const names = new Set([...(data.uncategorized || []), ...Object.values(data.categories || {}).flat()])
    // base + style word -> the sizes that exist, for names shaped `<base>-<size>-<style>`
    const groups = new Map()
    for (const n of names) {
      const m = /^(.+)-(\d+)-(filled|regular|light|solid|outline|fill|line|bold)$/.exec(n)
      if (!m || !SIZES.has(Number(m[2]))) continue
      const key = `${m[1]}-${m[3]}`
      if (!groups.has(key)) groups.set(key, new Set())
      groups.get(key).add(Number(m[2]))
    }
    const multi = [...groups.values()].filter((s) => s.size >= 2)
    if (multi.length >= 20) found[file.replace('.json', '')] = new Set(multi.flatMap((s) => [...s]))
  }
  assert.deepEqual(Object.keys(found).sort(), Object.keys(SIZE_PACKS).sort(), 'a pack draws sizes the table does not know, or the reverse')
  for (const [pack, sizes] of Object.entries(found)) {
    for (const s of sizes) assert.ok(SIZE_PACKS[pack].sizes.includes(s), `${pack} draws ${s}px, missing from the table`)
  }
})

test('buildBands: Best match, then the style bands in order, then the type bands', () => {
  const { sections, float } = buildBands([
    item('lucide:settings'), item('ph:settings'), item('ph:settings-bold'), item('ph:settings-fill'), item('ph:settings-duotone'),
    item('ph:settings-thin'), item('lucide:sliders'),
    item('logos:acme', { type: 'brand', style: 'colour', tier: 3 }),
    item('noto:gear', { type: 'emoji', style: 'colour', tier: 3 }),
    item('flat-color-icons:settings', { style: 'colour', tier: 3 }),
  ])
  assert.equal(float, null)
  assert.deepEqual(sections.map((s) => s.id), ['best', 'line', 'filled', 'bold', 'duotone', 'thin', 'colour', 'brands', 'emoji'])
  const best = sections[0]
  assert.deepEqual(best.groups.map((g) => g.style), ['line', 'line', 'filled', 'bold', 'duotone'])
})

test('Best match holds at most one tile per style and pack, and only common styles of the top concept', () => {
  const { sections } = buildBands([
    item('lucide:settings'), item('lucide:settings-2'), item('ph:settings'), item('ph:settings-thin'), item('ph:settings-bold'), item('ph:cog'),
  ])
  const best = sections.find((s) => s.id === 'best')
  assert.deepEqual(best.groups.map((g) => g.id), ['lucide:settings', 'ph:settings', 'ph:settings-bold'])
})

test('float rule: an exact brand or country name puts its band first and hides Best match', () => {
  const brand = buildBands([item('lucide:credit-card'), item('logos:stripe', { type: 'brand', style: 'colour' }), item('mingcute:stripe-fill', { tier: 3 })])
  assert.equal(brand.float, 'brands')
  assert.equal(brand.sections[0].id, 'brands')
  assert.ok(!brand.sections.some((s) => s.id === 'best'))
  const flag = buildBands([item('circle-flags:au', { type: 'flag', style: 'colour' }), item('lucide:flag')])
  assert.equal(flag.sections[0].id, 'flags')
  const partial = buildBands([item('lucide:settings'), item('logos:set', { type: 'brand', style: 'colour', tier: 4 })])
  assert.equal(partial.float, null)
  assert.equal(partial.sections[0].id, 'best')
})

test('counts are groups, and an icon is in one band only', () => {
  const list = [
    item('fluent:home-20-regular'), item('fluent:home-24-regular'), item('fluent:home-48-regular'),
    item('fluent:home-24-filled'), item('lucide:home'),
    item('simple-icons:acme', { type: 'brand', style: 'filled', tier: 3 }),
  ]
  const { sections, total } = buildBands(list)
  assert.equal(total, 4)
  assert.equal(sections.find((s) => s.id === 'line').count, 2, 'three fluent sizes plus lucide: two groups')
  assert.equal(sections.find((s) => s.id === 'filled').count, 1, 'the brand is in Brands, not Filled')
  assert.equal(sections.find((s) => s.id === 'brands').count, 1)
  const ids = sections.filter((s) => s.id !== 'best').flatMap((s) => s.groups.map((g) => g.id))
  assert.equal(new Set(ids).size, ids.length)
})

test('Best match never shows two size variants of one icon', () => {
  const { sections } = buildBands([
    item('fluent:chill-20-regular', { concept: 'chill' }), item('fluent:chill-48-regular', { concept: 'chill' }),
    item('fluent:chill-24-filled', { concept: 'chill' }), item('fluent:chill-48-filled', { concept: 'chill' }),
  ])
  const best = sections.find((s) => s.id === 'best')
  assert.equal(best.groups.length, 2)
  assert.deepEqual(best.groups.map((g) => g.style), ['line', 'filled'])
})

test('empty bands are not drawn, and an empty list gives nothing', () => {
  assert.deepEqual(buildBands([]), { sections: [], float: null, total: 0 })
  assert.deepEqual(buildBands([item('lucide:bolt')]).sections.map((s) => s.id), ['best', 'line'])
})

test('collapsedRow takes one icon per pack first; renderOrderGroups joins the rows', () => {
  const { sections } = buildBands([item('lucide:a1'), item('lucide:a2'), item('lucide:a3'), item('tabler:a4'), item('ph:a5')])
  const line = sections.find((s) => s.id === 'line')
  assert.deepEqual(collapsedRow(line, 3).map((g) => g.pack), ['lucide', 'tabler', 'ph'])
  assert.equal(renderOrderGroups(sections, 3).length, 1 + 3, 'Best match holds one tile, the Line row three')
})
