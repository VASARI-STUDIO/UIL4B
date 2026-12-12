// A tool's FAQPage questions are readable on the page a visitor gets.
//
// The prerendered shell of every tool route says, in FAQPage structured data,
// "these questions are answered on this page". Google's rule is that marked-up
// content must be visible to the reader. src/components/ToolAbout.jsx renders
// the same rows after hydration; this spec reads the questions out of the
// SERVED structured data (not from source) and checks each one is visible,
// with its answer, on the hydrated page.
//
// MUTATION: hide the block, e.g. in src/styles/deferred/tool-about.css add
// `.tool-about { display: none }`, rebuild, and every case here goes red.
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

for (const slug of TOOLS) {
  test(`/create/${slug}: every FAQPage question and answer is visible on the hydrated page`, async ({ page, request }) => {
    watch(page, 'seo-tool-faq')
    const shell = await request.get(`/create/${slug}/index.html`)
    expect(shell.ok()).toBe(true)
    const faq = faqFromShell(await shell.text())
    expect(faq.length, 'the shell declares questions').toBeGreaterThanOrEqual(2)

    await go(page, `/create/${slug}`)
    const about = page.locator('.tool-about')
    await about.scrollIntoViewIfNeeded()
    for (const { q, a } of faq) {
      await expect(about.getByRole('heading', { name: q, exact: true }), `question "${q}"`).toBeVisible()
      await expect(about.getByText(a, { exact: true }), `answer to "${q}"`).toBeVisible()
    }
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
