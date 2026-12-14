// FAQPage structured data must match what a visitor can see.
//
// Tool routes: no About block and no FAQPage (guarded by absence below).
// Compare pages and Learn guides: every FAQPage question and answer in the
// served shell is visible on the hydrated page.
//
// MUTATION (tools): mount <ToolAbout/> in CreateTool.jsx again, or give a tool
// route FAQPage data in scripts/page-shell.mjs, rebuild: the tool cases go red.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const TOOLS = ['contrast', 'type-scale', 'tint', 'palette', 'gradient', 'icons', 'alt-text']

const faqFromShell = (html) => {
  for (const m of html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    let data
    try { data = JSON.parse(m[1]) } catch { continue }
    for (const node of [].concat(data['@graph'] || data)) {
      if (node && node['@type'] === 'FAQPage') {
        return node.mainEntity.map((q) => ({ q: q.name, a: q.acceptedAnswer.text }))
      }
    }
  }
  return []
}

// Tool routes carry no About block and no FAQPage: the shell must not claim
// questions the page does not show, and the hydrated page must not draw the block.
for (const slug of TOOLS) {
  test(`/create/${slug}: no FAQPage in the shell and no About block on the page`, async ({ page, request }) => {
    watch(page, 'seo-tool-faq')
    const shell = await request.get(`/create/${slug}/index.html`)
    expect(shell.ok()).toBe(true)
    const html = await shell.text()
    expect(faqFromShell(html), 'the shell declares a FAQPage for a tool route').toEqual([])
    expect(html, 'the shell shows a Questions block for a tool route').not.toContain('<h2>Questions</h2>')

    await go(page, `/create/${slug}`)
    await expect(page.locator('main').first()).toBeVisible()
    await expect(page.locator('.tool-about'), 'the About block is mounted under the tool').toHaveCount(0)
    await expect(page.getByRole('heading', { name: /^About the /i })).toHaveCount(0)
  })
}

// The same promise on the comparison pages and the Learn guides (SEO part 3).
// Their shells also declare a FAQPage; src/pages/Compare.jsx (`.cmp-faq`) and
// src/components/LearnFaq.jsx (`.lart-faq`) draw the same rows. The questions are
// read out of the SERVED structured data, never from source, so a FAQPage that
// outgrows what the page shows goes red.
//
// MUTATION: `.cmp-faq, .lart-faq { display: none }` in src/styles (or remove
// <LearnFaq/> from LearnArticle.jsx), rebuild, and every case below goes red.
const FAQ_PAGES = [
  ['/compare/coolors', '.cmp-faq'],
  ['/compare/guideit', '.cmp-faq'],
  ...['colour-contrast', 'type-scales', 'typeface-metrics', 'font-loading', 'colour-spaces',
    'theme-systems', 'brand-colour', 'improving-value-proposition'].map((s) => [`/learn/${s}`, '.lart-faq']),
]

for (const [route, region] of FAQ_PAGES) {
  test(`${route}: every FAQPage question and answer is visible on the hydrated page`, async ({ page, request }) => {
    watch(page, 'seo-page-faq')
    const shell = await request.get(`${route}/index.html`)
    expect(shell.ok()).toBe(true)
    const faq = faqFromShell(await shell.text())
    expect(faq.length, 'the shell declares questions').toBeGreaterThanOrEqual(2)

    await go(page, route)
    const block = page.locator(region)
    await block.scrollIntoViewIfNeeded()
    for (const { q, a } of faq) {
      await expect(block.getByRole('heading', { name: q, exact: true }), `question "${q}"`).toBeVisible()
      await expect(block.getByText(a, { exact: true }), `answer to "${q}"`).toBeVisible()
    }
  })
}
