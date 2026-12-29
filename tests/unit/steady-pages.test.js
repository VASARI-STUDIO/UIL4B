import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { extraPreloads } from '../../scripts/preload-extras.mjs'
import { routePageFiles } from '../../src/utils/routeChunks.js'
import { holdForFonts } from '../../src/components/tool-previews/palette/lowtide/sheetEdge.js'

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8')

test('a community piece reserves its picture space without scaling it up', () => {
  const css = read('src/styles/pages/community.css')
  assert.match(css, /\.cm-d-render picture \{ display: block; width: 100%;/)
  const imgRules = css.match(/\.cm-d-render[^{\n]* img \{[^}]*\}/g)
  assert.ok(imgRules.length >= 3)
  for (const rule of imgRules) assert.doesNotMatch(rule, /[{;]\s*width:/)
})

test('the footer is held while sign-in is checked, and always comes back', () => {
  assert.equal(read('src/App.jsx').match(/<div data-auth-wait /g)?.length, 2)
  const css = read('src/styles/global.css')
  assert.match(css, /:has\(>\[data-auth-wait\]\)~\.sp-footer,\.app-page:empty~\.sp-footer\{animation:sp-footer-hold \d+s step-end\}/)
  assert.doesNotMatch(css, /sp-footer-hold[^}]*(infinite|forwards)/)
})

function fakeFonts() {
  const asked = []
  let done
  const ready = new Promise((resolve, reject) => { done = { resolve, reject } })
  return { asked, done, load: (f) => { asked.push(f); return ready } }
}
const tick = () => new Promise((r) => setImmediate(r))

test('a preview sheet stays hidden until its fonts arrive, and shows if they fail', async () => {
  for (const outcome of ['resolve', 'reject']) {
    const el = { style: { visibility: '' } }
    const fonts = fakeFonts()
    holdForFonts(el, ['400 16px "Newsreader"'], fonts)
    assert.equal(el.style.visibility, 'hidden')
    assert.deepEqual(fonts.asked, ['400 16px "Newsreader"'])
    fonts.done[outcome](new Error('offline'))
    await tick()
    assert.equal(el.style.visibility, '')
  }
})

test('a preview sheet shows after the time limit when a font never answers', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const el = { style: { visibility: '' } }
  holdForFonts(el, ['x'], { load: () => new Promise(() => {}) }, 3000)
  t.mock.timers.tick(3000)
  assert.equal(el.style.visibility, '')
})

test('preview fonts are not fetched when the scene chunk loads', () => {
  for (const f of ['margins/MarginsPost.jsx', 'lowtide/LowTidePoster.jsx', 'tidemark/TidemarkHotel.jsx']) {
    const src = read(`src/components/tool-previews/palette/${f}`)
    assert.doesNotMatch(src, /preloadFonts\(|rel = 'preload'/)
    assert.match(src, /useSheetFonts\(ref, FONT_FILES, FONTS\)/)
  }
})

test('a piece preloads its page file and picture; only the font tools preload the font list', () => {
  assert.deepEqual(routePageFiles('/community/uil4b-icon-set'), ['src/pages/CommunityPiece.jsx'])
  assert.match(extraPreloads('/community/uil4b-icon-set'), /as="image" href="\/[^"]+" type="image\/(avif|webp)"/)
  assert.match(extraPreloads('/create/font-gallery'), /font-catalogue\.json" crossorigin/)
  assert.match(extraPreloads('/create/font-pair'), /font-catalogue\.json/)
  // The Font Gallery also asks for its first card's picture, on phones only, one per ground, and a file that exists.
  const strips = [...extraPreloads('/create/font-gallery').matchAll(/as="image" href="([^"]+-m\.avif)" type="image\/avif" media="\(max-width: 767px\) and \(prefers-color-scheme: (light|dark)\)"/g)]
  assert.deepEqual(strips.map((m) => m[2]), ['light', 'dark'])
  for (const [, href, ground] of strips) {
    assert.ok(href.includes(`/${ground}-`), href)
    assert.ok(existsSync(new URL(`../../public${href}`, import.meta.url)), href)
  }
  assert.doesNotMatch(extraPreloads('/create/font-pair'), /as="image"/)
  for (const r of ['/create/palette', '/community', '/community/nobody', '/mobile']) assert.equal(extraPreloads(r), '')
})

test('the phone screens are WebP, and the old JPEGs are still served', () => {
  const src = read('src/pages/SpectrumMobile.jsx')
  assert.doesNotMatch(src, /mobile-screens\/[a-z-]+\.jpg/)
  for (const name of ['palette-dark', 'palette-light', 'icons-dark', 'icons-light', 'projects-dark', 'projects-light']) {
    for (const ext of ['webp', 'jpg']) assert.ok(existsSync(new URL(`../../public/mobile-screens/${name}.${ext}`, import.meta.url)), `${name}.${ext}`)
  }
})
