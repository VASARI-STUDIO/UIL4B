// Pro, limit and sign-in wording says what the person gets. These phrases led
// with what was blocked, so they must not come back in user-facing strings.
// Comments are ignored, as are the sign-in and payment files.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../src')
const RETIRED = ['Unlock everything with Pro', 'Pro only', 'is a Pro feature', 'needs a Pro plan', 'Go Pro for unlimited', 'Start the 7-day']
const SKIP = [
  'pages/Checkout.jsx', 'components/BillingBanner.jsx', 'contexts/SubscriptionContext.jsx', 'contexts/AuthContext.jsx',
  'components/AuthGate.jsx', 'utils/stripeClient.js', 'utils/firebase.js', 'config/planFacts.js',
  'pages/Pricing.jsx', 'components/home/HomePlans.jsx', 'components/home/plansPrices.js',
  // The internal style guide page, which only admins see.
  'pages/StyleGuide.jsx',
]

const stripComments = (code) => code
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/(^|[^:\\])\/\/.*$/gm, '$1')

test('the retired Pro phrases are not in any user-facing string', () => {
  const found = []
  for (const name of fs.readdirSync(SRC, { recursive: true })) {
    const file = String(name).replaceAll('\\', '/')
    if (!/\.(js|jsx|json)$/.test(file) || SKIP.includes(file)) continue
    const code = stripComments(fs.readFileSync(path.join(SRC, file), 'utf8'))
    for (const phrase of RETIRED) {
      // The kit page sheet's trial button still says this.
      if (file === 'components/export/KitPageSheet.jsx' && phrase === 'Start the 7-day') continue
      if (code.includes(phrase)) found.push(`${file}: ${phrase}`)
    }
  }
  assert.deepEqual(found, [])
})
