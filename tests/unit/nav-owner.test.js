// Which header destination owns a route. Exactly one item is ever lit, and Home
// (and every route that belongs to no destination) lights none.
import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveNavOwner } from '../../src/data/navigation.js'

test('/create/* belongs to Tools, as a descendant', () => {
  assert.deepEqual(resolveNavOwner('/create/colour'), { id: 'create', current: 'location' })
  assert.deepEqual(resolveNavOwner('/create'), { id: 'create', current: 'page' })
  assert.deepEqual(resolveNavOwner('/tools'), { id: 'create', current: 'page' })
})

test('/home owns nothing, so no item is lit on Home', () => {
  assert.equal(resolveNavOwner('/home'), null)
  assert.equal(resolveNavOwner('/'), null)
})

test('/plans is Plans on its own page, and checkout is a descendant of Plans', () => {
  assert.deepEqual(resolveNavOwner('/plans'), { id: 'plans', current: 'page' })
  assert.deepEqual(resolveNavOwner('/checkout/success'), { id: 'plans', current: 'location' })
})

test('/projects is the Dashboard, and a project below it is a descendant', () => {
  assert.deepEqual(resolveNavOwner('/projects'), { id: 'dashboard', current: 'page' })
  assert.deepEqual(resolveNavOwner('/projects/abc'), { id: 'dashboard', current: 'location' })
})

test('Discover and Learn own their trees, and Settings belongs to the account', () => {
  assert.deepEqual(resolveNavOwner('/discover/gallery'), { id: 'discover', current: 'location' })
  assert.deepEqual(resolveNavOwner('/learn'), { id: 'learn', current: 'page' })
  assert.deepEqual(resolveNavOwner('/settings'), { id: 'account', current: 'page' })
})

test('legal, onboarding and unknown routes own nothing; matching ignores case and a trailing slash', () => {
  for (const p of ['/privacy', '/onboarding', '/nope/at/all', '', undefined]) {
    assert.equal(resolveNavOwner(p), null, String(p))
  }
  assert.deepEqual(resolveNavOwner('/Plans/'), { id: 'plans', current: 'page' })
  // A prefix is not a descendant: /createx is not under /create.
  assert.equal(resolveNavOwner('/createx'), null)
})
