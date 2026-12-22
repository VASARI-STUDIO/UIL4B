// A kit's sample words are swapped out of a customer's pages. The customer's own words are not sample words, even when they are the same word.
//
// MUTATIONS (each turns a test here red):
//   1. 38_foundry/tokens.js swapSample stops lifting the customer's strings out ("Paper & Clay" becomes "Ground & Danger")
//   2. it lifts only the brand name ("Sun-Bleached Fern" becomes "Sun-Bleached Positive")
//   4. it lifts only whole texts, or not the fixed phrases (the grid page prints the first sentence of the description)
//   3. it lifts single words everywhere, so the scales of a brand called Paper read "Paper 100"
import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { KITS } from '../../scripts/kit-zip-trees.mjs'
import { loadEngine, renderKitWhole } from '../../api/_lib/exportThemeRoute.js'

const warned = mock.method(console, 'warn', () => {})   // a page that throws is drawn plain, with only this warning
const E = await loadEngine()
const GREENS = ['#D92626', '#D99226', '#B5D926', '#49D926', '#26D96E', '#26D9D9', '#266ED9', '#4926D9', '#B526D9', '#D92692']
const text = async (theme, projectName, what = 'book', extra = {}) => {
  const { html } = await renderKitWhole({ theme, what, size: '16x9', design: { palette: { base: GREENS[0], harmony: 'auto', colors: GREENS }, ...extra }, projectName, free: false, plan: { id: 'pro' } }, E)
  return { html, words: html.replace(/<(style|script)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ') }
}

for (const kit of KITS) test(`${kit}: a brand, a colour and a product word that match a sample word keep every letter`, async () => {
  for (const name of ['Paper & Clay', 'Lime Street Studio', 'Invoice Lodge']) {
    for (const what of ['book', 'site']) {
      const { html, words } = await text(kit, name, what)
      assert.doesNotMatch(html, /Ground (&|&amp;) |(&|&amp;) Danger|Highlight Street|item Submit|Invoice Submit|Bleached Positive/, `${kit} ${what} ${name}`)
      if (what === 'book') assert.ok(words.split(name).length > 20, `${kit} names ${name} ${words.split(name).length - 1} times`)
      assert.ok(!['\u0001', '\u0002', '\u0003', '\u0004'].some((c) => html.includes(c)), 'no marker is left behind')
    }
  }
})

test('Foundry prints the first sentence of a description as it was written', async () => {
  for (const line of ['Fern fronds cut in 3 days', 'Clay pots from $20', 'Paper goods, est 12 March', 'Next BAS due on 28 October', 'Nothing to pay this quarter', 'Ready to lodge', 'The first quarter of 2024', 'Fern & Lime, 6 days a week']) {
    const { words } = await text('38-foundry', 'Harbour & Co', 'book', { identity: { name: 'Harbour & Co', line: 'Made well', description: `${line}. Call us today.` } })
    assert.ok(words.includes(line), line)
    assert.doesNotMatch(words, /Positive fronds|Danger pots|Ground goods|0 days|est 00 Mon|Add the year/)
  }
})

test('Foundry still swaps its own words: no sample colour name reaches a customer, and a scale step is named by its role', async () => {
  const plain = (await text('38-foundry', 'Harbour & Co')).words
  assert.doesNotMatch(plain, /\b(Ledger|Marigold|Quarterday|BAS|invoices?)\b/)
  assert.doesNotMatch((await text('38-foundry', 'Paper')).html, />[^<]*\bPaper \d/)
})

test('no page above fell back to the plain drawing', () => {
  assert.deepEqual(warned.mock.calls.map((c) => c.arguments.join(' ')).filter((w) => /drawn plain/.test(w)), [])
})
