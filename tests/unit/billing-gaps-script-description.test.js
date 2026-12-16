// The one-time setup script must print the same product description as the
// live route: derived from proProductDescription(), never a typed copy.
// The script runs on import (it needs a secret key), so it is read as text.
import test from 'node:test'
import assert from 'node:assert/strict'
import { read, stripComments } from './helpers/source-text.js'
import { proProductDescription } from '../../api/_lib/plans.js'

const src = stripComments(read('scripts/setup-stripe.js'))

test('scripts/setup-stripe.js derives its description from proProductDescription()', () => {
  assert.match(src, /import\s*\{[^}]*proProductDescription[^}]*\}\s*from\s*'\.\.\/api\/_lib\/plans\.js'/)
  assert.match(src, /PRODUCT_DESCRIPTION\s*=\s*proProductDescription\(\)/)
})

test('scripts/setup-stripe.js types no generation count of its own', () => {
  assert.doesNotMatch(src, /\d[\d,]*\s+AI\s+generations/i)
  assert.notEqual(proProductDescription(), '')
})
