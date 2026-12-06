import test from 'node:test'
import assert from 'node:assert/strict'
import { transformWithOxc } from 'vite'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { iconJsx, iconPreviewSvg } from '../../src/components/tool-previews/icon/exports.js'

const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 12" width="48" height="48" color="#334455"><title>Save {draft}</title><g transform="rotate(90 12 6)"><path d="M2 2L8 8" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill-rule="evenodd" /></g></svg>'
test('JSX compiles and retains edited geometry, colour, stroke and proportions', async () => {
  const jsx = iconJsx(svg)
  assert.match(jsx, /strokeWidth="2"/)
  assert.match(jsx, /strokeLinecap="round"/)
  assert.match(jsx, /fillRule="evenodd"/)
  const source = `import React from '${import.meta.resolve('react')}'; export default () => (${jsx})`
  const { code } = await transformWithOxc(source, 'icon.jsx', { lang: 'jsx', jsx: { runtime: 'classic' } })
  const { default: Icon } = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`)
  const rendered = renderToStaticMarkup(React.createElement(Icon))
  assert.match(rendered, /viewBox="0 0 24 12"/)
  assert.match(rendered, /stroke-width="2"/)
  assert.match(rendered, /Save \{draft\}/)
  assert.match(rendered, /rotate\(90 12 6\)/)
  assert.match(rendered, /color="#334455"/)
  assert.notEqual(iconJsx(svg.replace('#334455', '#abcdef')), jsx)
})
test('the JSX path only serialises sanitised SVG, rejecting invalid markup', () => {
  const clean = iconJsx(svg.replace('<g ', '<script>alert(1)</script><g onclick="alert(1)" '))
  assert.doesNotMatch(clean, /script|onclick|alert/)
  assert.throws(() => iconJsx('not an svg'), /SVG/)
})

test('image proofs resolve inherited ink without changing explicit artwork colour or geometry', () => {
  const neutral = svg.replace(' color="#334455"', '')
  const resolved = iconPreviewSvg(neutral, '#efeeea')
  assert.match(resolved, /color="#efeeea"/)
  assert.match(resolved, /viewBox="0 0 24 12"/)
  assert.match(resolved, /stroke="currentColor"/)
  assert.match(iconPreviewSvg(svg, '#efeeea'), /color="#334455"/)
  assert.doesNotMatch(iconPreviewSvg(svg, '#efeeea'), /color="#efeeea"/)
})
