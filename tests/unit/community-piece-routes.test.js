// A shared link to a built-in piece (/community/<id>) or maker (/u/<handle>)
// must be served as a page with its own head. There is no catch-all rewrite, so
// a page without an exact rewrite answers 404.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { SHOWCASE_MAKERS, SHOWCASE_PIECES } from '../../src/data/communityShowcase.js'
import { PAGE_DESCRIPTIONS, PAGE_TITLES } from '../../src/data/routeMetaMap.js'
import { canonicalUrl, robotsFor } from '../../src/utils/routeMeta.js'
import { prerenderRoutes } from '../../scripts/route-matrix.mjs'

const { rewrites } = JSON.parse(fs.readFileSync('vercel.json', 'utf8'))
const routes = prerenderRoutes()

test('every built-in piece is prerendered, rewritten, indexable and titled', () => {
  for (const piece of SHOWCASE_PIECES) {
    const route = `/community/${piece.id}`
    assert.ok(routes.includes(route), `${route} gets no shell`)
    assert.equal(rewrites.find((r) => r.source === route)?.destination, `${route}/index.html`)
    assert.ok(PAGE_TITLES[route]?.startsWith(piece.title), `${route} title`)
    assert.ok(PAGE_DESCRIPTIONS[route]?.startsWith(piece.alt), `${route} description`)
    assert.equal(canonicalUrl(route), `https://uil4b.com${route}`)
    assert.match(robotsFor(route), /^index/)
  }
})

test('no other community address is listed, so it still answers 404', () => {
  const known = new Set(SHOWCASE_PIECES.map((p) => `/community/${p.id}`))
  const listed = rewrites.map((r) => r.source).filter((s) => s.startsWith('/community/'))
  assert.deepEqual(listed.filter((s) => !known.has(s)), [])
  assert.equal(listed.length, known.size)
})

test('every built-in maker is prerendered, rewritten, indexable and titled', () => {
  const sitemap = fs.readFileSync('public/sitemap.xml', 'utf8')
  for (const maker of SHOWCASE_MAKERS) {
    const route = `/u/${maker.handle}`
    assert.ok(routes.includes(route), `${route} gets no shell`)
    assert.equal(rewrites.find((r) => r.source === route)?.destination, `${route}/index.html`)
    assert.ok(sitemap.includes(`<loc>https://uil4b.com${route}</loc>`), `${route} sitemap`)
    assert.ok(PAGE_TITLES[route]?.startsWith(maker.name), `${route} title`)
    assert.ok(PAGE_DESCRIPTIONS[route]?.includes(maker.name), `${route} description`)
    assert.equal(canonicalUrl(route), `https://uil4b.com${route}`)
    assert.match(robotsFor(route), /^index/)
  }
})

test('no other profile address is listed, so it still answers 404', () => {
  const listed = rewrites.map((r) => r.source).filter((s) => s.startsWith('/u/'))
  assert.deepEqual(listed.sort(), SHOWCASE_MAKERS.map((m) => `/u/${m.handle}`).sort())
  assert.match(robotsFor('/u/nobody'), /^noindex/)
})
