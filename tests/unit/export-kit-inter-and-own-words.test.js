// Inter is drawn in Inter, a font nobody has heard of is still named, and a customer's Foundry and Fieldwork books say nothing about the sample's own mark.
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { projectToBrand } from '../../api/_lib/exportThemes/brandFromProject.js'
import { renderV2Book } from '../../api/_lib/exportThemes/v2/index.js'
import { TTF_FAMILIES } from '../../api/_lib/exportThemes/fontCatalogue.js'
import { contrast } from '../../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/tones.js'

const KITS = ['45-uil4b', '38-foundry', '42-fieldwork', '43-daybook']
const FONTS = new URL('../../api/_lib/exportThemes/fonts/', import.meta.url)
const face = (family, weight) => ({ family, weight, category: 'sans-serif' })
const book = async (theme, family, base = '#4F7A4A') => {
  const design = { palette: { base, harmony: 'auto', colors: [base, '#F2EFE6'] }, fonts: { heading: face(family, 600), body: face(family, 400) } }
  const { html, ids } = await renderV2Book({ theme, brand: projectToBrand({ design, projectName: 'Moss', fit: true }), design, page: '16x9', free: false })
  const pages = html.split(/(?=<section[^>]*class="[^"]*\bpg\b|<div[^>]*class="[^"]*\bpg\b)/).slice(1)
  const text = (p) => p.replace(/<(style|script)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, '\n').split('\n').map((l) => l.trim()).filter(Boolean)
  return { html, page: (id) => pages[ids.indexOf(id)], text: (id) => text(pages[ids.indexOf(id)]), all: text(html) }
}

// MUTATION: take Inter out of TTF_FAMILIES; every book says it is shown in Commissioner.
test('Inter has its files and its licence here, and every kit draws it', async () => {
  for (const w of TTF_FAMILIES.Inter.weights) for (const ext of ['ttf', 'woff2']) assert.ok(existsSync(new URL(`Inter-${w}.${ext}`, FONTS)), `Inter-${w}.${ext}`)
  assert.match(readFileSync(new URL('Inter-OFL.txt', FONTS), 'utf8'), /The Inter Project Authors[\s\S]*SIL OPEN FONT LICENSE/)
  for (const kit of KITS) assert.doesNotMatch((await book(kit, 'Inter')).html, /Shown in/, kit)
})

// MUTATION: drop the `asked` line in brandFromProject.js; the book names Commissioner as if the person had chosen it.
test('a font in no catalogue is named beside the one drawn in its place', async () => {
  for (const kit of KITS) assert.match((await book(kit, 'Zorgon Display')).html, /Shown in Commissioner\. Your font is Zorgon Display\./, kit)
})

test('a font name that is not plain words is never printed', async () => {
  for (const kit of KITS) assert.doesNotMatch((await book(kit, 'Zorgon <b>x</b>')).html, /Zorgon/, kit)
})

test('one very long word in a font name is cut short, so it stays inside its note', async () => {
  for (const kit of KITS) {
    const { html } = await book(kit, 'W'.repeat(60))
    assert.match(html, /Your font is W{21}…\./, kit)
    assert.doesNotMatch(html, /W{23}/, kit)
  }
})

test("Foundry's faces page names each font once", async () => {
  assert.equal((await book('38-foundry', 'Inter')).text('faces').filter((l) => l === 'IBM Plex Mono').length, 1)
})

test("no sentence about the sample's own mark or meter is left in a customer's book", async () => {
  for (const kit of ['38-foundry', '42-fieldwork']) assert.deepEqual((await book(kit, 'Inter')).all.filter((l) => /(second|filled|highlight) quarter|carries the highlight|0\.8 of|outside the six/i.test(l)), [], kit)
})

// MUTATION: return `role` from actionOf; the button token goes back to the ink while the palette page gives buttons to the main colour.
test("Foundry's button takes the main colour wherever it can be seen and its label reads, and its ink stays the ink", async () => {
  const { text } = await book('38-foundry', 'Inter')
  const row = (id, name) => { const t = text(id), i = t.indexOf(name); return t.slice(i, i + 6).join(' ') }
  assert.match(row('system', '--action'), /#4F7A4A/)
  assert.match(row('system', '--text'), /#070807/)
  const pale = await book('38-foundry', 'Inter', '#FFF3A3'), t = pale.text('system'), hex = t.slice(t.indexOf('--action')).find((l) => /^#[0-9A-F]{6}$/i.test(l))
  assert.ok(contrast(hex, '#FFFFFF') >= 3, `a pale main colour is not made a button on a pale page: ${hex}`)
})
