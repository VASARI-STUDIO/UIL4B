// Small copy faults a visitor can see on the shared footer, the tool counts and the reading pages:
//
//   1. The footer carries one "Plans" link, wherever it is shown, and the copyright line is
//      "© <year> UI L4B." with nothing after it.
//   2. Help, Tools and Plans give the same number of tools, in words.
//   3. No em or en dash in the visible copy of /sitemap, /discover, /learn/type-scales,
//      /feedback or /credits, and no repository file path in the /credits rows.
//
// MUTATIONS (each seen red, then restored):
//   - SpectrumFooter.jsx: drop the Explore filter  -> 1 goes red on the homepage.
//   - helpStart.js: count beta tools again  -> 2 goes red.
//   - sources.js: put back one " — " in a WCAG label  -> 3 goes red on /learn/type-scales.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { if (window.speechSynthesis) window.speechSynthesis.speak = () => {} })
})
test.use({ viewport: { width: 1440, height: 900 } })

for (const route of ['/', '/tools', '/learn', '/credits']) {
  test(`the footer on ${route} has one Plans link and a plain copyright line`, async ({ page }) => {
    watch(page, 'a visitor reading the footer')
    await go(page, route)
    const footer = page.locator('footer.sp-footer')
    await footer.scrollIntoViewIfNeeded()
    await expect(footer.getByRole('link', { name: 'Plans', exact: true })).toHaveCount(1)
    await expect(footer.locator('.sp-footer-copy')).toHaveText(/^© \d{4} UI L4B\.$/)
  })
}

test('Help, Tools and Plans say the same number of tools', async ({ page }) => {
  watch(page, 'a visitor comparing what each page promises')
  await go(page, '/tools')
  const tools = (await page.locator('main').first().innerText()).match(/(\w+) tools for colour/)[1].toLowerCase()
  await go(page, '/learn/help')
  const help = (await page.locator('.hlp-hint').innerText()).split(' ')[0].toLowerCase()
  await go(page, '/plans')
  const plans = (await page.getByText(/All \w+ tools/).first().innerText()).match(/All (\w+) tools/)[1].toLowerCase()
  expect({ help, plans }).toEqual({ help: tools, plans: tools })
})

for (const route of ['/sitemap', '/discover', '/learn/type-scales', '/feedback', '/credits']) {
  test(`${route} has no em or en dash in its visible copy`, async ({ page }) => {
    watch(page, 'a visitor reading the page')
    await go(page, route)
    await expect(page.locator('main').first()).toBeVisible()
    const dashed = await page.evaluate(() => {
      const out = []
      const walk = document.createTreeWalker(document.querySelector('main') || document.body, NodeFilter.SHOW_TEXT)
      let n
      while ((n = walk.nextNode())) if (/[—–]/.test(n.nodeValue) && n.parentElement.offsetParent !== null) out.push(n.nodeValue.trim())
      return out
    })
    expect(dashed).toEqual([])
    if (route === '/credits') {
      const notes = await page.locator('.crd-row-note').allInnerTexts()
      expect(notes.filter((t) => /\b(src|scripts|public)\/\S+\.\w+/.test(t))).toEqual([])
    }
  })
}
