import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { transformWithOxc } from 'vite'
import { uses } from '../../src/components/tool-previews/font-pair/uses.js'

const path = new URL('../../src/components/tool-previews/font-pair/Scenes.jsx', import.meta.url)
const source = (await readFile(path, 'utf8')).replace(/^import ['"].*\.css['"];?\s*$/gm, '')
const { code } = await transformWithOxc(`import React from '${import.meta.resolve('react')}';\n${source}`, 'Scenes.jsx', { lang: 'jsx', jsx: { runtime: 'classic' } })
const { default: Scenes } = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`)
const model = { headingStack: 'Archivo, sans-serif', bodyStack: 'IBM Plex Sans, sans-serif', headingW: 800, bodyW: 400, buttonW: 600, text: 'Choose a pickup address', ground: 'd' }
const render = (use, values = model) => renderToStaticMarkup(React.createElement(Scenes, { use, model: values }))

test('all four destinations retain the live pair, heading text and exact weights', () => {
  assert.deepEqual(uses.map(use => [use.viewport.width, use.viewport.height]), [[1440, 810], [960, 1200], [390, 844], [960, 720]])
  for (const use of uses) {
    const initial = render(use)
    assert.match(initial, /--tpf-heading:Archivo, sans-serif/)
    assert.match(initial, /--tpf-weight:800/)
    assert.match(initial, /font-family:IBM Plex Sans, sans-serif/)
    assert.match(initial, /font-weight:400/)
    assert.match(initial, /Choose a pickup address/)
    const changed = render(use, { ...model, headingW: 600, text: 'Check the collection notes' })
    assert.match(changed, /--tpf-weight:600/)
    assert.match(changed, /Check the collection notes/)
    assert.notEqual(initial, changed)
  }
})
test('non-Latin and long text stay intact, while article body remains useful', () => {
  const text = '\u660e\u65e5\u306e\u96c6\u8377\u5148'.repeat(20)
  const html = render(uses[1], { ...model, text })
  assert.ok(html.includes(text))
  assert.match(html, /Choose a street address for collection/)
  assert.equal(html.split(text).length, 2, 'user heading is not repeated as body copy')
})
