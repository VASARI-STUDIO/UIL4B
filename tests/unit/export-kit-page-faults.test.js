// Faults that showed on drawn kit pages, and the log line of a failed build.
//   1. A Toolbook palette line is whole.                Break: in 45_uil4b/pages14.js put clipLines(th, job, Ty.lab, tw, 3) back.
//   2. A fitted ink takes its own name.                 Break: drop the rename beside fitInk in brandFromProject.js.
//   3. An unnamed project reads "Your brand" on the website, and the identity name wins over it.
//                                                       Break: have siteBrand return the name "Your name"; send documentProjectName from the runner.
//   4. Printed shares add to 100.                       Break: return Math.round(share * 100) in exportThemes/v2/index.js; or give the spare points to the smallest.
//   5. The mark page's number has its own ground.       Break: remove the rect patched into 38_foundry/bold.js.
//   6. The grid page's "Email" label is in the ink.     Break: put c: 'quiet' back on it in 38_foundry/pages.js.
//   7. A failure log has a code and a code line, never the message.
//                                                       Break: add message: e.message to failureFields.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadEngine, renderKitWhole, siteBrand } from '../../api/_lib/exportThemeRoute.js'
import { failureFields } from '../../api/_lib/errorSite.js'
import { wholePercents } from '../../api/_lib/exportThemes/v2/percents.js'
import { v2BrandFrom } from '../../api/_lib/exportThemes/v2/index.js'
import { colorName } from '../../src/utils/paletteNames.js'

const COLOURS = ['#2E6A36', '#49A086', '#61BF6B', '#DEE5D9', '#133718']
const DESIGN = { palette: { base: COLOURS[0], colors: COLOURS } }
const E = await loadEngine()
const sectionOf = async (theme, id, design = DESIGN) => {
  const book = await renderKitWhole({ theme, what: 'book', design, projectName: 'Dune', free: false, plan: { id: 'pro' } })
  return book.html.split('<section').find((s) => s.slice(0, 160).includes(`data-id="${id}"`))
}

test('1. the Toolbook palette prints each job whole, and none for a colour with no job of its own', async () => {
  const text = (await sectionOf('45-uil4b', 'palette', { palette: { base: COLOURS[0], colors: [...COLOURS, '#7A2E2E'] } })).replace(/<[^>]+>/g, '')
  assert.ok(text.includes('Buttons, links and the one thing to do next.'))
  assert.ok(!text.includes('Where the main colours need'))
})

test('2. every chosen colour is listed as chosen, under its own name, and no made ink is added beside it', () => {
  const brand = E.projectToBrand({ design: DESIGN, fit: true })
  const plain = E.projectToBrand({ design: DESIGN, fit: false })
  assert.equal(brand.colours.find((c) => c.id === 'ink').hex, plain.colours.find((c) => c.id === 'ink').hex)
  assert.equal(brand.colours.filter((c) => c.role !== 'label').length, COLOURS.length)
  for (const hex of COLOURS) assert.equal(brand.colours.find((c) => c.hex === hex)?.name, colorName(hex), hex)
})

test('3. the name rule: project, else identity, else "Your brand"', () => {
  const name = (projectName, design = DESIGN) => siteBrand(E.projectToBrand({ design, projectName })).name
  assert.equal(name(''), 'Your brand')
  assert.equal(name('', { ...DESIGN, identity: { name: 'Harbour' } }), 'Harbour')
  assert.equal(name('Dune', { ...DESIGN, identity: { name: 'Harbour' } }), 'Dune')
  const runner = readFileSync(new URL('../../src/hooks/useExportRunner.js', import.meta.url), 'utf8')
  assert.match(runner, /requestThemeExport\(\{[^}]*projectName: fileProject/)
  const sheet = readFileSync(new URL('../../src/components/export/KitPageSheet.jsx', import.meta.url), 'utf8')
  assert.match(sheet, /projectName, preview: true/)
})

test('4. shares are whole and add to 100', () => {
  assert.deepEqual(wholePercents([1 / 3, 1 / 3, 1 / 3]), [34, 33, 33])
  assert.deepEqual(wholePercents([0, 0]), [0, 0])
  assert.deepEqual(wholePercents([0.228, 0.114, 0.114, 0.4, 0.114]), [23, 11, 11, 44, 11], 'equal colours print equal shares')
  const shares = v2BrandFrom(E.projectToBrand({ design: DESIGN, fit: true }), DESIGN).colours.map((c) => c.share)
  assert.equal(shares.reduce((a, b) => a + b, 0), 100)
  const many = { palette: { base: COLOURS[0], colors: [...COLOURS, '#7A2E2E', '#2E4A7A', '#7A6A2E', '#5A2E7A', '#2E7A76', '#7A2E5E', '#444B2A', '#A86A3D'] } }
  const raw = E.projectToBrand({ design: many, fit: true }), listed = v2BrandFrom(raw, many).colours, sum = raw.colours.filter((c) => c.role !== 'label').slice(0, 12).reduce((a, c) => a + c.share, 0)
  assert.equal(listed.length, 12)
  assert.equal(listed.reduce((a, c) => a + c.share, 0), 100)
  const ground = raw.colours.find((c) => c.role === 'ground').share / sum * 100
  assert.ok(Math.abs(Math.max(...listed.map((c) => c.share)) - ground) <= 3, 'the largest is not given the unlisted colours')
})

test('5. the Foundry mark page draws a ground under its page number', async () => {
  const boxes = [...(await sectionOf('38-foundry', 'mark')).matchAll(/left:1164px;top:684px;width:68px;height:24px;[^"]*/g)].map((m) => m[0])
  assert.ok(boxes.some((b) => /background:#[0-9a-f]{6}/i.test(b)), 'a solid ground, not only the outline')
})

test('6. the Foundry grid page sets "Email" in the ink', () => {
  const src = readFileSync(new URL('../../api/_lib/exportThemes/fonts/v2/03_themes/38_foundry/pages.js', import.meta.url), 'utf8')
  assert.match(src, /c: 'ink', h: 'Email'/)
})

test('7. a failure log carries the code line and a fixed-shape code, never the message', () => {
  const e = Object.assign(new TypeError('SECRET design text'), { code: 'ERR_X1' })
  e.stack = 'TypeError: SECRET design text\n    at f (/srv/api/_lib/exportThemes/engine/brand.js:95:11)'
  assert.deepEqual(failureFields(e), { name: 'TypeError', code: 'ERR_X1', at: 'exportThemes/engine/brand.js:95:11' })
  const odd = failureFields(Object.assign(new Error('SECRET'), { code: 'SECRET words' }))
  assert.equal(odd.code, undefined)
  assert.ok(!JSON.stringify(odd).includes('SECRET'))
})
