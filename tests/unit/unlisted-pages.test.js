// A page no menu, search or list offers still has its own address and name, and
// asks search engines not to keep it.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { TOOL_ENTRIES } from '../../src/data/toolIndex.js'
import { PAGE_TITLES } from '../../src/data/routeMetaMap.js'
import { INDEX_ROBOTS, UNLISTED_PAGES, isHiddenRoute, isUnknownRoute, robotsFor } from '../../src/utils/routeMeta.js'
import { prerenderRoutes } from '../../scripts/route-matrix.mjs'
import { advertisedRoutes } from '../../scripts/sync-sitemap.mjs'

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8')

test('the SEO tool is on the unlisted pages', () => {
  assert.ok(UNLISTED_PAGES.includes('/seo'))
})

for (const route of UNLISTED_PAGES) {
  test(`${route} is offered nowhere`, () => {
    assert.ok(!TOOL_ENTRIES.some((t) => t.path === route), 'search lists it')
    assert.ok(!advertisedRoutes().includes(route), 'the sitemap generator advertises it')
    assert.ok(!read('public/sitemap.xml').includes(`${route}<`), 'public/sitemap.xml lists it')
    assert.ok(!read('public/llms.txt').includes(route), 'public/llms.txt lists it')
    assert.ok(!read('src/pages/SiteMap.jsx').includes(`'${route}'`), 'the site map page lists it')
  })

  test(`${route} still opens from an old link, and is not indexed`, () => {
    assert.ok(prerenderRoutes().includes(route), 'its served page is gone')
    assert.equal(isUnknownRoute(route), false)
    for (const spelling of [route, `${route}/`, `${route}?from=mail`]) assert.equal(robotsFor(spelling), 'noindex,follow', spelling)
  })
}

test('a page that merely starts the same, and every listed page, is unaffected', () => {
  assert.equal(isHiddenRoute('/seo-guide'), false)
  assert.equal(robotsFor('/tools'), INDEX_ROBOTS)
  assert.equal(robotsFor('/'), INDEX_ROBOTS)
})

test('the SEO tool has one name', () => {
  assert.equal(PAGE_TITLES['/seo'], 'SEO Investigator | UI L4B')
  for (const file of ['src/pages/SeoInspector.jsx', 'src/data/routeMetaMap.js', 'src/data/toolIndex.js', 'src/pages/SiteMap.jsx',
    'src/utils/accountSync.js', 'src/utils/dataExport.js', 'scripts/shell-copy.mjs']) {
    assert.doesNotMatch(read(file), /SERP Inspector|SEO Inspector|SEO Specialist|Structured Data Generator|Content Analyzer'/, file)
  }
})
