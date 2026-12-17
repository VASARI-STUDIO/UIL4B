// Every place money crosses Stripe's minor units uses the currency's own
// exponent, never a flat 100. Zero- and three-decimal currencies are the cases
// a flat 100 gets wrong.
import test from 'node:test'
import assert from 'node:assert/strict'
import { minorUnitExponent, fromMinorUnits, toMinorUnits } from '../../src/utils/currencyUnits.js'
import { refundedLine } from '../../src/utils/withdrawOutcome.js'
import { money } from '../../api/_lib/trialReminder.js'
import { toCents, fromCents } from '../../api/_lib/pricing.js'

test('exponents follow Stripe, case-insensitively', () => {
  assert.equal(minorUnitExponent('jpy'), 0)
  assert.equal(minorUnitExponent('KRW'), 0)
  assert.equal(minorUnitExponent('usd'), 2)
  assert.equal(minorUnitExponent('Aud'), 2)
  assert.equal(minorUnitExponent('kwd'), 3)
  // Stripe still sends ISK in x100 units.
  assert.equal(minorUnitExponent('isk'), 2)
})

test('minor units round trip for each exponent', () => {
  for (const [cur, display] of [['jpy', 500], ['krw', 4000], ['usd', 4.99], ['aud', 39.99], ['kwd', 1.234], ['isk', 100]]) {
    assert.equal(fromMinorUnits(toMinorUnits(display, cur), cur), display, cur)
  }
  assert.equal(toMinorUnits(1.234, 'kwd'), 1234)
})

test('refundedLine uses the currency exponent', () => {
  assert.match(refundedLine(500, 'jpy'), /¥500(?!\.)/)
  assert.doesNotMatch(refundedLine(500, 'jpy'), /¥5\b/)
  assert.match(refundedLine(1234, 'kwd'), /1\.234/)
  assert.match(refundedLine(499, 'usd'), /\$4\.99/)
})

test('email money() uses the Stripe exponent, not Intl digits', () => {
  // The email formatter is Intl, which writes the code (JPY 500) in en-AU; what
  // matters is 500 whole yen, never 5.
  const jpy = money(500, 'jpy', 'en-AU')
  assert.match(jpy, /(JPY|¥)\s?500\b/)
  assert.doesNotMatch(jpy, /\b5\.00\b/)
  const isk = money(10000, 'isk', 'en-AU')
  assert.match(isk, /ISK\s?100\b/)
  assert.doesNotMatch(isk, /10,000/)
  assert.match(money(499, 'aud', 'en-AU'), /4\.99/)
})

test('toCents and fromCents take a currency', () => {
  assert.equal(toCents(500, 'jpy'), 500)
  assert.equal(fromCents(500, 'jpy'), 500)
  assert.equal(toCents(4.99, 'usd'), 499)
  assert.equal(fromCents(499, 'usd'), 4.99)
})
