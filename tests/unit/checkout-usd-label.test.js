// /checkout writes USD as "US$", as /plans does. Other currencies keep their form.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { formatCurrency, formatCurrencyQualified } from '../../src/utils/currency.js'

test('USD amounts print as US$ with two decimals', () => {
  // Mutation: return formatCurrency for usd and these read "$7.00".
  assert.equal(formatCurrencyQualified(7, 'usd'), 'US$7.00')
  assert.equal(formatCurrencyQualified(4, 'usd'), 'US$4.00')
  assert.equal(formatCurrencyQualified(48, 'usd'), 'US$48.00')
  assert.equal(formatCurrencyQualified(0, 'usd'), 'US$0.00')
})

test('other currencies keep their current form, and formatCurrency itself is unchanged', () => {
  for (const c of ['aud', 'gbp', 'eur', 'nzd', 'cad', 'sgd', 'chf', 'jpy']) {
    assert.equal(formatCurrencyQualified(7, c), formatCurrency(7, c))
  }
  assert.equal(formatCurrency(7, 'usd'), '$7.00')
})

test('/checkout formats every amount through the qualified helper', () => {
  const src = fs.readFileSync(path.join(process.cwd(), 'src/pages/Checkout.jsx'), 'utf8')
  assert.ok(!/\bformatPrice\b/.test(src), 'a bare-$ formatter is back on /checkout')
  assert.equal((src.match(/formatCurrencyQualified\(/g) || []).length, 3)
})
