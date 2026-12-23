import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8')
const page = read('pages/PaletteBuilder.jsx')

test('on the Palette page the sliders icon means "adjust every colour" and nothing else', () => {
  assert.equal(page.match(/sliders-horizontal/g)?.length, 1)
  assert.match(page, /name="sliders-horizontal"[^>]*plb-adjust-ico/)
  assert.doesNotMatch(page, /IcoSliders|overflowIcon/)
})

test('changing one colour wears a pencil, which the icon set draws', () => {
  assert.equal(page.match(/name="pencil-simple"/g)?.length, 4)
  assert.match(read('components/tool/ToolIcon.jsx'), /'pencil-simple':/)
})
