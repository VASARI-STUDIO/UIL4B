// Pro preview scenes: what the public repository and a free visitor may hold.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { proSceneById, proScenesFor } from '../../src/data/proScenes.js'
import { DEFAULT_SCENE, openingScene, sceneById } from '../../src/data/palettePreviewScenes.js'
import { PRO_ASSET_IDS } from '../../api/_lib/library/proAssets.js'
import { PREVIEW_MODULES, SCENE_MAX_BYTES, fetchProData, emitShownScenes, onlyScenes, previewModules, shownScenes } from '../../scripts/fetch-pro-data.mjs'
import { STILL_W } from '../../scripts/library/scene-still.mjs'
import { createProAsset } from '../../src/utils/proAsset.js'

const ROOT = path.resolve(import.meta.dirname, '../..')
const walk = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)])) : [])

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
  const stills = [...walk(path.join(ROOT, 'public/scene-stills')).filter((f) => f.endsWith('.webp')), path.join(ROOT, 'tests/fixtures/pro-scene/sample-still.webp')]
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

// Private data holding one scene, as the build receives it. `row` and `drop` spoil it.
function sceneData({ row = {}, drop = '', still = Buffer.from('still'), piece = '<p>one piece</p>', list } = {}) {
  const url = (name) => `/scene-stills/palette-sample-${name}`
  const files = new Map([
    ['previews/scenes/palette-sample.html', Buffer.from('<!-- UIL4B-PRO-DATA -->\n<p>the scene itself</p>')],
    ['previews/scenes/shown/palette-sample-piece.html', Buffer.from('<!doctype html>\n<!-- UIL4B-PRO-DATA -->\n' + piece)],
    ['previews/scenes/shown/palette-sample-wide.webp', still],
    ['previews/scenes/shown/list.json', Buffer.from(JSON.stringify({ marker: 'UIL4B-PRO-DATA', scenes: { palette: [{ id: 'palette-sample', name: 'Sample', line: 'A line.', still: url('wide.webp'), piece: url('piece.html'), width: 1280, height: 800, ...row }] } }))],
  ])
  files.delete(drop)
  if (list) files.set('previews/scenes/shown/list.json', Buffer.from(list))
  return [files, { files: [...files.keys()].map((p) => ({ path: p })) }]
}

test('a build without the private data lists no scene', () => {
  assert.deepEqual(proScenesFor('palette'), [])
  assert.deepEqual(shownScenes(new Map(), { files: [] }), { rows: {}, assets: new Map() })
})

test('the build publishes the still and the one piece, never the scene or the private marker', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shown-'))
  try {
    const publicDir = path.join(dir, 'public')
    fs.mkdirSync(publicDir)
    fs.writeFileSync(path.join(publicDir, 'old-scene.webp'), 'x')
    emitShownScenes(...sceneData(), { outDir: dir, publicDir })
    assert.deepEqual(fs.readdirSync(publicDir).sort(), ['palette-sample-piece.html', 'palette-sample-wide.webp'])
    const piece = fs.readFileSync(path.join(publicDir, 'palette-sample-piece.html'), 'utf8')
    assert.equal(piece, '<!doctype html>\n<p>one piece</p>')
    assert.deepEqual(Object.keys(JSON.parse(fs.readFileSync(path.join(dir, 'scenes-shown.json'), 'utf8'))), ['palette'])
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
})

test('the build stops on a scene it could not honour, or a row that says too much', () => {
  // `stop` is what fails the build on Vercel, where a failed download is only a warning.
  const stops = (spoil, why) => assert.throws(() => shownScenes(...sceneData(spoil)), (err) => err.stop === true && why.test(err.message))
  stops({ drop: 'previews/scenes/palette-sample.html' }, /no page the server can send/)
  stops({ drop: 'previews/scenes/shown/palette-sample-piece.html' }, /not there/)
  stops({ row: { id: 'Bad Id' } }, /bad id/)
  stops({ row: { prompt: 'x' } }, /must not have: prompt/)
  stops({ row: { still: undefined } }, /no still/)
  stops({ row: { still: '/scene-stills/../secret.webp' } }, /outside/)
  stops({ row: { still: '/scene-stills/palette-sample-piece.html', piece: undefined } }, /outside/)
  stops({ row: { still: true } }, /outside/)
  stops({ still: Buffer.alloc(4001) }, /too big/)
  stops({ piece: "<script>if (m.source === 'uil4b-scene') draw()</script>" }, /more than one piece/)
  stops({ piece: 'x'.repeat(500_001) }, /more than one piece/)
  stops({ list: '{ "scenes": ' }, /cannot be read/)
  stops({ list: '{}' }, /no scenes/)
})

test('a production build takes the scenes and leaves the app its own libraries', () => {
  const [files, manifest] = sceneData()
  for (const p of ['library/communityPrompts.js', 'previews/prompts/c-4.html']) { files.set(p, Buffer.from('x')); manifest.files.push({ path: p }) }
  const [kept, list] = onlyScenes(files, manifest)
  assert.equal([...kept.keys()].filter((p) => p !== 'manifest.json' && !p.startsWith('previews/scenes/')).length, 0)
  assert.equal(list.files.length, 4)
  assert.equal(shownScenes(kept, list).rows.palette.length, 1)
  assert.deepEqual(JSON.parse(kept.get('manifest.json')).files, list.files)
})

test('a badly pasted token never reaches the build log', async () => {
  const said = []
  const real = console.log
  console.log = (...a) => said.push(a.join(' '))
  let error
  try { await fetchProData({ force: true, env: { VERCEL: '1', PRO_DATA_TOKEN: 'sample_one\nsample_two' } }) } catch (err) { error = err } finally { console.log = real }
  assert.match(error.message, /not in the shape/)
  assert.doesNotMatch([error.message, ...said].join(' '), /sample_/)
})

test('the public files of a scene open on their own without the site\'s rights', () => {
  const { headers } = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'))
  const rule = headers.find((h) => h.source === '/scene-stills/(.*)')
  assert.equal(rule?.headers.find((h) => h.key === 'Content-Security-Policy')?.value, 'sandbox allow-scripts')
})
