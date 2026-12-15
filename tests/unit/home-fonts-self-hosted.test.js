// A signed-out view of the home page must not contact Google Fonts: the request
// sends the visitor's IP address to Google, which needs consent in the EU and UK.
// The home sections draw their faces from public/fonts/home-faces.css instead.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { read, stripComments } from './helpers/source-text.js'

const HOME_LOADERS = [
  'src/components/home/homeFaces.js',
  'src/components/home/bookmarksFonts.js',
  'src/components/home/homeExportsKit.js',
  'src/components/home/HomeExports.jsx',
  'src/components/home/try/FontTool.jsx',
  'src/components/home/HeroLoop.jsx',
]

test('the home loaders never reference Google Fonts', () => {
  for (const file of HOME_LOADERS) {
    assert.doesNotMatch(
      stripComments(read(file)),
      /fonts\.googleapis\.com|fonts\.gstatic\.com|utils\/googleFonts/,
      `${file} loads from Google Fonts again: a home page view would send the visitor's IP address to Google`,
    )
  }
})

test('every font file the home stylesheet names exists and is local', () => {
  const css = fs.readFileSync('public/fonts/home-faces.css', 'utf8')
  const urls = [...css.matchAll(/url\('([^']+)'\)/g)].map((m) => m[1])
  assert.ok(urls.length >= 18, 'the home stylesheet lost faces')
  for (const url of urls) {
    assert.match(url, /^\/fonts\//, `${url} is not served from our own origin`)
    assert.ok(fs.existsSync(`public${url}`), `${url} is missing from public/`)
  }
})
