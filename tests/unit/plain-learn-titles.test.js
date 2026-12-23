import test from 'node:test'
import assert from 'node:assert/strict'
import { PAGE_HEADINGS } from '../../src/data/pageHeadings.js'
import { SHELL_COPY } from '../../scripts/shell-copy.mjs'

test('Help and Design principles are headed by their names, in the page shell too', () => {
  for (const [route, name] of [['/learn/help', 'Help'], ['/learn/principles', 'Design principles']]) {
    assert.equal(PAGE_HEADINGS[route], name)
    assert.equal(SHELL_COPY[route].h1, name)
  }
})
