// The three pages Toolbook draws for a tool's PNG: the colours, the status colours and the tints. Each is read back from the HTML the
// server draws.
//
// MUTATIONS (each turns the test named red):
//   1. pages19.js shares a part of the 100 with the added colours (or drops a chosen row)  -> "colours: every chosen colour..."
//   2. pages20.js measures the light ratio against C.white in place of the page           -> "status: the usual hues..."
//   3. pages20.js always draws the 'On light' and 'On dark' cells                          -> the same test
//   4. v2/index.js stops setting theme.states                                              -> "status: a moved base step..."
//   5. pages20.js opens the 500 step in place of the person's colour                       -> "tints: the row that opens..."
//   6. v2/index.js takes `mark` without the hex check and pages20.js falls back to step 500 -> "tints: a bad mark is ignored"
//   7. exportDocument.js documentDesign drops tints.mark                                   -> "tints: the request carries mark"
import { semanticPairs } from '../../src/utils/semanticRoleModel.js'
import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { renderThemeKitPage, loadEngine } from '../../api/_lib/exportThemeRoute.js'
import { documentDesign } from '../../src/utils/exportDocument.js'
import { ratio } from '../../api/_lib/exportThemes/engine/color.js'

mock.method(console, 'warn', () => {})
mock.method(console, 'error', () => {})
const E = await loadEngine()

const base = { palette: { base: '#2F6B4F', harmony: 'auto', colors: ['#2F6B4F', '#1B1F1C'] } }

// The page's texts in drawn order; an icon reads as "icon:" and its stroke colour.
async function draw(pageId, design) {
  const { html } = await renderThemeKitPage({ theme: '45-uil4b', pageId, design, projectName: 'Plain Co', free: false }, E)
  const page = html.slice(html.indexOf('<section'))
    .replace(/<(style|script)[\s\S]*?<\/\1>/g, '')
    .replace(/<svg[\s\S]*?<\/svg>/g, (s) => `<i>icon:${s.match(/stroke="(#[0-9A-Fa-f]{6})"/)?.[1] || ''}</i>`)
  assert.ok(page.includes(`data-id="${pageId}"`), `${pageId} was not the page drawn`)
  return { page, texts: page.split(/<[^>]+>/).map((s) => s.trim()).filter(Boolean) }
}
const cut = (r) => `${r >= 10 ? (Math.floor(r * 10) / 10).toFixed(1) : (Math.floor(r * 100) / 100).toFixed(2)}:1`
const HEX = /^#[0-9A-F]{6}$/

test('colours: every chosen colour is there, the shares total 100 and no added colour has one', async () => {
  const ALL = ['#2F6B4F', '#1B1F1C', '#F4F1EA', '#C8553D', '#E9C46A', '#6B4F8A', '#2A6F97', '#D98CA6', '#7A8450', '#8C5A3C']
  for (const n of [1, 4, 5, 7, 8, 9, 10]) {
    const chosen = ALL.slice(0, n)
    const { texts } = await draw('palette', { palette: { base: ALL[0], harmony: 'auto', colors: chosen } })
    for (const hex of chosen) assert.ok(texts.includes(hex), `${n} colours: ${hex} is missing`)
    const shares = texts.filter((s) => /^\d+%$/.test(s)).map((s) => Number(s.slice(0, -1)))
    assert.equal(shares.length, n, `${n} colours: ${shares.length} shares`)
    assert.equal(shares.reduce((a, b) => a + b, 0), 100, `${n} colours: the shares are ${shares}`)
  }
})

