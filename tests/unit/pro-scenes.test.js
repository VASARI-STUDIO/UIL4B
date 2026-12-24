// Pro preview scenes: what the public repository and a free visitor may hold.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { proSceneById, proScenesFor } from '../../src/data/proScenes.js'
import { DEFAULT_SCENE, openingScene, sceneById } from '../../src/data/palettePreviewScenes.js'
import { PRO_ASSET_IDS } from '../../api/_lib/library/proAssets.js'
import { PREVIEW_MODULES, SCENE_MAX_BYTES, previewModules } from '../../scripts/fetch-pro-data.mjs'
import { STILL_W } from '../../scripts/library/scene-still.mjs'
import { createProAsset } from '../../src/utils/proAsset.js'

const ROOT = path.resolve(import.meta.dirname, '../..')
const walk = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)])) : [])

test('a listed scene carries only its name, lines, size and still', () => {
  const allowed = new Set(['id', 'name', 'line2', 'line', 'still', 'stillPhone', 'width', 'height', 'oneTheme', 'piece', 'title', 'mockups', 'art', 'pro', 'group'])
  for (const scene of proScenesFor('palette')) {
    assert.deepEqual(Object.keys(scene).filter((k) => !allowed.has(k)), [], scene.id)
    for (const still of [scene.still, scene.stillPhone].filter(Boolean)) assert.match(still, /^\/scene-stills\/[a-z0-9-]+\.webp$/)
  }
})

test('the Pro list keeps its order on phones and computers, whether or not a scene is listed', async () => {
  const { proRows } = await import('../../src/config/planFacts.js')
  const order = (phone) => proRows({ phone }).map((r) => r.id).filter((id) => id !== 'mockups' && id !== 'prompts')
  assert.deepEqual(order(true), ['white-label', 'export-themes', 'export-documents', 'ai', 'icon-tools', 'icon-packs', 'colour-systems', 'library', 'saves'])
  assert.deepEqual(order(false), ['white-label', 'export-themes', 'export-documents', 'icon-packs', 'icon-tools', 'ai', 'colour-systems', 'library', 'saves'])
})

test('the Plans page names the mockups only once a scene is listed', async () => {
  const { proRows } = await import('../../src/config/planFacts.js')
  const { proMockupCount } = await import('../../src/data/proScenes.js')
  for (const phone of [false, true]) {
    const row = proRows({ phone }).find((r) => r.id === 'mockups')
    assert.equal(Boolean(row), proMockupCount() > 0)
  }
})

test('no scene page is in the source or the public folder', () => {
  // Every scene page listens for this message; only the app that sends it may name it.
  const senders = ['src/components/tool-previews/ProScene.jsx']
  const hits = [...walk(path.join(ROOT, 'src')), ...walk(path.join(ROOT, 'public'))]
    .filter((f) => /\.(html|jsx?|json|svg)$/.test(f) && fs.readFileSync(f, 'utf8').includes('uil4b-scene'))
    .map((f) => path.relative(ROOT, f).replaceAll('\\', '/'))
  assert.deepEqual(hits, senders)
})

// The width of a WebP, from its first chunk.
function webpWidth(buf) {
  const kind = buf.toString('latin1', 12, 16)
  if (kind === 'VP8 ') return buf.readUInt16LE(26) & 0x3fff
  if (kind === 'VP8L') return (buf.readUInt32LE(21) & 0x3fff) + 1
  if (kind === 'VP8X') return buf.readUIntLE(24, 3) + 1
  throw new Error(`not a webp: ${kind}`)
}

test('every still is saved small, so there is no sharp version to find', () => {
  const stills = [...walk(path.join(ROOT, 'public/scene-stills')), path.join(ROOT, 'tests/fixtures/pro-scene/sample-still.webp')]
  for (const file of stills) assert.ok(webpWidth(fs.readFileSync(file)) <= STILL_W, file)
})

test('the build turns scene pages into a module, and leaves out bad names and oversized ones', () => {
  const page = '<!doctype html><title>x</title>'
  const files = new Map([
    ['previews/scenes/palette-sample.html', Buffer.from(page)],
    ['previews/scenes/Palette.html', Buffer.from(page)],
    ['previews/scenes/palette-huge.html', Buffer.alloc(SCENE_MAX_BYTES + 1, 'a')],
    ['previews/prompts/c-4.html', Buffer.from(page)],
  ])
  const out = previewModules(files, { files: [...files.keys()].map((p) => ({ path: p })) })
  const read = (src) => JSON.parse(src.slice(src.indexOf('{')))
  assert.deepEqual(read(out.scene), { 'palette-sample': page })
  assert.deepEqual(Object.keys(read(out.page)), ['c-4'])
  assert.ok(SCENE_MAX_BYTES < 4_500_000)
})

test('with no Pro scenes listed, an unknown or remembered id opens the free scene', () => {
  assert.equal(sceneById('palette-sample').id, DEFAULT_SCENE)
  assert.equal(openingScene('palette-sample', true), DEFAULT_SCENE)
  assert.equal(openingScene('lowtide'), 'lowtide')
  assert.equal(proSceneById([], 'x'), null)
})

test('Try again asks the server once more for a scene it did not have', async () => {
  let calls = 0
  const store = createProAsset({
    loadAuth: async () => ({ auth: { currentUser: { uid: 'u', getIdToken: async () => 't' } } }),
    fetchImpl: async () => { calls += 1; return calls === 1 ? { status: 503, ok: false } : { status: 200, ok: true, blob: async () => 'b' } },
    createURL: () => 'blob:x', revokeURL: () => {},
  })
  assert.equal(await store.loadProAsset('scene', 'palette-sample', 'u'), 'unavailable')
  assert.equal(await store.loadProAsset('scene', 'palette-sample', 'u'), 'unavailable')
  assert.equal(calls, 1)
  assert.equal(await store.loadProAsset('scene', 'palette-sample', 'u', { again: true }), 'ready')
})

test('the build and the server agree on what a scene id looks like', () => {
  assert.equal(String(PREVIEW_MODULES.scene.id), String(PRO_ASSET_IDS.scene))
})
