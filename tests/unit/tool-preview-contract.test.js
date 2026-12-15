import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { transformWithOxc } from 'vite'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

// Compile the actual JSX in memory. No generated source files or browser needed.
const modules = new Map()
async function load(name) {
  if (modules.has(name)) return modules.get(name)
  const path = new URL(`../../src/components/tool-previews/${name}.jsx`, import.meta.url)
  let source = await readFile(path, 'utf8')
  source = source.replace(/^import ['"].*\.css['"];?\s*$/gm, '')
  source = source.replace(/from ['"]react['"]/g, `from '${import.meta.resolve('react')}'`)
  for (const match of [...source.matchAll(/from ['"]\.\/([^'"]+)\.jsx['"]/g)]) {
    const dependency = await load(match[1])
    source = source.replace(match[0], `from '${dependency.url}'`)
  }
  const { code } = await transformWithOxc(source, path.pathname, {
    lang: 'jsx', jsx: { runtime: 'classic' },
  })
  const url = `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`
  const result = { url, exports: await import(url) }
  modules.set(name, result)
  return result
}

test('logical viewports reject every non-finite or non-positive dimension', async () => {
  const { validateViewport } = (await load('SceneFrame')).exports
  for (const value of [0, -1, NaN, Infinity, -Infinity, '1440', null, undefined]) {
    assert.throws(() => validateViewport({ width: value, height: 900 }), /finite positive/)
    assert.throws(() => validateViewport({ width: 1440, height: value }), /finite positive/)
  }
  assert.throws(() => validateViewport(null), /finite positive/)
  assert.deepEqual(validateViewport({ width: 1440, height: 900 }), { width: 1440, height: 900 })
})

test('fit uses one scale for both axes and letterboxes unused space', async () => {
  const { fitViewport } = (await load('SceneFrame')).exports
  assert.equal(fitViewport({ width: 1440, height: 900 }, { width: 360, height: 600 }), 0.25)
  assert.equal(fitViewport({ width: 390, height: 844 }, { width: 1000, height: 422 }), 0.5)
  assert.equal(fitViewport({ width: 1440, height: 900 }, { width: 0, height: 900 }), 0)
})

test('action readiness needs explicit ready, a callback and no external busy state', async () => {
  const { isActionReady, default: ExportFooter } = (await load('ExportFooter')).exports
  const action = { label: 'Copy CSS', description: 'Copy the stylesheet.', callback() {}, ready: true }
  assert.equal(isActionReady(action), true)
  for (const invalid of [null, {}, { ...action, ready: false }, { ...action, ready: undefined },
    { ...action, callback: null }, { ...action, busy: true }]) {
    assert.equal(isActionReady(invalid), false)
  }
  const render = (value) => renderToStaticMarkup(React.createElement(ExportFooter, { action: value }))
  assert.match(render({ ...action, ready: false }), /disabled=""/)
  assert.doesNotMatch(render(action), /disabled=""/)
  assert.match(render({ ...action, busy: true }), /aria-busy="true"/)
})

test('export awaits the page once and distinguishes failure and cancellation', async () => {
  const { performAction } = (await load('ExportFooter')).exports
  let finish
  let calls = 0
  const pending = performAction({ ready: true, callback: () => {
    calls += 1
    return new Promise((resolve) => { finish = resolve })
  } })
  let settled = false
  pending.then(() => { settled = true })
  await Promise.resolve()
  assert.equal(settled, false)
  finish(undefined)
  assert.equal(await pending, 'success')
  assert.equal(calls, 1)
  for (const result of [false, { ok: false }]) {
    await assert.rejects(performAction({ ready: true, callback: () => result }), /Export failed/)
  }
  await assert.rejects(performAction({ ready: true, callback: () => { throw new Error('Clipboard unavailable') } }), /Clipboard unavailable/)
  assert.equal(await performAction({ ready: true, callback: () => ({ cancelled: true }) }), 'idle')
  assert.equal(await performAction({ ready: false, callback: () => { throw new Error('Must not run') } }), 'idle')
})

test('composition renders only the active scene from the live model', async () => {
  const { default: ToolPreview } = (await load('ToolPreview')).exports
  const uses = ['hero', 'article', 'app'].map((id) => ({
    id, label: id, scene: id, viewport: { width: 1440, height: 900 },
    exportId: 'css', caption: 'Demonstrates the stylesheet.',
  }))
  const calls = []
  const model = { text: 'Read the article' }
  const html = renderToStaticMarkup(React.createElement(ToolPreview, {
    toolId: 'fixture', uses, activeUseId: 'article', model, onUseChange() {},
    renderScene: (use, current) => { calls.push([use.id, current]); return current.text },
    action: { label: 'Copy CSS', description: 'Copy the stylesheet.', ready: false },
  }))
  assert.deepEqual(calls, [['article', model]])
  assert.match(html, /Sample/)
  assert.match(html, /Read the article/)
  assert.match(html, /aria-label="Preview uses"/)
})

test('custom scene dimensions resolve from the current model', async () => {
  const { default: ToolPreview } = (await load('ToolPreview')).exports
  const uses = ['video', 'social', 'print'].map((id) => ({
    id, label: id, scene: id, viewport: (model) => ({ width: model.width, height: model.height }),
    exportId: 'size', caption: 'Demonstrates the dimensions.',
  }))
  const render = (model) => renderToStaticMarkup(React.createElement(ToolPreview, {
    toolId: 'aspect', uses, activeUseId: 'video', model, onUseChange() {},
    renderScene: () => 'Dimension proof',
    action: { label: 'Copy size', description: 'Copy the dimensions.', ready: false },
  }))
  assert.match(render({ width: 1920, height: 1080 }), /data-logical-width="1920" data-logical-height="1080"/)
  assert.match(render({ width: 1080, height: 1350 }), /data-logical-width="1080" data-logical-height="1350"/)
  assert.throws(() => render({ width: NaN, height: 1350 }), /finite positive/)
})
