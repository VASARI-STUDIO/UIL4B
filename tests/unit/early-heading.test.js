// The heading in a page's prerendered HTML is the one the loaded page shows.
// Where the two once differed they now read one source; the browser spec
// tests/user-sim/early-heading.spec.js compares every prerendered page.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { PAGE_HEADINGS } from '../../src/data/pageHeadings.js'
import { makerByHandle, pieceById } from '../../src/data/communityShowcase.js'
import { prerenderRoutes } from '../../scripts/route-matrix.mjs'
import { shellContentFor } from '../../scripts/page-shell.mjs'
import { renderGuideBodies } from '../../scripts/guide-html.mjs'

const bodies = await renderGuideBodies()
const SOURCES = {
  '/learn/colour-contrast': 'src/pages/LearnArticle.jsx',
  '/learn/help': 'src/pages/HelpCentre.jsx',
  '/learn/principles': 'src/pages/DesignPrinciples.jsx',
  '/plans': 'src/pages/Pricing.jsx',
  '/sitemap': 'src/pages/SiteMap.jsx',
}

test('every shared heading names the page that reads it', () => {
  assert.deepEqual(Object.keys(SOURCES).sort(), Object.keys(PAGE_HEADINGS).sort())
})

for (const [route, file] of Object.entries(SOURCES)) {
  test(`${route}: the early heading and the page read one string`, () => {
    assert.equal(shellContentFor(route, bodies).h1, PAGE_HEADINGS[route])
    const source = fs.readFileSync(file, 'utf8')
    assert.ok(source.includes(`PAGE_HEADINGS['${route}']`), `${file} no longer reads the shared heading`)
    // "Help" and "Design principles" are ordinary words in their own pages, so for
    // those only a heading typed into an <h1> counts as a second copy.
    const copied = PAGE_HEADINGS[route].split(' ').length > 2 || route === '/sitemap'
      ? source.includes(PAGE_HEADINGS[route])
      : new RegExp(`<h1[^>]*>\\s*${PAGE_HEADINGS[route]}\\s*</h1>`).test(source)
    assert.ok(!copied, `${file} has its own copy of the heading`)
  })
}

const named = prerenderRoutes().filter((r) => /^\/(community|u)\/[^/]+$/.test(r))

test('there are piece and maker pages to check', () => {
  assert.ok(named.some((r) => r.startsWith('/community/')))
  assert.ok(named.some((r) => r.startsWith('/u/')))
})

for (const route of named) {
  test(`${route}: the early heading is the name the page shows`, () => {
    const [, section, id] = route.split('/')
    const name = section === 'u' ? makerByHandle(id)?.name : pieceById(id)?.title
    assert.ok(name)
    assert.equal(shellContentFor(route, bodies).h1, name)
  })
}
