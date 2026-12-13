// The Logo.dev browse list in the icon library. Search resolves any brand by
// name, so this list only has to be a clean, wide browse set: no repeats (a
// repeated domain shows the same logo twice and breaks the `logodev:<domain>`
// id), well-formed domains, and every market the grid promises.
import test from 'node:test'
import assert from 'node:assert/strict'
import { LOGODEV_BRANDS, LOGODEV_REGIONS } from '../../src/data/logoDevBrands.js'

const DOMAIN = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/

test('the list has at least 900 brands', () => {
  assert.ok(LOGODEV_BRANDS.length >= 900, `only ${LOGODEV_BRANDS.length} brands`)
})

test('every entry has a name, a region and a lower-case domain', () => {
  for (const b of LOGODEV_BRANDS) {
    assert.ok(b.name && b.name.trim() === b.name, `bad name: ${JSON.stringify(b)}`)
    assert.match(b.domain, DOMAIN, `bad domain for ${b.name}: ${b.domain}`)
    assert.ok(LOGODEV_REGIONS.includes(b.region), `unknown region for ${b.name}: ${b.region}`)
  }
})

test('names are unique, ignoring case', () => {
  const seen = new Map()
  for (const b of LOGODEV_BRANDS) {
    const key = b.name.toLowerCase()
    assert.ok(!seen.has(key), `duplicate name ${b.name} (${seen.get(key)} and ${b.region})`)
    seen.set(key, b.region)
  }
})

test('domains are unique', () => {
  const seen = new Map()
  for (const b of LOGODEV_BRANDS) {
    assert.ok(!seen.has(b.domain), `duplicate domain ${b.domain} (${seen.get(b.domain)} and ${b.name})`)
    seen.set(b.domain, b.name)
  }
})

test('every region is represented', () => {
  for (const region of ['global', 'us', 'uk', 'eu', 'au', 'nz', 'jp', 'kr', 'cn', 'in', 'sg', 'sea']) {
    assert.ok(LOGODEV_REGIONS.includes(region), `${region} missing from LOGODEV_REGIONS`)
    assert.ok(LOGODEV_BRANDS.filter(b => b.region === region).length >= 20, `${region} has fewer than 20 brands`)
  }
})

test('the original 48 brands stay first, in order', () => {
  const first = LOGODEV_BRANDS.slice(0, 3).map(b => b.name)
  assert.deepEqual(first, ['Google', 'Apple', 'Microsoft'])
  assert.equal(LOGODEV_BRANDS[47].name, 'Canva')
})
