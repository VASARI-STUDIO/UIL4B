// Signed out, the workspace shows no made-up project; a bad structured data address is flagged and left out.
import { test, expect } from './base.js'
import { go } from './helpers.js'

test('signed out, the workspace shows the tools and no example project', async ({ page }) => {
  await go(page, '/projects')
  await expect(page.getByRole('heading', { level: 1, name: 'Design tools' })).toBeVisible()
  await expect(page.locator('main a[href="/create/palette"]').first()).toBeVisible()
  await expect(page.locator('main a[href^="/projects/"], main [aria-label^="More for"]')).toHaveCount(0)
})

test('a bad address is flagged beside its field and left out of the code', async ({ page }) => {
  await go(page, '/seo')
  await page.getByRole('tab', { name: /schema|structured/i }).or(page.getByRole('button', { name: /schema|structured/i })).first().click()
  const url = page.getByRole('textbox', { name: 'URL', exact: true })
  const code = page.locator('.seo-tags-code').filter({ hasText: 'ld+json' })
  await url.fill('example dot com')
  // Mutation: pass `f` straight to buildSchema.
  await expect(url).toHaveAttribute('aria-invalid', 'true')
  await expect(code).not.toContainText('example dot com')
  await url.fill('https://example.com/page')
  await expect(url).not.toHaveAttribute('aria-invalid', 'true')
  await expect(code).toContainText('https://example.com/page')
})
