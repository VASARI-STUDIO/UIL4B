// A file fetched ahead of need must not hide the failure of a file the page needs: src/utils/quietLoad.js.
import test from 'node:test'
import assert from 'node:assert/strict'
import { quietLoad, quietMiss } from '../../src/utils/quietLoad.js'

const chromium = (file) => new TypeError(`Failed to fetch dynamically imported module: https://uil4b.test/assets/${file}`)
const css = (file) => new Error(`Unable to preload CSS for /assets/${file}`)
const unnamed = new TypeError('Importing a module script failed.')

test('only the file being fetched ahead is a quiet miss, and only while it is being fetched', async () => {
  assert.equal(quietMiss(chromium('CommandPalette-B1_x.js')), false, 'nothing is being fetched')
  let fail
  const load = quietLoad('CommandPalette', () => new Promise((_, reject) => { fail = reject }))
  assert.equal(quietMiss(chromium('CommandPalette-B1_x.js')), true)
  assert.equal(quietMiss(css('CommandPalette-B1_x.css')), true)
  // MUTATION: return true whenever anything is in flight and the homepage never reloads for its own section.
  assert.equal(quietMiss(chromium('HomePlans-gib5AQQq.js')), false, 'a section the page needs')
  assert.equal(quietMiss(css('HomePlans-gib5AQQq.css')), false)
  assert.equal(quietMiss(unnamed), true, 'no file named: the page stays')
  fail(chromium('CommandPalette-B1_x.js'))
  await load
  assert.equal(quietMiss(unnamed), false, 'finished')
})

test('two fetches of one file: the first to end does not end the other', async () => {
  let end
  const slow = quietLoad('CommandPalette', () => new Promise((resolve) => { end = resolve }))
  await quietLoad('CommandPalette', () => Promise.resolve())
  assert.equal(quietMiss(chromium('CommandPalette-B1_x.js')), true)
  end()
  await slow
  assert.equal(quietMiss(chromium('CommandPalette-B1_x.js')), false)
})