// The page's two grounds, and each status's two drawn colours and printed ratios.
async function status(states) {
  const { page, texts } = await draw('status-colours', states ? { ...base, states } : base)
  const light = page.match(/<section[^>]*background:(#[0-9A-Fa-f]{6})/)[1]
  const dark = page.match(/left:640px;top:0px;width:640px;height:720px;background:(#[0-9A-Fa-f]{6})/)[1]
  const said = texts.filter((s) => /:1 on (light|dark)$/.test(s))
  assert.equal(said.length, 8)
  // each ratio follows its icon: the colour is the last hex before it
  texts.forEach((s, i) => {
    const m = s.match(/^(\S+:1) on (light|dark)$/)
    if (!m) return
    const ink = texts.slice(0, i).reverse().find((x) => x.startsWith('icon:')).slice(5)
    assert.equal(m[1], cut(ratio(ink, m[2] === 'light' ? light : dark)), `${ink} on ${m[2]}`)
    assert.ok(ratio(ink, m[2] === 'light' ? light : dark) >= 4.5, `${ink} does not read on ${m[2]}`)
  })
  return texts
}
const count = (texts, s) => texts.filter((x) => x === s).length

test('status: the usual hues sit at step 500 and a colour that covers two places is drawn once', async () => {
  const texts = await status()
  assert.equal(count(texts, 'Step 500'), 4)
  // green and amber read on dark as they are; red and blue go one step lighter there, as they do in the tool
  assert.equal(count(texts, 'Chosen, also on dark'), 2)
  assert.equal(count(texts, 'On light'), 4)
  assert.equal(count(texts, 'On dark'), 2)
  assert.equal(count(texts, '#22C55E'), 1)
})

test('status: a moved base step is the chosen one, and its own dark value is drawn when it does not read there', async () => {
  const texts = await status({ baseStep: '600' })
  assert.equal(count(texts, 'Step 600'), 4)
  assert.equal(count(texts, 'Chosen'), 2)
  assert.equal(count(texts, 'On dark'), 2)
  assert.equal(count(texts, '#DC2626'), 1)
})

test('status: every value is the tool\'s own text colour, a rose or pink Error included', async () => {
  // -29 is how the tool keeps a pink: its Error range runs through 0
  for (const states of [{}, { error: { custom: -29 } }, { baseStep: '600', success: 2, warning: { custom: 60 } }, { baseStep: '400', error: { custom: 340 }, info: 3 }]) {
    const texts = await status(states)
    for (const mode of ['light', 'dark']) {
      for (const role of semanticPairs({ states }, mode)) {
        const hex = role.pairs.find((p) => p.id === 'text-wash').fg
        assert.ok(texts.includes(hex), `${role.role} on ${mode}: ${hex} is not on the page`)
      }
    }
  }
})

// Steps that no colour system would draw by itself, light to dark.
const SCALE = ['#FAF0FF', '#F2E0FD', '#EBD2FB', '#DCB4F6', '#CD96F1', '#BE78EC', '#AF5AE7', '#9A47CF', '#8534B7', '#70219F', '#5B0E87', '#46006F', '#2F004A']
const tints = async (n, mark) => (await draw('tint-steps', { ...base, tints: { scale: SCALE.slice(0, n), mark } })).texts
// the hex of the open row: the last one before 'Your colour'
const opened = (texts) => {
  const i = texts.indexOf('Your colour')
  return i < 0 ? null : texts.slice(0, i).reverse().find((s) => HEX.test(s))
}

test('tints: the row that opens is the one holding the colour, at 9, 11 and 13 steps; with no match none opens', async () => {
  for (const n of [9, 11, 13]) {
    for (const at of [0, n >> 1, n - 1]) {
      const texts = await tints(n, SCALE[at].toLowerCase())
      assert.deepEqual(texts.filter((s) => HEX.test(s)), SCALE.slice(0, n), `${n} steps: every step once, in order`)
      assert.equal(opened(texts), SCALE[at], `${n} steps, colour at ${at}`)
      assert.equal(count(texts, 'Your colour'), 1)
    }
    const none = await tints(n, '#123456')
    assert.equal(count(none, 'Your colour'), 0, `${n} steps: a row opened for an absent colour`)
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
  const out = documentDesign({ ...base, tints: { scale: SCALE, mark: SCALE[5] } }, { withTool: true })
  assert.deepEqual(out.tints, { scale: SCALE, mark: SCALE[5] })
})
