// The three pages Toolbook draws for a tool's PNG: the colours, the status colours and the tints. Each is read back from the HTML the
// server draws.
//
// MUTATIONS (each turns the test named red):
//   1. v2/index.js allColours stops adding the colours past the brand's twelve  -> "colours: every chosen colour..."
//   2. pages20.js measures the light ratio against C.bone                       -> "status: ..."
//   3. pages20.js widens step 500 in place of the person's colour               -> "tints: the row that opens..."
//   4. exportDocument.js documentDesign drops tints.mark                        -> "tints: the request carries mark"
//   5. v2/index.js CREDIT_CSS goes back to a fixed corner, or a page stops placing it -> "the Free credit..."
import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { renderThemeKitPage, loadEngine } from '../../api/_lib/exportThemeRoute.js'
import { documentDesign } from '../../src/utils/exportDocument.js'
import { ratio } from '../../api/_lib/exportThemes/engine/color.js'

mock.method(console, 'warn', () => {})
mock.method(console, 'error', () => {})
const E = await loadEngine()

const base0 = { palette: { base: '#2F6B4F', harmony: 'auto', colors: ['#2F6B4F', '#1B1F1C'] } }

// The page's texts in drawn order; an icon reads as "icon:" and its stroke colour.
async function draw(pageId, design) {
  const { html } = await renderThemeKitPage({ theme: '45-uil4b', pageId, page: 'a4-portrait', design, projectName: 'Plain Co', free: false }, E)
  const page = html.slice(html.indexOf('<section'))
    .replace(/<(style|script)[\s\S]*?<\/\1>/g, '')
    .replace(/<svg[\s\S]*?<\/svg>/g, (s) => `<i>icon:${s.match(/stroke="(#[0-9A-Fa-f]{6})"/)?.[1] || ''}</i>`)
  assert.ok(page.includes(`data-id="${pageId}"`), `${pageId} was not the page drawn`)
  return { page, texts: page.split(/<[^>]+>/).map((s) => s.trim()).filter(Boolean) }
}
const cut = (r) => `${r >= 10 ? (Math.floor(r * 10) / 10).toFixed(1) : (Math.floor(r * 100) / 100).toFixed(2)}:1`
const HEX = /^#[0-9A-F]{6}$/

test('colours: every chosen colour is there once, twelve included, and the shares are said once', async () => {
  const ALL = ['#2F6B4F', '#1B1F1C', '#F4F1EA', '#C8553D', '#E9C46A', '#6B4F8A', '#2A6F97', '#D98CA6', '#7A8450', '#8C5A3C', '#112233', '#EEDDCC']
  for (const n of [1, 4, 7, 10, 12]) {
    const { texts } = await draw('palette', { palette: { base: ALL[0], harmony: 'auto', colors: ALL.slice(0, n) } })
    for (const hex of ALL.slice(0, n)) assert.equal(texts.filter((s) => s === hex).length, 1, `${n} colours: ${hex}`)
    assert.ok(texts.includes(n === 1 ? 'Our colour' : 'Our colours, by share'))
    assert.ok(texts.includes('Added by the kit'))
    if (n === 7) assert.ok(texts.includes('28% of the design. Buttons, links and the one thing to do next. The other six share the rest evenly, about 12% each.'))
  }
})

const count = (texts, s) => texts.filter((x) => x === s).length

test('status: each state gives its light and dark code, with ratios that read, and names the chosen step', async () => {
  for (const [states, base] of [[undefined, '500'], [{ baseStep: '600', error: { custom: -29 } }, '600']]) {
    const { texts } = await draw('status-colours', states ? { ...base0, states } : base0)
    assert.ok(texts.includes('Status colours, at work'))
    const said = texts.flatMap((s, i) => { const m = s.match(/^On (light|dark) (\S+:1)$/); return m ? [{ on: m[1], r: m[2], hex: texts[i - 2] }] : [] })
    assert.equal(said.length, 8)
    for (const { on, r, hex } of said) {
      const real = ratio(hex, on === 'light' ? '#FFFFFF' : '#121614')
      assert.equal(r, cut(real)); assert.ok(real >= 4.5, `${hex} on ${on}`)
    }
    if (!states) assert.equal(texts.filter((s) => /^(Your colour|Yours), step 500$/.test(s)).length, 4)
    else assert.ok(texts.some((s) => s.endsWith('step 600') || s.endsWith('from your 600')))
  }
})

