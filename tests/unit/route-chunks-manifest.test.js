// EVERY LAZY PAGE A ROUTE PRELOADS MUST BE A KEY IN THE VITE MANIFEST.
//
// The prerender step adds a <link rel=modulepreload> for each route's page chunk,
// found by looking `src/pages/<Page>.jsx` up in dist/.vite/manifest.json. A page
// the manifest does not know would ship a shell with no preload while the build
// stayed green, so preloadLinks throws instead. These tests pin both halves:
// the throw, and that every page in src/utils/routeChunks.js names a real file
// (the same name the manifest is keyed on).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { preloadLinks } from '../../scripts/prerender.mjs'
import { routePageFiles } from '../../src/utils/routeChunks.js'

const manifestWith = (pages) => ({
  'index.html': { file: 'assets/index-a.js', isEntry: true, imports: [] },
  ...Object.fromEntries(pages.map((p) => [p, { file: `assets/${p.split('/').pop()}.js`, imports: [] }])),
})

test('a page missing from the Vite manifest makes prerender throw, naming the file', () => {
  const files = routePageFiles('/create/auto-builder')
  assert.deepEqual(files, ['src/pages/BrandStarter.jsx'])
  assert.throws(() => preloadLinks(manifestWith([]), files),
    /src\/pages\/BrandStarter\.jsx is not in the Vite manifest/)
})

test('a page that is in the manifest gets a modulepreload link', () => {
  const html = preloadLinks(manifestWith(['src/pages/BrandStarter.jsx']), ['src/pages/BrandStarter.jsx'])
  assert.match(html, /modulepreload/)
  assert.match(html, /BrandStarter/)
})

test('every page routeChunks lists is a file under src/pages', () => {
  const src = fs.readFileSync(new URL('../../src/utils/routeChunks.js', import.meta.url), 'utf8')
  const names = [...src.matchAll(/import\(\s*'\.\.\/pages\/([A-Za-z0-9_]+)'\s*\)/g)].map((m) => m[1])
  assert.ok(names.length > 20, `read only ${names.length} pages out of routeChunks.js`)
  for (const n of names) {
    assert.ok(fs.existsSync(new URL(`../../src/pages/${n}.jsx`, import.meta.url)), `src/pages/${n}.jsx does not exist`)
  }
})
