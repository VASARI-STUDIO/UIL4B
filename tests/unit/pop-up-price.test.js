import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import { transformWithOxc } from 'vite'
import { leadOffer, perMonthOf } from '../../src/config/planLadder.js'
import { perMonth } from '../../src/config/planFacts.js'
import { withAvailability } from '../user-sim/price-payload.js'

const yearly = { usd: 48, aud: 96, cad: 72, chf: 48, eur: 48, gbp: 42, nzd: 108, sgd: 72 }
const monthly = { usd: 7, aud: 11, cad: 10, chf: 7, eur: 7, gbp: 6, nzd: 13, sgd: 10 }
const prices = withAvailability({ monthly, yearly })

test('the line names the month, the yearly total and the trial in every currency', () => {
  for (const code of Object.keys(yearly)) {
    const offer = leadOffer({ prices, currency: code })
    assert.ok(offer, code)
    assert.equal(offer.plan.id, 'yearly', code)
    assert.ok(offer.amount.includes(String(yearly[code] / 12)), `${code} ${offer.amount}`)
    assert.ok(offer.billed.includes(String(yearly[code])), `${code} ${offer.billed}`)
    assert.equal(offer.terms, '7 days free, cancel any time.')
  }
  assert.equal(leadOffer({ prices, currency: 'aud' }).amount, 'A$8')
  assert.equal(leadOffer({ prices, currency: 'gbp' }).amount, '£3.50')
})

test('a total that does not divide evenly rounds up, never down', () => {
  assert.equal(perMonthOf(39.99, 12, 'usd'), 3.34)
  assert.equal(perMonthOf(100, 12, 'aud'), 8.34)
  assert.equal(perMonthOf(96, 12, 'aud'), 8)
  for (let cents = 100; cents < 20000; cents += 1) assert.ok(perMonthOf(cents / 100, 12, 'aud') * 12 >= cents / 100 - 1e-9, `${cents}`)
  assert.equal(perMonth(39.99, 12, 'usd'), 3.34)
})

test('no live price, no line', () => {
  assert.equal(leadOffer({ prices: null, currency: 'aud' }), null)
  assert.equal(leadOffer({ prices: withAvailability({ monthly: {}, yearly: {} }), currency: 'aud' }), null)
})

// Every lock with a message of its own places the shared line. Drop one and this fails.
const PLACES = [
  'src/components/QuotaMeter.jsx', 'src/components/SaveRefusal.jsx', 'src/components/SaveTypeSystem.jsx', 'src/components/UIKitGuide.jsx',
  'src/components/dashboard/ParkedLine.jsx', 'src/components/discover/GalleryCloseCta.jsx',
  'src/components/export/ExportKitMenu.jsx', 'src/components/export/PaletteExport.jsx',
  'src/components/library/ButtonLibraryDialog.jsx', 'src/components/library/GalleryEndGate.jsx',
  'src/components/library/GroupSavePicker.jsx', 'src/components/library/LockedTease.jsx',
  'src/components/palette/board/BoardExplore.jsx', 'src/components/palette/board/BoardDock.jsx', 'src/components/save-share/SavePanel.jsx',
  'src/components/tool-previews/ProScene.jsx', 'src/components/workspace/Dialogs.jsx',
  'src/pages/BrandStarter.jsx', 'src/pages/ProjectDetail.jsx',
]
test('every lock with its own message carries the price line', () => {
  for (const file of PLACES) assert.match(fs.readFileSync(file, 'utf8'), /<ProPrice\b/, file)
})

const PATH = 'src/components/ProPrice.jsx'
const { code } = await transformWithOxc(fs.readFileSync(PATH, 'utf8'), PATH, { lang: 'jsx', jsx: { runtime: 'classic', pragma: 'h' } })
const body = code.replace(/^import\s[^\n]*\n/gm, '').replace(/^export (default )?function/gm, 'function')
const draw = (account) => vm.runInNewContext(`(function(){${body}\n;return ProPrice({})})()`, {
  h: (type, props, ...children) => ({ type, props, children }),
  useMemo: (make) => make(),
  useSubscription: () => account,
  usePrices: () => ({ prices, settled: true }),
  detectCurrency: () => 'aud',
  leadOffer,
})
const words = (node) => (typeof node === 'string' ? node : Array.isArray(node) ? node.map(words).join('') : node ? words(node.children) : '')

test('a free account reads the whole line; a Pro account, or one still being read, sees nothing', () => {
  assert.equal(words(draw({ isPro: false, planKnown: true })), 'A$8 a month, billed yearly at A$96. 7 days free, cancel any time.')
  assert.equal(draw({ isPro: true, planKnown: true }), null)
  assert.equal(draw({ isPro: false, planKnown: false }), null)
  assert.equal(draw(undefined), null, 'a page with no plan provider shows nothing')
})