// Steps that no colour system would draw by itself, light to dark.
const SCALE = ['#FAF0FF', '#F2E0FD', '#EBD2FB', '#DCB4F6', '#CD96F1', '#BE78EC', '#AF5AE7', '#9A47CF', '#8534B7', '#70219F', '#5B0E87', '#46006F', '#2F004A']
const tints = async (n, mark) => (await draw('tint-steps', { ...base0, tints: { scale: SCALE.slice(0, n), mark } })).texts
// the hex of the open row: the last one before 'Your colour'
const opened = (texts) => {
  const i = texts.findIndex((s) => s.startsWith('Your colour, at '))
  return i < 0 ? null : texts.slice(0, i).reverse().find((s) => HEX.test(s))
}

test('tints: the row that opens is the one holding the colour, at 9, 11 and 13 steps; with no match none opens', async () => {
  for (const n of [9, 11, 13]) {
    for (const at of [0, n >> 1, n - 1]) {
      const texts = await tints(n, SCALE[at].toLowerCase())
      assert.deepEqual(texts.filter((s) => HEX.test(s)), SCALE.slice(0, n), `${n} steps: every step once, in order`)
      assert.equal(opened(texts), SCALE[at], `${n} steps, colour at ${at}`)
      assert.equal(texts.filter((s) => s.startsWith('Your colour')).length, 1)
    }
    const none = await tints(n, '#123456')
    assert.equal(none.filter((s) => s.startsWith('Your colour')).length, 0, `${n} steps: a row opened for an absent colour`)
    assert.deepEqual(none.filter((s) => HEX.test(s)), SCALE.slice(0, n))
  }
})

test('tints: a bad mark is ignored', async () => {
  const none = await tints(11, undefined)
  for (const mark of ['red', '#FFF', '<script>', `${SCALE[2]}; x`, 12, { hex: SCALE[2] }]) {
    assert.deepEqual(await tints(11, mark), none, `mark ${JSON.stringify(mark)} changed the page`)
  }
})

test('tints: the request carries mark', () => {
  const out = documentDesign({ ...base0, tints: { scale: SCALE, mark: SCALE[5] } })
  assert.deepEqual(out.tints, { scale: SCALE, mark: SCALE[5] })
})

test('the Free credit stands where each page leaves room for it, never over a colour\'s own words', async () => {
  const tint = { ...base0, tints: { scale: SCALE.slice(0, 11), mark: SCALE[5] } }
  for (const [pageId, design] of [['palette', base0], ['status-colours', base0], ['tint-steps', tint]]) for (const page of ['16x9', 'a4-portrait']) {
    const { html } = await renderThemeKitPage({ theme: '45-uil4b', pageId, page, design, projectName: 'Plain Co', free: true }, E)
    assert.equal((html.match(/<p class="uil4b-credit">/g) || []).length, 1, pageId)
    assert.match(html, /\.uil4b-credit\{position:absolute;top:var\(--credit-top,auto\);right:var\(--credit-right,16px\);bottom:var\(--credit-bottom,4px\);/)
    const at = html.match(/<section\b[^>]*style="([^"]*)/)[1]
    if (pageId === 'palette' && page === '16x9') assert.match(at, /--credit-bottom:24px;--credit-right:20px;/)
    else assert.match(at, /--credit-bottom:auto;--credit-top:\d+px;--credit-right:\d+px;/, `${pageId} ${page}`)
  }
})

test('colours: a list far longer than any palette draws its first sixty', async () => {
  const many = Array.from({ length: 300 }, (_, i) => `#${((i * 2654435 + 4096) % 16777216).toString(16).padStart(6, '0')}`.toUpperCase())
  const { texts } = await draw('palette', { palette: { base: many[0], harmony: 'auto', colors: many } })
  assert.ok(texts.includes(many[59]))
  assert.ok(!texts.includes(many[60]) && !texts.includes(many[299]))
})
