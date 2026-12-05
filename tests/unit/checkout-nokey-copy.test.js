import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// A build without a Stripe publishable key cannot take payment. The buyer is told so in plain words;
// the setting's name goes to the console for whoever runs the site, never onto the page.
const src = readFileSync('src/pages/Checkout.jsx', 'utf8')
const block = src.slice(src.indexOf("kind === 'nokey' && ("), src.indexOf("kind === 'verify' && ("))

test('the no-key state shows plain words, not the environment setting', () => {
  assert.ok(block.length > 0, 'the no-key block is found')
  assert.doesNotMatch(block, /VITE_|environment|configured|<code>/, 'no developer text on the page')
  assert.match(block, /Checkout isn.t available right now\. Try again shortly\./)
})

test('the missing key is reported on the console', () => {
  assert.match(src, /console\.warn\([^)]*VITE_STRIPE_PUBLISHABLE_KEY/)
})
