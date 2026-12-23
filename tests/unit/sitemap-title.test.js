import test from 'node:test'
import assert from 'node:assert/strict'
import { PAGE_HEADINGS } from '../../src/data/pageHeadings.js'

test('the site map page is headed by its name', () => {
  assert.equal(PAGE_HEADINGS['/sitemap'], 'Site map')
})
