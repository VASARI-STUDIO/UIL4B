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
