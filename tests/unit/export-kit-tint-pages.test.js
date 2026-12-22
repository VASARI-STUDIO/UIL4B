// The kits' shade and colour pages for a project: the person's colour is step 500, every printed step matches its own swatch,
// and the ground and text colours a kit names are the ones it draws. With a saved ramp of 9, 11 or 13 steps, and with none.
import test from 'node:test'
import assert from 'node:assert/strict'
import { renderKitPages } from '../../scripts/kit-render-pages.mjs'
import { DESIGN, KITS } from '../../scripts/kit-zip-trees.mjs'
import { tintsFor } from '../../src/utils/projectTints.js'
import { tintRampForHex } from '../../src/utils/tintRamp.js'
import { tintLabelsFor } from '../../src/utils/tintLabels.js'

const TEN = ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900']
const BRANDS = { light: ['#2F6B4F', '#1B1F1C', '#F4F1EA'], dark: ['#C8F169', '#0B0D10', '#1A1D22'] }

// `steps` 0 is a project that has saved no ramp.
function project(colors, steps) {
  const design = { ...DESIGN, palette: { base: colors[0], harmony: 'auto', colors } }
  const scale = tintRampForHex(colors[0], steps || 11).map((s) => s.hex.toLowerCase())
  if (steps) design.tints = { ...tintsFor(colors[0]), scale }
  return { design, named: new Map(tintLabelsFor(scale.length).map((label, i) => [label, scale[i]])) }
}

