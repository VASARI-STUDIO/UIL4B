// A tool with nothing in it yet does not warn, offer an empty copy, or name two facts alike.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

// Seen to fail on the build before: "Copy tags" was live on an empty form and the address warned in amber.
test('SEO: an empty form waits instead of warning, and copies once there is something to copy', async ({ page }) => {
  watch(page, 'someone opening the SEO tools for the first time')
  await go(page, '/seo')
  const copy = page.getByRole('button', { name: 'Copy tags' })
  await expect(copy).toBeDisabled()
  await expect(page.getByText('Add a page title above to copy them.')).toBeVisible()
  await expect(page.locator('.seo-check .seo-tone--warn, .seo-check .seo-tone--err')).toHaveCount(0)
  await expect(page.getByText(/No image set/)).toHaveCount(0)

  // A description alone is not enough: tags without a title are not ready to paste.
  await page.getByRole('textbox', { name: /^Meta description/ }).fill('Work out the matching size for any ratio.')
  await expect(copy).toBeDisabled()

  await page.getByRole('textbox', { name: /^Page title/ }).fill('Free Aspect Ratio Calculator')
  await expect(copy).toBeEnabled()
  const address = page.locator('.seo-check').filter({ hasText: 'Page URL' })
  await expect(address.locator('.seo-tone--idle')).toBeVisible()
  await page.getByRole('textbox', { name: /^Page URL/ }).fill('https://example.com/Some_Page')
  await expect(page.locator('.seo-check').filter({ hasText: 'URL slug' }).locator('.seo-tone--warn')).toBeVisible()
})

// Seen to fail with the preview switch back on its solid fill.
for (const theme of ['light', 'dark']) {
  test(`SEO: the preview switch marks its choice the way the tabs do, ${theme}`, async ({ page }) => {
    watch(page, 'someone comparing the search preview on a phone and a computer')
    await page.emulateMedia({ colorScheme: theme })
    await go(page, '/seo')
    const look = (el) => { const s = getComputedStyle(el); return [s.color, s.backgroundColor] }
    const tab = await page.locator('.seo-tab.is-active').evaluate(look)
    expect(await page.locator('.seo-seg .is-active').evaluate(look)).toEqual(tab)
  })
}

test('Aspect ratio: each fact has its own name', async ({ page }) => {
  watch(page, 'someone reading the size of a screen')
  await go(page, '/create/aspect-ratio')
  await page.getByRole('spinbutton', { name: 'Pixels per inch' }).fill('110')
  await expect(page.locator('.arc-stat-k', { hasText: 'Diagonal in inches' })).toBeVisible()
  const names = await page.locator('.arc-stat-k').allTextContents()
  expect(new Set(names).size).toBe(names.length)
  expect(names.filter((n) => /^Diagonal( ″)?$/.test(n))).toEqual([])
})

test('signed out, Settings and the site map say "Log in" like the bar above them', async ({ page }) => {
  watch(page, 'someone signed out looking for their settings')
  for (const route of ['/settings', '/sitemap']) {
    await go(page, route)
    await expect(page.locator('main a[href="/login"]').first()).toHaveText(/^Log in/)
    await expect(page.locator('main').getByRole('link', { name: /^Sign in/ })).toHaveCount(0)
  }
})
