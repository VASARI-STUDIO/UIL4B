// The rows the Save or share panel draws from a tool's list: shapes to pick from,
// the Pro lock, the account note and the line between copies and downloads.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { transformWithOxc } from 'vite'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const react = import.meta.resolve('react')

async function load(name, swaps = {}) {
  const path = new URL(`../../src/components/save-share/${name}.jsx`, import.meta.url)
  let source = (await readFile(path, 'utf8')).replace(/from ['"]react['"]/g, `from '${react}'`)
  for (const [from, to] of Object.entries(swaps)) source = source.replaceAll(`'${from}'`, `'${to}'`)
  // Classic JSX needs React in scope; the app builds with the automatic runtime.
  const { code } = await transformWithOxc(`import React from '${react}'\n${source}`, path.pathname, { lang: 'jsx', jsx: { runtime: 'classic' } })
  const url = `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`
  return { url, exports: await import(url) }
}

const icons = await load('icons')
const { default: RowList } = (await load('Rows', { './icons': icons.url })).exports

const idle = { state: {}, press: () => { throw new Error('a row was pressed') } }
const sizes = [{ id: 'wide', label: 'Wide', detail: '2048 × 1152' }, { id: 'tall', label: 'Tall', detail: '1152 × 2048' }]
const png = { id: 'png', kind: 'download', icon: 'download', label: 'Download PNG', choices: sizes, choice: 'tall', onChoice: () => {}, run: () => {} }
const link = { id: 'link', kind: 'copy', icon: 'link', label: 'Copy link', run: () => {} }
const draw = (rows, signedOut = false) => renderToStaticMarkup(React.createElement(RowList, { rows, run: idle, signedOut, onShow: () => {} }))

test('choices are radios under the row, with the chosen one checked and its size at the right', () => {
  const html = draw([png])
  const radios = html.match(/<input[^>]*type="radio"[^>]*>/g)
  assert.equal(radios.length, 2)
  assert.deepEqual(radios.map((r) => /checked/.test(r)), [false, true])
  assert.match(html, /role="radiogroup" aria-label="Download PNG: shape"/)
  assert.match(html, /<small>1152 × 2048<\/small>/)
})

test('a Pro row keeps its shapes pressable and shows the lock where the size would be', () => {
  const html = draw([{ ...png, pro: true }])
  assert.equal(html.match(/type="radio"/g).length, 2)
  assert.doesNotMatch(html, /disabled/)
  assert.match(html, /<small class="sav-pro"><svg[\s\S]*?<\/svg>Pro<\/small>/)
  assert.doesNotMatch(html, /1152 × 2048/)
})

test('pressing a shape picks it and never downloads', () => {
  const picked = []
  const rows = [{ ...png, onChoice: (id) => picked.push(id), run: () => picked.push('downloaded') }]
  // RowList and Row use no hooks, so their elements can be walked and the radio fired directly.
  const find = (node, match) => {
    if (Array.isArray(node)) return node.map((n) => find(n, match)).find(Boolean)
    if (!node?.props) return null
    if (match(node)) return node
    return find(node.props.children, match)
  }
  const row = find(RowList({ rows, run: idle, signedOut: false }), (n) => !!n.props.row)
  find(row.type(row.props), (n) => n.type === 'input').props.onChange()
  assert.deepEqual(picked, ['wide'])
})

test('"Free account" shows only to someone signed out', () => {
  const rows = [{ ...link, account: true }]
  assert.match(draw(rows, true), /<small>Free account<\/small>/)
  assert.doesNotMatch(draw(rows), /Free account/)
})

test('a line comes before copy rows that follow a size row, and nowhere else', () => {
  const plain = { ...png, choices: undefined }
  assert.equal((draw([link, plain]).match(/<hr/g) || []).length, 0)
  const html = draw([png, link])
  assert.equal((html.match(/<hr/g) || []).length, 1)
  assert.ok(html.indexOf('<hr') < html.indexOf('Copy link'))
})
