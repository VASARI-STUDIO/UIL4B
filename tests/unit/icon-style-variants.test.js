import test from 'node:test'
import assert from 'node:assert/strict'
import {
  STYLE_SETS,
  sheetFileName,
  specimenPath,
  specimenSheetSvg,
  splitStyle,
  styleVariants,
  variantPlan,
} from '../../src/utils/iconStyleVariants.js'
import { matchesRegular } from '../../src/data/iconRegularRules.js'
import { canSeePack } from '../../src/data/iconPackTiers.js'

test('every style marked regular is what the library lists as Regular, and no other is', () => {
  for (const [pack, styles] of Object.entries(STYLE_SETS)) {
    for (const st of styles) {
      assert.equal(matchesRegular(pack, `heart${st.suffix}`), st.regular, `${pack} ${st.id}`)
    }
  }
})

test('splitStyle takes the longest suffix and keeps a bare name whole', () => {
  assert.deepEqual(splitStyle('ph', 'heart-bold').base, 'heart')
  assert.equal(splitStyle('ph', 'heart-bold').style.id, 'bold')
  assert.equal(splitStyle('material-symbols', 'home-outline-rounded').style.id, 'outline-rounded')
  assert.equal(splitStyle('material-symbols', 'home-outline-rounded').base, 'home')
  assert.equal(splitStyle('fluent', 'heart-24-filled').base, 'heart')
  assert.equal(splitStyle('lucide', 'heart').base, 'heart')
  assert.equal(splitStyle('ph', 'heart').style.id, 'regular')
})

test('styleVariants lists the own pack first, every style of it, then the same name in other style packs', () => {
  const list = styleVariants('ph:heart-bold', { tier: 'free' })
  const own = list.filter((v) => v.pack === 'ph')
  assert.deepEqual(own.map((v) => v.name), ['heart', 'heart-thin', 'heart-light', 'heart-bold', 'heart-fill', 'heart-duotone'])
  assert.equal(list[0].pack, 'ph')
  assert.deepEqual(list.filter((v) => v.current).map((v) => v.ref), ['ph:heart-bold'])
  assert.ok(list.some((v) => v.ref === 'tabler:heart-filled' && v.packLabel === 'Tabler Icons'))
  assert.ok(list.some((v) => v.ref === 'fluent:heart-24-regular'))
})

test('a pack with no listed styles starts the sheet with its own glyph and still offers the others', () => {
  const list = styleVariants('lucide:heart', { tier: 'free' })
  assert.equal(list[0].ref, 'lucide:heart')
  assert.equal(list[0].current, true)
  assert.ok(list.length > 5)
  assert.equal(new Set(list.map((v) => v.ref)).size, list.length)
})

test('an input with no pack has no variants', () => {
  assert.deepEqual(styleVariants('heart'), [])
  assert.deepEqual(styleVariants(''), [])
})

test('variantPlan groups names by pack for one request each', () => {
  const plan = variantPlan(styleVariants('ph:heart', { tier: 'paid' }))
  assert.ok(plan.get('ph').includes('heart-fill'))
  assert.ok(plan.get('tabler').includes('heart-filled'))
  assert.equal(plan.size, Object.keys(STYLE_SETS).length)
  assert.equal(new Set(plan.get('ph')).size, plan.get('ph').length, 'one request name each')
})

test('a signed-out viewer is planned only the packs the library shows them', () => {
  const anon = variantPlan(styleVariants('ph:heart', { tier: 'anon' }))
  const paid = variantPlan(styleVariants('ph:heart', { tier: 'paid' }))
  assert.ok(anon.size > 0 && anon.size < paid.size, `anon ${anon.size} of ${paid.size}`)
  for (const pack of anon.keys()) assert.ok(canSeePack(pack, 'anon'), `${pack} is not for a signed-out viewer`)
})

test('specimenSheetSvg lays out each variant with its labels and escapes text', () => {
  const items = [
    { glyph: { body: '<path stroke="currentColor" d="M0 0"/>', width: 24, height: 24 }, styleLabel: 'Bold', packLabel: 'Phosphor & co' },
    { glyph: { body: '<path d="M1 1"/>', width: 256, height: 256 }, styleLabel: 'Fill', packLabel: 'Phosphor' },
  ]
  const svg = specimenSheetSvg(items, { title: 'heart <3', credits: ['Phosphor by Phosphor Icons, MIT'] })
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/)
  assert.equal((svg.match(/<g transform/g) || []).length, 2)
  assert.ok(svg.includes('Phosphor &amp; co'))
  assert.ok(svg.includes('>Bold</text>') && svg.includes('>Fill</text>'), 'each cell names its style')
  assert.ok(svg.includes('>Phosphor</text>'), 'each cell names its pack')
  assert.ok(svg.includes('heart &lt;3'))
  assert.ok(svg.includes('viewBox="0 0 256 256"'))
  assert.ok(!svg.includes('currentColor'))
  assert.ok(svg.includes('Phosphor by Phosphor Icons, MIT'))
  assert.ok(!/[–—]/.test(svg))
})

test('specimenPath keeps the ref in one segment and file names carry the base', () => {
  assert.equal(specimenPath('ph:heart-bold'), '/create/icons/ph%3Aheart-bold/styles')
  assert.equal(sheetFileName('ph:heart-bold', 'svg'), 'heart-styles.svg')
  assert.equal(sheetFileName('tabler:a b', 'png'), 'a-b-styles.png')
})
