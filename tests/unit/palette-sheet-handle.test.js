// The phone's edit panel closes with Done, which took over from the old sheet's handle. It is a
// touch target of at least 44px, and it is there on both faces of the panel.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { stripCss } from '../helpers/strip-comments.js'

const read = (file) => fs.readFileSync(path.join(process.cwd(), file), 'utf8')

test('the button that closes the panel is at least 44px tall below 1024', () => {
  const css = stripCss(read('src/styles/pages/palette-new.css'))
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].includes('.pal-desk .pal-dock .pal-b.pal-done') && /min-height/.test(m[2]))
  assert.equal(rules.length, 1, 'the touch rule for Done was found')
  const height = /min-height:\s*(\d+)px/.exec(rules[0][2])
  assert.ok(Number(height[1]) >= 44, `Done is ${height[1]}px`)
})

test('Done closes Adjust all and the single-colour panel on a phone', () => {
  const dock = read('src/components/palette/board/BoardDock.jsx')
  assert.match(dock, /phone && doneButton\('Done, close Adjust all', onCloseAll\)/)
  assert.match(dock, /phone && doneButton\('Done, back to all colours', onDone\)/)
})