const bare = (html) => html.replace(/<style[\s\S]*?<\/style>/g, '')
const fills = (html) => [...html.matchAll(/background:(#[0-9A-Fa-f]{6})/g)].map((m) => m[1].toLowerCase())
const px = (style, key) => Number(style.match(new RegExp(`(?:^|;)${key}:([\\d.]+)px`))?.[1])
const boxes = (html) => [...html.matchAll(/style="(left:[^"]*)"[^>]*>([^<]*)/g)].map(([, style, words]) => ({
  x: px(style, 'left'), y: px(style, 'top'), w: px(style, 'width'), h: px(style, 'height'),
  fill: style.match(/background:(#[0-9A-Fa-f]{6})/)?.[1].toLowerCase(), words: words.trim(),
}))
// Each line of text with the colour of the last swatch drawn under its top left corner.
function labelled(html) {
  const all = boxes(html)
  const swatches = all.filter((b) => b.fill && b.w && b.h)
  return all.filter((b) => !b.fill && b.words).map((t) => ({
    ...t, on: swatches.findLast((s) => t.x >= s.x && t.x < s.x + s.w && t.y >= s.y && t.y < s.y + s.h),
  }))
}
const HEX = /^#[0-9A-F]{6}$/i

function checkFieldwork(html, named) {
  const texts = labelled(html).filter((t) => t.on)
  for (const t of texts.filter((x) => HEX.test(x.words))) assert.equal(t.on.fill, t.words.toLowerCase(), `${t.words} is printed on its own colour`)
  // the first row is the person's colour
  const steps = texts.map((t) => ({ ...t, step: t.words.match(/(?:^|\s)(\d{2,3})$/)?.[1] })).filter((t) => TEN.includes(t.step))
  const top = Math.min(...steps.map((t) => t.on.y))
  const row = steps.filter((t) => t.on.y === top)
  assert.deepEqual(row.map((t) => t.step), TEN, 'the row prints the ten step names')
  for (const t of row) if (named.has(t.step)) assert.equal(t.on.fill, named.get(t.step), `step ${t.step}`)
}

function checkFoundry(html, named) {
  const row = html.slice(html.indexOf('>Accent<'))
  const swatches = fills(row).slice(0, 10)
  TEN.forEach((step, i) => { if (named.has(step)) assert.equal(swatches[i], named.get(step), `step ${step}`) })
  const printed = [...row.matchAll(/>(#[0-9A-F]{6})</g)].slice(0, 10).map((m) => m[1].toLowerCase())
  assert.deepEqual(printed, swatches, 'each printed hex is its swatch')
}

// One render per kit, brand and ramp: the largest kit takes seconds to draw.
const drawn = new Map()
function render(kit, colors, steps) {
  const key = [kit, colors[0], steps].join()
  if (!drawn.has(key)) drawn.set(key, renderKitPages(kit, 'project', 'wide', { design: project(colors, steps).design }))
  return drawn.get(key)
}

for (const [mode, colors] of Object.entries(BRANDS)) {
  for (const steps of [11, 9, 13, 0]) {
    const what = steps ? `a saved ${steps} step ramp` : 'no saved ramp'
    test(`${mode} brand, ${what}: each kit draws the person's colour as step 500 under the right names`, async () => {
      const { named } = project(colors, steps)
      const own = colors[0].toLowerCase()
      assert.equal(named.get('500'), own, 'the ramp holds the colour at 500')
      // 45-uil4b draws no shade page, so its colour pages are only read below
      for (const kit of KITS.filter((k) => k !== '45-uil4b')) {
        const pages = await render(kit, colors, steps)
        const page = (id) => bare(pages.find((p) => p.id === id).html)
        if (kit === '38-foundry') checkFoundry(page('tints'), named)
        if (kit === '42-fieldwork') checkFieldwork(page('tints'), named)
        if (kit === '43-daybook') assert.match(page('tone-scale'), new RegExp(`>Step 3<[\\s\\S]{0,600}${own}`, 'i'))
      }
    })
  }

  // The page that names each kit's ground and text colours.
  const NAMING = { '38-foundry': 'system', '42-fieldwork': 'system', '43-daybook': 'palette', '45-uil4b': 'colour-roles' }
  for (const kit of KITS) {
    test(`${kit}, ${mode} brand: the ground and text colours it names are the ones it draws`, async () => {
      const pages = await render(kit, colors, 11)
      const naming = bare(pages.find((p) => p.id === NAMING[kit]).html).toLowerCase()
      const all = pages.map((p) => bare(p.html).toLowerCase()).join('')
      const { surface, text } = pages.theme.roles.light
      for (const [role, hex] of [['ground', surface], ['text', text]]) {
        const want = hex.toLowerCase()
        // colour-roles names them; the other kits print the hex
        if (kit !== '45-uil4b') assert.ok(naming.includes(`>${want}<`) || naming.includes(` ${want}<`), `${role} ${want} is printed`)
        assert.ok(fills(naming).includes(want) || naming.includes(`color:${want}`), `${role} ${want} is drawn where it is named`)
      }
      assert.ok(fills(all).includes(surface.toLowerCase()), 'the pages are filled with the ground')
      assert.ok(all.includes(`color:${text.toLowerCase()}`), 'words are set in the text colour')
      if (kit === '45-uil4b') assert.ok(fills(bare(pages.find((p) => p.id === 'palette').html)).includes(colors[0].toLowerCase()), 'the colour is on the palette page')
      if (kit === '38-foundry') {
        // the shade page tags the light ground under its own step
        const all = boxes(bare(pages.find((p) => p.id === 'tints').html))
        const swatches = all.filter((b) => b.fill && b.w && b.h)
        // a tag is centred under its swatch
        const under = (t) => swatches.findLast((s) => Math.abs(s.x + s.w / 2 - (t.x + t.w / 2)) < 1 && s.y < t.y && t.y - s.y < 140)
        for (const [theme, letter] of [['light', 'L']]) {
          for (const [token, role] of [['--surface', 'surface']]) {
            const tag = all.find((t) => t.words === `${token} ${letter}`)
            assert.equal(tag && under(tag)?.fill, pages.theme.roles[theme][role].toLowerCase(), `${token} ${letter} tags its own colour`)
          }
        }
      }
    })
  }
}
